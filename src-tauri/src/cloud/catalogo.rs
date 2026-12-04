//! Sincronización unidireccional del catálogo público hacia Cloudflare Worker + D1.
//!
//! Principios de seguridad y rendimiento:
//! - Solo lee y envía campos públicos de `producto` (NUNCA `precio_compra`, clientes ni tickets).
//! - Libera el lock de SQLite antes de realizar peticiones HTTP para no bloquear ventas ni cortes.
//! - Envía en lotes de 250 productos con `Authorization: Bearer <SYNC_API_KEY>` (cifrada en disco).
//! - Soporta disparo automático con debounce (60–180 s) tras guardar/importar productos o cerrar venta,
//!   con reintento automático (backoff exponencial) ante cortes temporales de red.

use crate::commands::AppState;
use crate::credentials::{load_catalogo_api_key, save_catalogo_api_key};
use crate::db::Database;
use crate::models::ApiResponse;
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::Duration;
use tauri::{command, State};
use tokio::sync::Mutex as AsyncMutex;

const BATCH_SIZE: usize = 250;
const MIN_DEBOUNCE_SECS: u64 = 60;
const MAX_DEBOUNCE_SECS: u64 = 180;
const DEFAULT_DEBOUNCE_SECS: u64 = 90;
/// Esperas progresivas (2, 5, 10 y 15 min) para reintentar ante cortes temporales de red (costo $0)
const RETRY_DELAYS_SECS: [u64; 4] = [120, 300, 600, 900];

static DEBOUNCE_GEN: OnceLock<AtomicU64> = OnceLock::new();
static LAST_FLUSHED_GEN: OnceLock<AtomicU64> = OnceLock::new();
static FIRST_PENDING_SECS: OnceLock<AtomicU64> = OnceLock::new();
/// 0 = desconocido, 1 = deshabilitado, 2 = habilitado (evita abrir SQLite/disco en cada venta)
static ENABLED_CACHE: OnceLock<AtomicU8> = OnceLock::new();
static RETRY_ACTIVE: OnceLock<AtomicBool> = OnceLock::new();
static SYNC_LOCK: OnceLock<AsyncMutex<()>> = OnceLock::new();

fn debounce_gen() -> &'static AtomicU64 {
    DEBOUNCE_GEN.get_or_init(|| AtomicU64::new(0))
}

fn last_flushed_gen() -> &'static AtomicU64 {
    LAST_FLUSHED_GEN.get_or_init(|| AtomicU64::new(0))
}

fn first_pending_secs() -> &'static AtomicU64 {
    FIRST_PENDING_SECS.get_or_init(|| AtomicU64::new(0))
}

fn enabled_cache() -> &'static AtomicU8 {
    ENABLED_CACHE.get_or_init(|| AtomicU8::new(0))
}

fn retry_active() -> &'static AtomicBool {
    RETRY_ACTIVE.get_or_init(|| AtomicBool::new(false))
}

/// Invalida la caché en memoria de configuración (ej. tras restaurar un respaldo de SQLite).
pub fn invalidar_cache_config() {
    enabled_cache().store(0, Ordering::Relaxed);
}

fn es_error_transitorio(err: &str) -> bool {
    err.contains("Error de red")
        || err.contains("HTTP 429")
        || err.contains("HTTP 5")
}

/// Programa una única tarea de reintento con espera exponencial si falló una subida por red/5xx.
/// Si ya existe un reintento activo o el catálogo queda al día por otra vía, no duplica peticiones.
fn programar_reintento_con_backoff(db: Arc<Database>) {
    if retry_active()
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    tauri::async_runtime::spawn(async move {
        for (idx, &wait_secs) in RETRY_DELAYS_SECS.iter().enumerate() {
            eprintln!(
                "[Catálogo Web] Reintento automático #{}/{} programado en {} s...",
                idx + 1,
                RETRY_DELAYS_SECS.len(),
                wait_secs
            );
            tokio::time::sleep(Duration::from_secs(wait_secs)).await;

            if enabled_cache().load(Ordering::Relaxed) == 1 {
                break;
            }

            // Si los cambios ya fueron subidos por otra venta o sync manual,
            // ejecutar_publicacion devuelve Ok con 0 peticiones HTTP.
            match ejecutar_publicacion(db.clone(), false).await {
                Ok(_) => break,
                Err(err) => {
                    eprintln!(
                        "[Catálogo Web] Falló reintento #{}/{}: {}",
                        idx + 1,
                        RETRY_DELAYS_SECS.len(),
                        err
                    );
                    if !es_error_transitorio(&err) {
                        break;
                    }
                }
            }
        }
        retry_active().store(false, Ordering::SeqCst);
    });
}

