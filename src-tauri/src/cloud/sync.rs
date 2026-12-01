//! # Módulo de Sincronización en la Nube (BETA — Deshabilitado)
//!
//! Este módulo contiene la base del protocolo de sincronización bidireccional (PULL/PUSH)
//! para el modo multi-sucursal.
//!
//! **Estado actual:** Deshabilitado por defecto (`CLOUD_SYNC_BETA_ENABLED = false`).
//! Se descartó la infraestructura previa en Hetzner (VPS + Docker) y se rediseñará
//! hacia una arquitectura **AWS Serverless** (API Gateway + AWS Lambda en capa gratuita).
//!
//! Mientras permanezca en Beta:
//! - No se inicia ningún worker en segundo plano ni se abren conexiones extra a SQLite.
//! - No se realiza ninguna petición HTTP saliente.
//! - La aplicación opera 100% de forma local (con respaldos opcionales a Cloudflare R2).
//!
//! Consulta `CLOUD_SYNC_BETA.md` en la raíz del repositorio para el detalle técnico.

#![allow(dead_code)]

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tokio::time::sleep;

/// Bandera maestra de compilación para mantener la sincronización en la nube apagada en Beta.
pub const CLOUD_SYNC_BETA_ENABLED: bool = false;

#[derive(Serialize, Deserialize, Debug)]
pub struct SyncPayload {
    pub tabla: String,
    pub registro_id: String,
    pub accion: String,
    pub datos: serde_json::Value,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct SyncEvent {
    pub id: i64,
    pub tabla: String,
    pub registro_id: String,
    pub accion: String,
    pub datos: serde_json::Value,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct PullResponse {
    pub events: Vec<SyncEvent>,
}

/// Punto de entrada del worker de sincronización (actualmente deshabilitado en modo Beta).
///
/// Cuando se reactive con AWS Lambda + API Gateway, la URL del endpoint se leerá
/// desde configuración (`CLOUD_SYNC_ENDPOINT`) en lugar de una constante fija.
pub async fn start_background_sync(db_path: std::path::PathBuf) {
    if !CLOUD_SYNC_BETA_ENABLED {
        println!("[Sync][Beta] Sincronización en la nube deshabilitada. Operando en modo 100% local.");
        return;
    }

    println!("[Sync][Beta] Iniciando worker de sincronización bidireccional (AWS Serverless)...");
    let client = reqwest::Client::new();

    loop {
        sleep(Duration::from_secs(10)).await;

        if let Ok(mut conn) = Connection::open(&db_path) {
            let sync_enabled = get_config(&conn, "CLOUD_SYNC_ENABLED").unwrap_or_else(|| "0".to_string());
            let endpoint_base = get_config(&conn, "CLOUD_SYNC_ENDPOINT").unwrap_or_default();

            if sync_enabled != "1" || endpoint_base.trim().is_empty() {
                continue;
            }

            let api_key = get_config(&conn, "SYNC_API_KEY").unwrap_or_default();
            if api_key.trim().is_empty() {
                continue;
            }

            let last_id_str = get_config(&conn, "LAST_SYNC_EVENT_ID").unwrap_or_else(|| "0".to_string());
            let last_sync_event_id: i64 = last_id_str.parse().unwrap_or(0);

            let base = endpoint_base.trim_end_matches('/');
            let pull_url = format!("{}/sync/pull", base);
            let push_url = format!("{}/sync/push", base);

            // 1. FASE DE PULL (Descargar)
            if let Err(e) = pull_sync_data(&mut conn, &client, &pull_url, &api_key, last_sync_event_id).await {
                eprintln!("[Sync][Beta] Error en Pull: {}", e);
            }

            // 2. FASE DE PUSH (Subir)
            let payloads = fetch_pending_syncs(&conn);
            if !payloads.is_empty() {
                let req = client
                    .post(&push_url)
                    .header("Authorization", format!("Bearer {}", api_key))
                    .json(&payloads);

                match req.send().await {
                    Ok(res) if res.status().is_success() => {
                        println!("[Sync][Beta] Sincronización PUSH exitosa.");
                        mark_as_synced(&conn, &payloads);
                    }
                    Ok(res) => {
                        eprintln!("[Sync][Beta] El servidor rechazó los datos PUSH: {}", res.status());
                    }
                    Err(e) => {
                        eprintln!("[Sync][Beta] No se pudo conectar al endpoint AWS para PUSH: {}", e);
                    }
                }
            }
        }
    }
}

fn get_config(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row(
        "SELECT valor FROM configuracion WHERE clave = ?",
        params![key],
        |row| row.get(0),
    )
    .optional()
    .unwrap_or(None)
}

fn set_config(conn: &Connection, key: &str, value: &str) {
    let _ = conn.execute(
        "INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)",
        params![key, value],
    );
}

async fn pull_sync_data(
    conn: &mut Connection,
    client: &reqwest::Client,
    pull_url: &str,
    api_key: &str,
    last_id: i64,
) -> Result<(), Box<dyn std::error::Error>> {
    let url = format!("{}?after_id={}", pull_url, last_id);
    let res = client
        .get(&url)
        .header("Authorization", format!("Bearer {}", api_key))
        .send()
        .await?;

    if !res.status().is_success() {
        return Err(format!("Endpoint retornó HTTP {}", res.status()).into());
    }

    let body = res.json::<PullResponse>().await?;
    if body.events.is_empty() {
        return Ok(());
    }

    println!("[Sync][Beta] Procesando {} eventos desde la nube (PULL)...", body.events.len());
    let mut highest_id = last_id;

    for event in body.events {
        if !event.tabla.chars().all(|c| c.is_alphanumeric() || c == '_') {
            continue;
        }

        let tx = conn.transaction()?;

        if event.accion == "DELETE" {
            let _ = tx.execute(
                &format!("DELETE FROM {} WHERE sync_uuid = ?", event.tabla),
                params![event.registro_id],
            );
        } else if let serde_json::Value::Object(map) = event.datos {
            let existing_id: Option<i64> = tx
                .query_row(
                    &format!("SELECT id FROM {} WHERE sync_uuid = ?", event.tabla),
                    params![event.registro_id],
                    |row| row.get(0),
                )
                .optional()
                .unwrap_or(None);

            let mut columns = Vec::new();
            let mut placeholders = Vec::new();
            let mut set_clauses = Vec::new();
            let mut values: Vec<rusqlite::types::Value> = Vec::new();

            for (k, v) in map {
                if k == "id" || k == "_sync_queue_id" {
                    continue;
                }
                columns.push(k.clone());
                placeholders.push("?".to_string());
                set_clauses.push(format!("{} = ?", k));

                let sql_val = match v {
                    serde_json::Value::Null => rusqlite::types::Value::Null,
                    serde_json::Value::Bool(b) => rusqlite::types::Value::Integer(if b { 1 } else { 0 }),
                    serde_json::Value::Number(n) => {
                        if let Some(i) = n.as_i64() {
                            rusqlite::types::Value::Integer(i)
                        } else if let Some(f) = n.as_f64() {
                            rusqlite::types::Value::Real(f)
                        } else {
                            rusqlite::types::Value::Null
                        }
                    }
                    serde_json::Value::String(s) => rusqlite::types::Value::Text(s),
                    _ => rusqlite::types::Value::Null,
                };
                values.push(sql_val);
            }

            if !columns.is_empty() {
                if let Some(local_id) = existing_id {
                    let query = format!("UPDATE {} SET {} WHERE id = ?", event.tabla, set_clauses.join(", "));
                    values.push(rusqlite::types::Value::Integer(local_id));
                    let _ = tx.execute(&query, rusqlite::params_from_iter(values.iter()));
                } else {
                    let query = format!(
                        "INSERT INTO {} ({}) VALUES ({})",
                        event.tabla,
                        columns.join(", "),
                        placeholders.join(", ")
                    );
                    let _ = tx.execute(&query, rusqlite::params_from_iter(values.iter()));
                }
            }
        }

        // Prevención de ciclo infinito al re-aplicar eventos descargados
        let _ = tx.execute(
            "DELETE FROM sync_queue WHERE registro_id = ? AND estado = 'PENDIENTE'",
            params![event.registro_id],
        );

        tx.commit()?;

        if event.id > highest_id {
            highest_id = event.id;
        }
    }

    if highest_id > last_id {
        set_config(conn, "LAST_SYNC_EVENT_ID", &highest_id.to_string());
    }

    Ok(())
}

fn fetch_pending_syncs(conn: &Connection) -> Vec<SyncPayload> {
    let mut payloads = Vec::new();

    let mut stmt = match conn.prepare("SELECT id, tabla, registro_id, accion FROM sync_queue WHERE estado = 'PENDIENTE' LIMIT 50") {
        Ok(s) => s,
        Err(_) => return payloads,
    };

    let rows = match stmt.query_map([], |row| {
        Ok((
            row.get::<_, i64>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, String>(3)?,
        ))
    }) {
        Ok(r) => r,
        Err(_) => return payloads,
    };

    for row_res in rows {
        if let Ok((queue_id, tabla, registro_id, accion)) = row_res {
            let mut datos = serde_json::json!({});

            if accion != "DELETE" {
                datos = fetch_record_as_json(conn, &tabla, &registro_id).unwrap_or_else(|| serde_json::json!({}));
            }

            if let Some(obj) = datos.as_object_mut() {
                obj.insert("_sync_queue_id".to_string(), serde_json::json!(queue_id));
            }

            payloads.push(SyncPayload {
                tabla,
                registro_id,
                accion,
                datos,
            });
        }
    }
    payloads
}

fn fetch_record_as_json(conn: &Connection, table: &str, sync_uuid: &str) -> Option<serde_json::Value> {
    if !table.chars().all(|c| c.is_alphanumeric() || c == '_') {
        return None;
    }

    let query = format!("SELECT * FROM {} WHERE sync_uuid = ?", table);
    let mut stmt = conn.prepare(&query).ok()?;

    let mut columns = Vec::new();
    for col in stmt.column_names() {
        columns.push(col.to_string());
    }

    let mut rows = stmt.query([sync_uuid]).ok()?;

    if let Some(row) = rows.next().ok().flatten() {
        let mut map = serde_json::Map::new();

        for (i, col_name) in columns.iter().enumerate() {
            let value = row.get_ref(i).ok()?;
            use rusqlite::types::ValueRef;

            let json_val = match value {
                ValueRef::Null => serde_json::Value::Null,
                ValueRef::Integer(i) => serde_json::json!(i),
                ValueRef::Real(f) => serde_json::json!(f),
                ValueRef::Text(t) => serde_json::json!(String::from_utf8_lossy(t)),
                ValueRef::Blob(_) => serde_json::Value::Null,
            };

            map.insert(col_name.clone(), json_val);
        }

        return Some(serde_json::Value::Object(map));
    }

    None
}

fn mark_as_synced(conn: &Connection, payloads: &[SyncPayload]) {
    for payload in payloads {
        if let Some(queue_id) = payload.datos.get("_sync_queue_id").and_then(|v| v.as_i64()) {
            let _ = conn.execute(
                "UPDATE sync_queue SET estado = 'SINCRONIZADO' WHERE id = ?",
                [queue_id],
            );
        }
    }
}