fn sync_lock() -> &'static AsyncMutex<()> {
    SYNC_LOCK.get_or_init(|| AsyncMutex::new(()))
}

// ──────────────────────────────────────────────────────────────────────────────
// Tipos públicos (solo campos autorizados para la consulta móvil)
// ──────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Clone)]
pub struct CatalogoPublicoProducto {
    pub sync_uuid: String,
    pub nombre: String,
    pub codigo_barras: Option<String>,
    pub codigo_interno: Option<String>,
    pub marca: Option<String>,
    pub tipo_medida: String,
    pub precio_venta: f64,
    pub precio_mayoreo: Option<f64>,
    pub stock: f64,
    pub actualizado_en: String,
}

#[derive(Debug, Serialize)]
struct SyncCatalogoBatch<'a> {
    productos: &'a [CatalogoPublicoProducto],
    eliminados: &'a [String],
}

#[derive(Debug, Serialize)]
pub struct PublicarCatalogoResultado {
    pub productos_enviados: usize,
    pub eliminados_enviados: usize,
    pub lotes_enviados: usize,
    pub ultimo_sync: String,
    pub completo: bool,
}

#[derive(Debug, Serialize, Clone)]
pub struct CatalogoWebConfig {
    pub enabled: bool,
    pub endpoint: String,
    pub has_api_key: bool,
    pub debounce_secs: u64,
    pub last_sync: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct AdminVendedorInput {
    pub usuario: String,
    pub nombre: Option<String>,
    pub pin: Option<String>,
    pub activo: Option<bool>,
    pub revocar_sesiones: Option<bool>,
}

// ──────────────────────────────────────────────────────────────────────────────
// Lectura / escritura de configuración en SQLite
// ──────────────────────────────────────────────────────────────────────────────

fn leer_config_clave(conn: &rusqlite::Connection, clave: &str) -> String {
    conn.query_row(
        "SELECT valor FROM configuracion WHERE clave = ?1",
        params![clave],
        |row| row.get::<_, String>(0),
    )
    .unwrap_or_default()
}

fn guardar_config_clave(
    conn: &rusqlite::Connection,
    clave: &str,
    valor: &str,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO configuracion (clave, valor) VALUES (?1, ?2)
         ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor",
        params![clave, valor],
    )
    .map_err(|e| format!("Error al guardar configuración '{}': {}", clave, e))?;
    Ok(())
}

fn cargar_config(db: &Database) -> Result<CatalogoWebConfig, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "No se pudo bloquear la base de datos".to_string())?;

    let enabled = leer_config_clave(&conn, "CATALOGO_WEB_ENABLED") == "1";
    let endpoint = leer_config_clave(&conn, "CATALOGO_WEB_ENDPOINT")
        .trim()
        .trim_end_matches('/')
        .to_string();
    let last_sync = leer_config_clave(&conn, "CATALOGO_WEB_LAST_SYNC")
        .trim()
        .to_string();
    let debounce_secs = leer_config_clave(&conn, "CATALOGO_WEB_DEBOUNCE_SECS")
        .trim()
        .parse::<u64>()
        .unwrap_or(DEFAULT_DEBOUNCE_SECS)
        .clamp(MIN_DEBOUNCE_SECS, MAX_DEBOUNCE_SECS);

    let has_api_key = !load_catalogo_api_key().trim().is_empty();
    let ready = enabled && !endpoint.is_empty() && has_api_key;
    enabled_cache().store(if ready { 2 } else { 1 }, Ordering::Relaxed);

    Ok(CatalogoWebConfig {
        enabled,
        endpoint,
        has_api_key,
        debounce_secs,
        last_sync,
    })
}

// ──────────────────────────────────────────────────────────────────────────────
// Motor de publicación por lotes (POS -> Cloudflare Worker)
// ──────────────────────────────────────────────────────────────────────────────

/// Ejecuta la publicación unidireccional de productos modificados (o todos si `completo == true`).
/// No mantiene bloqueada la base de datos SQLite durante las llamadas HTTP.
pub async fn ejecutar_publicacion(
    db: Arc<Database>,
    completo: bool,
) -> Result<PublicarCatalogoResultado, String> {
    let _guard = sync_lock().lock().await;

    let config = cargar_config(&db)?;
    if config.endpoint.is_empty() {
        return Err(
            "Configura primero la URL del Cloudflare Worker (CATALOGO_WEB_ENDPOINT).".to_string(),
        );
    }

    let api_key = load_catalogo_api_key();
    if api_key.trim().is_empty() {
        return Err("Configura primero la SYNC_API_KEY del catálogo web.".to_string());
    }

    // Capturamos la marca de tiempo ANTES de leer SQLite para que cualquier edición que ocurra
    // durante una subida larga de 17,000 filas tenga `actualizado_en >= sync_started_at` y entre
    // en la siguiente sincronización incremental.
    let sync_started_at = Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let es_completo = completo || config.last_sync.is_empty();

    // 1. Leer solo campos públicos y bajas pendientes en una consulta rápida (y soltar el lock).
    let (productos, eliminados): (Vec<CatalogoPublicoProducto>, Vec<String>) = {
        let conn = db
            .conn
            .lock()
            .map_err(|_| "No se pudo bloquear la base de datos".to_string())?;

        // Normalizar cualquier fila con `actualizado_en IS NULL` para que no se reenvíe en cada sync
        let _ = conn.execute(
            "UPDATE producto SET actualizado_en = ?1 WHERE actualizado_en IS NULL",
            params![&sync_started_at],
        );

        let sql = if es_completo {
            "SELECT sync_uuid, nombre, codigo_barras, codigo_interno, marca, tipo_medida,
                    CAST(precio_venta AS REAL), CAST(precio_mayoreo AS REAL), CAST(stock AS REAL),
                    actualizado_en
             FROM producto
             WHERE sync_uuid IS NOT NULL AND TRIM(sync_uuid) != ''
             ORDER BY id ASC"
        } else {
            "SELECT sync_uuid, nombre, codigo_barras, codigo_interno, marca, tipo_medida,
                    CAST(precio_venta AS REAL), CAST(precio_mayoreo AS REAL), CAST(stock AS REAL),
                    actualizado_en
             FROM producto
             WHERE sync_uuid IS NOT NULL AND TRIM(sync_uuid) != ''
               AND actualizado_en >= ?1
             ORDER BY id ASC"
        };

        let mut stmt = conn
            .prepare(sql)
            .map_err(|e| format!("Error al preparar consulta de catálogo público: {}", e))?;

        let row_mapper = |row: &rusqlite::Row| -> rusqlite::Result<CatalogoPublicoProducto> {
            Ok(CatalogoPublicoProducto {
                sync_uuid: row.get(0)?,
                nombre: row.get(1)?,
                codigo_barras: row.get(2)?,
                codigo_interno: row.get(3)?,
                marca: row.get(4)?,
                tipo_medida: row
                    .get::<_, Option<String>>(5)?
                    .unwrap_or_else(|| "UNIDAD".to_string()),
                precio_venta: row.get(6)?,
                precio_mayoreo: row.get(7)?,
                stock: row.get(8)?,
                actualizado_en: row.get(9)?,
            })
        };

        let mut lista = Vec::new();
        if es_completo {
            let rows = stmt
                .query_map([], row_mapper)
                .map_err(|e| format!("Error al leer catálogo público: {}", e))?;
            for item in rows {
                lista.push(item.map_err(|e| format!("Error al mapear producto: {}", e))?);
            }
        } else {
            let rows = stmt
                .query_map(params![config.last_sync], row_mapper)
                .map_err(|e| format!("Error al leer cambios del catálogo: {}", e))?;
            for item in rows {
                lista.push(item.map_err(|e| format!("Error al mapear producto: {}", e))?);
            }
        }

        let mut stmt_del = conn
            .prepare("SELECT sync_uuid FROM catalogo_web_eliminados ORDER BY eliminado_en ASC")
            .map_err(|e| format!("Error al consultar eliminados: {}", e))?;
        let del_rows = stmt_del
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| format!("Error al leer eliminados: {}", e))?;

        let mut lista_del = Vec::new();
        for uuid in del_rows {
            lista_del.push(uuid.map_err(|e| format!("Error al mapear eliminado: {}", e))?);
        }

        (lista, lista_del)
    };

    if productos.is_empty() && eliminados.is_empty() {
        return Ok(PublicarCatalogoResultado {
            productos_enviados: 0,
            eliminados_enviados: 0,
            lotes_enviados: 0,
            ultimo_sync: if config.last_sync.is_empty() {
                sync_started_at
            } else {
                config.last_sync
            },
            completo: es_completo,
        });
    }

    // 2. Enviar por lotes de 250 (BATCH_SIZE) hacia POST /api/sync/catalogo
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("Error al inicializar cliente HTTP: {}", e))?;

    let url = format!("{}/api/sync/catalogo", config.endpoint);
    let auth_header = format!("Bearer {}", api_key.trim());

    let mut lotes_enviados: usize = 0;

    for chunk in productos.chunks(BATCH_SIZE) {
        let payload = SyncCatalogoBatch {
            productos: chunk,
            eliminados: &[],
        };

        let resp = client
            .post(&url)
            .header("Authorization", &auth_header)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Error de red al subir lote #{}: {}", lotes_enviados + 1, e))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(format!(
                "Worker rechazó el lote #{} (HTTP {}): {}",
                lotes_enviados + 1,
                status,
                body
            ));
        }

        lotes_enviados += 1;
    }

    // Guardar checkpoint de productos antes de procesar bajas (las bajas tienen su propia cola)
    if !productos.is_empty() {
        let conn = db
            .conn
            .lock()
            .map_err(|_| "No se pudo bloquear la base de datos".to_string())?;
        guardar_config_clave(&conn, "CATALOGO_WEB_LAST_SYNC", &sync_started_at)?;
    }

    for chunk_del in eliminados.chunks(BATCH_SIZE) {
        let payload = SyncCatalogoBatch {
            productos: &[],
            eliminados: chunk_del,
        };

        let resp = client
            .post(&url)
            .header("Authorization", &auth_header)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Error de red al sincronizar bajas: {}", e))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(format!(
                "Worker rechazó el lote de bajas (HTTP {}): {}",
                status, body
            ));
        }

        // Limpiar de la cola local las bajas ya confirmadas por D1
        let conn = db
            .conn
            .lock()
            .map_err(|_| "No se pudo bloquear la base de datos".to_string())?;
        for uuid in chunk_del {
            let _ = conn.execute(
                "DELETE FROM catalogo_web_eliminados WHERE sync_uuid = ?1",
                params![uuid],
            );
        }

        lotes_enviados += 1;
    }

    // 3. Guardar marca de última sincronización exitosa (si solo hubo bajas)
    if productos.is_empty() {
        let conn = db
            .conn
            .lock()
            .map_err(|_| "No se pudo bloquear la base de datos".to_string())?;
        guardar_config_clave(&conn, "CATALOGO_WEB_LAST_SYNC", &sync_started_at)?;
    }

    println!(
        "[Catálogo Web] Publicación exitosa: {} productos, {} eliminados en {} lotes (completo={})",
        productos.len(),
        eliminados.len(),
        lotes_enviados,
        es_completo
    );

    Ok(PublicarCatalogoResultado {
        productos_enviados: productos.len(),
        eliminados_enviados: eliminados.len(),
        lotes_enviados,
        ultimo_sync: sync_started_at,
        completo: es_completo,
    })
}

/// Dispara una publicación incremental en segundo plano con debounce (60–180 s)
/// y un tope máximo de espera (`max_wait` = máx(debounce * 3, 240 s)) para que
/// en horas pico con ventas continuas nunca se postergue indefinidamente.
/// No bloquea el hilo llamador ni lee disco/SQLite en el camino crítico de ventas.
pub fn programar_publicacion(db: Arc<Database>) {
    // Atajo sin costo cuando ya sabemos en memoria que el catálogo web está deshabilitado
    if enabled_cache().load(Ordering::Relaxed) == 1 {
        return;
    }

    let now_secs = Utc::now().timestamp().max(1) as u64;
    let _ = first_pending_secs().compare_exchange(0, now_secs, Ordering::SeqCst, Ordering::SeqCst);
    let my_gen = debounce_gen().fetch_add(1, Ordering::SeqCst) + 1;

    tauri::async_runtime::spawn(async move {
        let config = match cargar_config(&db) {
            Ok(c) => c,
            Err(_) => return,
        };

        if !config.enabled || config.endpoint.is_empty() || !config.has_api_key {
            return;
        }

        let delay = Duration::from_secs(config.debounce_secs);
        let max_wait_secs = (config.debounce_secs.saturating_mul(3)).max(240);

        tokio::time::sleep(delay).await;

        let latest_gen = debounce_gen().load(Ordering::SeqCst);
        let flushed_gen = last_flushed_gen().load(Ordering::SeqCst);
        if my_gen <= flushed_gen {
            return;
        }

        if latest_gen != my_gen {
            // Hubo otro cambio durante la espera: solo publicamos si ya se alcanzó el tope max_wait.
            let started = first_pending_secs().load(Ordering::SeqCst);
            let now = Utc::now().timestamp().max(1) as u64;
            if started == 0 || now.saturating_sub(started) < max_wait_secs {
                return;
            }
        }

        first_pending_secs().store(0, Ordering::SeqCst);
        last_flushed_gen().store(latest_gen, Ordering::SeqCst);

        if let Err(err) = ejecutar_publicacion(db.clone(), false).await {
            eprintln!("[Catálogo Web] Publicación diferida omitida/error: {}", err);
            if es_error_transitorio(&err) {
                programar_reintento_con_backoff(db);
            }
        }
    });
}

/// Al arrancar el POS, programa una única sincronización incremental diferida
/// solo si ya existe una subida inicial previa (`CATALOGO_WEB_LAST_SYNC` no vacío).
/// Si no hay cambios pendientes en SQLite, no realiza ninguna petición HTTP.
pub fn programar_publicacion_al_inicio(db: Arc<Database>) {
    let config = match cargar_config(&db) {
        Ok(c) => c,
        Err(_) => return,
    };

    if !config.enabled
        || config.endpoint.is_empty()
        || !config.has_api_key
        || config.last_sync.is_empty()
    {
        return;
    }

    programar_publicacion(db);
}

// ──────────────────────────────────────────────────────────────────────────────
// Comandos Tauri expuestos al frontend
// ──────────────────────────────────────────────────────────────────────────────

/// Publica el catálogo hacia Cloudflare D1.
/// - `completo = Some(true)`: fuerza subida completa de todos los productos (ej. carga inicial de 17,000 filas).
/// - `completo = None | Some(false)`: sube únicamente cambios desde `CATALOGO_WEB_LAST_SYNC` (o todo si es la primera vez).
#[command]
pub async fn publicar_catalogo(
    completo: Option<bool>,
    state: State<'_, AppState>,
) -> Result<ApiResponse<PublicarCatalogoResultado>, ()> {
    let db = state.db.clone();
    let forzar_completo = completo.unwrap_or(false);

    match ejecutar_publicacion(db, forzar_completo).await {
        Ok(res) => {
            let msg = if res.productos_enviados == 0 && res.eliminados_enviados == 0 {
                "El catálogo web ya está al día (sin cambios pendientes).".to_string()
            } else {
                format!(
                    "Catálogo publicado: {} productos y {} bajas en {} lotes.",
                    res.productos_enviados, res.eliminados_enviados, res.lotes_enviados
                )
            };
            Ok(ApiResponse::success(&msg, res))
        }
        Err(e) => Ok(ApiResponse::error(&e)),
    }
}

/// Obtiene la configuración actual del catálogo web (sin exponer la `SYNC_API_KEY`).
#[command]
pub fn obtener_config_catalogo_web(
    state: State<'_, AppState>,
) -> ApiResponse<CatalogoWebConfig> {
    match cargar_config(&state.db) {
        Ok(cfg) => ApiResponse::success("Configuración cargada", cfg),
        Err(e) => ApiResponse::error(&e),
    }
}

/// Guarda la configuración del catálogo web. Si `api_key` es `Some(valor)` no vacío, la guarda cifrada en disco.
#[command]
pub fn guardar_config_catalogo_web(
    enabled: bool,
    endpoint: String,
    api_key: Option<String>,
    debounce_secs: Option<u64>,
    state: State<'_, AppState>,
) -> ApiResponse<CatalogoWebConfig> {
    let clean_endpoint = endpoint.trim().trim_end_matches('/').to_string();
    if enabled && clean_endpoint.is_empty() {
        return ApiResponse::error("Debes proporcionar la URL del Cloudflare Worker.");
    }
    if !clean_endpoint.is_empty()
        && !clean_endpoint.starts_with("https://")
        && !clean_endpoint.starts_with("http://localhost")
        && !clean_endpoint.starts_with("http://127.0.0.1")
    {
        return ApiResponse::error("La URL del Worker debe comenzar con https://");
    }

    if let Some(ref key_val) = api_key {
        let trimmed = key_val.trim();
        if !trimmed.is_empty() {
            if let Err(e) = save_catalogo_api_key(trimmed) {
                return ApiResponse::error(&e);
            }
        }
    }

    let clamped_debounce = debounce_secs
        .unwrap_or(DEFAULT_DEBOUNCE_SECS)
        .clamp(MIN_DEBOUNCE_SECS, MAX_DEBOUNCE_SECS);

    {
        let conn = match state.db.conn.lock() {
            Ok(c) => c,
            Err(_) => return ApiResponse::error("No se pudo bloquear la base de datos"),
        };

        if let Err(e) =
            guardar_config_clave(&conn, "CATALOGO_WEB_ENABLED", if enabled { "1" } else { "0" })
        {
            return ApiResponse::error(&e);
        }
        if let Err(e) = guardar_config_clave(&conn, "CATALOGO_WEB_ENDPOINT", &clean_endpoint) {
            return ApiResponse::error(&e);
        }
        if let Err(e) = guardar_config_clave(
            &conn,
            "CATALOGO_WEB_DEBOUNCE_SECS",
            &clamped_debounce.to_string(),
        ) {
            return ApiResponse::error(&e);
        }
    }

    match cargar_config(&state.db) {
        Ok(cfg) => ApiResponse::success("Configuración del catálogo web guardada", cfg),
        Err(e) => ApiResponse::error(&e),
    }
}

/// Crea/actualiza un vendedor web (cambiar PIN, desactivar o revocar sesiones) usando la `SYNC_API_KEY` cifrada.
#[command]
pub async fn administrar_vendedor_web(
    input: AdminVendedorInput,
    state: State<'_, AppState>,
) -> Result<ApiResponse<serde_json::Value>, ()> {
    let config = match cargar_config(&state.db) {
        Ok(c) => c,
        Err(e) => return Ok(ApiResponse::error(&e)),
    };

    if config.endpoint.is_empty() {
        return Ok(ApiResponse::error(
            "Configura primero la URL del Cloudflare Worker.",
        ));
    }

    let api_key = load_catalogo_api_key();
    if api_key.trim().is_empty() {
        return Ok(ApiResponse::error(
            "Configura primero la SYNC_API_KEY del catálogo web.",
        ));
    }

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
    {
        Ok(c) => c,
        Err(e) => return Ok(ApiResponse::error(&format!("Error HTTP: {}", e))),
    };

    let url = format!("{}/api/admin/vendedor", config.endpoint);
    let resp = match client
        .post(&url)
        .header("Authorization", format!("Bearer {}", api_key.trim()))
        .json(&input)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => return Ok(ApiResponse::error(&format!("Error de red: {}", e))),
    };

    let status = resp.status();
    let body: serde_json::Value = resp
        .json()
        .await
        .unwrap_or_else(|_| serde_json::json!({ "error": "Respuesta inválida del Worker" }));

    if !status.is_success() {
        let msg = body["error"]
            .as_str()
            .unwrap_or("Error al administrar vendedor en el Worker");
        return Ok(ApiResponse::error(msg));
    }

    Ok(ApiResponse::success("Vendedor actualizado en la nube", body))
}

