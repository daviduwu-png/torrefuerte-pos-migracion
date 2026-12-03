//obtener_estadisticas — estadísticas del día seleccionado para las StatCards del dashboard.

use super::utils::{filtro_facturable, resolver_fecha};
use crate::commands::AppState;
use crate::models::*;
use chrono::Duration;
use rusqlite::params;
use tauri::State;

/// Estadísticas del día seleccionado (ventas, tickets, productos vendidos, stock bajo, devoluciones).
#[tauri::command]
pub fn obtener_estadisticas(
    state: State<AppState>,
    facturable: Option<bool>,
    fecha_base: Option<String>,
) -> ApiResponse<serde_json::Value> {
    let conn = state.db.conn.lock().unwrap();

    let base = resolver_fecha(&fecha_base);
    let inicio_dia = base.format("%Y-%m-%d").to_string();
    let fin_dia = (base + Duration::days(1)).format("%Y-%m-%d").to_string();

    let filtro_f = filtro_facturable(facturable);

    // Desglose Facturable vs No Facturable del día (ventas, costo efectivo y ganancia)
    // `costo_historico` y `precio_compra` ya incluyen IVA si el producto lo tenía marcado.
    // Usar esta única fuente garantiza que General === Facturables + No Facturables al centavo.
    let (
        ventas_facturables,
        costo_facturables,
        ventas_no_facturables,
        costo_no_facturables,
    ): (f64, f64, f64, f64) = conn
        .query_row(
            r#"SELECT
                   COALESCE(SUM(CASE WHEN COALESCE(p.facturable, 0) = 1 THEN tp.subtotal ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN COALESCE(p.facturable, 0) = 1 THEN
                       tp.cantidad * (CASE WHEN COALESCE(tp.costo_historico, 0) > 0 THEN tp.costo_historico ELSE COALESCE(p.precio_compra, 0) END)
                   ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN COALESCE(p.facturable, 0) = 0 THEN tp.subtotal ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN COALESCE(p.facturable, 0) = 0 THEN
                       tp.cantidad * (CASE WHEN COALESCE(tp.costo_historico, 0) > 0 THEN tp.costo_historico ELSE COALESCE(p.precio_compra, 0) END)
                   ELSE 0 END), 0)
               FROM ticket t
               JOIN ticket_producto tp ON t.id = tp.ticket_id
               LEFT JOIN producto p ON tp.producto_id = p.id
               WHERE t.fecha >= ? AND t.fecha < ?
                 AND tp.cantidad > 0"#,
            params![&inicio_dia, &fin_dia],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        )
        .unwrap_or((0.0, 0.0, 0.0, 0.0));

    let ventas_hoy = match facturable {
        Some(true) => ventas_facturables,
        Some(false) => ventas_no_facturables,
        None => ventas_facturables + ventas_no_facturables,
    };

    let ganancia_facturables = ventas_facturables - costo_facturables;
    let ganancia_no_facturables = ventas_no_facturables - costo_no_facturables;
    let ganancia_hoy = match facturable {
        Some(true) => ganancia_facturables,
        Some(false) => ganancia_no_facturables,
        None => ganancia_facturables + ganancia_no_facturables,
    };

    // Tickets activos del día (excluye tickets devueltos al 100%, mismo criterio en General y filtros)
    let tickets_hoy: i64 = if facturable.is_none() {
        conn.query_row(
            r#"SELECT COUNT(DISTINCT t.id)
               FROM ticket t
               JOIN ticket_producto tp ON t.id = tp.ticket_id
               WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0"#,
            params![&inicio_dia, &fin_dia],
            |row| row.get(0),
        )
        .unwrap_or(0)
    } else {
        let q = format!(
            r#"SELECT COUNT(DISTINCT t.id)
               FROM ticket t
               JOIN ticket_producto tp ON t.id = tp.ticket_id
               LEFT JOIN producto p ON tp.producto_id = p.id
               WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0{}"#,
            filtro_f
        );
        conn.query_row(&q, params![&inicio_dia, &fin_dia], |row| row.get(0))
            .unwrap_or(0)
    };

    // Tickets mixtos del día: contienen al menos 1 producto facturable y 1 no facturable activos.
    // Cumplen: tickets_facturables + tickets_no_facturables - tickets_mixtos == tickets_general.
    let tickets_mixtos: i64 = conn
        .query_row(
            r#"SELECT COUNT(*) FROM (
                   SELECT t.id
                   FROM ticket t
                   JOIN ticket_producto tp ON t.id = tp.ticket_id
                   LEFT JOIN producto p ON tp.producto_id = p.id
                   WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0
                   GROUP BY t.id
                   HAVING SUM(CASE WHEN COALESCE(p.facturable, 0) = 1 THEN 1 ELSE 0 END) > 0
                      AND SUM(CASE WHEN COALESCE(p.facturable, 0) = 0 THEN 1 ELSE 0 END) > 0
               )"#,
            params![&inicio_dia, &fin_dia],
            |row| row.get(0),
        )
        .unwrap_or(0);

    // Productos vendidos del día (solo líneas activas con cantidad > 0)
    let productos_vendidos_hoy: f64 = if facturable.is_none() {
        conn.query_row(
            r#"SELECT COALESCE(SUM(tp.cantidad), 0)
               FROM ticket_producto tp
               JOIN ticket t ON tp.ticket_id = t.id
               WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0"#,
            params![&inicio_dia, &fin_dia],
            |row| row.get(0),
        )
        .unwrap_or(0.0)
    } else {
        let q = format!(
            r#"SELECT COALESCE(SUM(tp.cantidad), 0)
               FROM ticket_producto tp
               JOIN ticket t ON tp.ticket_id = t.id
               LEFT JOIN producto p ON tp.producto_id = p.id
               WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0{}"#,
            filtro_f
        );
        conn.query_row(&q, params![&inicio_dia, &fin_dia], |row| row.get(0))
            .unwrap_or(0.0)
    };

    // Stock bajo global (< 10 unidades)
    let stock_bajo: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM producto WHERE stock < 10",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    // Devoluciones del día (filtradas por facturable si aplica)
    let devoluciones_hoy: i64 = if facturable.is_none() {
        conn.query_row(
            "SELECT COUNT(*) FROM devolucion WHERE fecha >= ? AND fecha < ?",
            params![&inicio_dia, &fin_dia],
            |row| row.get(0),
        )
        .unwrap_or(0)
    } else {
        let q = format!(
            r#"SELECT COUNT(*)
               FROM devolucion d
               LEFT JOIN producto p ON d.producto_id = p.id
               WHERE d.fecha >= ? AND d.fecha < ?{}"#,
            filtro_f
        );
        conn.query_row(&q, params![&inicio_dia, &fin_dia], |row| row.get(0))
            .unwrap_or(0)
    };

    // Desglose global por método de pago del día (siempre coincide con la Dona Fiscal)
    let (pago_efectivo, pago_tarjeta, pago_transferencia, pago_otros): (f64, f64, f64, f64) = conn
        .query_row(
            r#"SELECT
                   COALESCE(SUM(CASE WHEN LOWER(metodo_pago) LIKE '%efectivo%' THEN total ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN LOWER(metodo_pago) LIKE '%tarjeta%' OR LOWER(metodo_pago) LIKE '%débito%' OR LOWER(metodo_pago) LIKE '%debito%' OR LOWER(metodo_pago) LIKE '%crédito%' OR LOWER(metodo_pago) LIKE '%credito%' THEN total ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN LOWER(metodo_pago) LIKE '%transferencia%' OR LOWER(metodo_pago) LIKE '%spei%' THEN total ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN LOWER(metodo_pago) NOT LIKE '%efectivo%'
                                      AND LOWER(metodo_pago) NOT LIKE '%tarjeta%'
                                      AND LOWER(metodo_pago) NOT LIKE '%débito%'
                                      AND LOWER(metodo_pago) NOT LIKE '%debito%'
                                      AND LOWER(metodo_pago) NOT LIKE '%crédito%'
                                      AND LOWER(metodo_pago) NOT LIKE '%credito%'
                                      AND LOWER(metodo_pago) NOT LIKE '%transferencia%'
                                      AND LOWER(metodo_pago) NOT LIKE '%spei%'
                                     THEN total ELSE 0 END), 0)
               FROM ticket
               WHERE fecha >= ? AND fecha < ?"#,
            params![&inicio_dia, &fin_dia],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        )
        .unwrap_or((0.0, 0.0, 0.0, 0.0));

    // Top 5 productos más vendidos globales del día
    let top_query = r#"SELECT
               tp.producto_id,
               COALESCE(p.nombre, 'Producto eliminado #' || tp.producto_id) as nombre,
               p.codigo_interno,
               COALESCE(SUM(tp.cantidad), 0) as unidades,
               COALESCE(SUM(tp.subtotal), 0) as ventas,
               COALESCE(SUM(tp.subtotal - (tp.cantidad * (CASE WHEN COALESCE(tp.costo_historico, 0) > 0 THEN tp.costo_historico ELSE COALESCE(p.precio_compra, 0) END))), 0) as ganancia
           FROM ticket t
           JOIN ticket_producto tp ON t.id = tp.ticket_id
           LEFT JOIN producto p ON tp.producto_id = p.id
           WHERE t.fecha >= ? AND t.fecha < ? AND tp.cantidad > 0
           GROUP BY tp.producto_id
           ORDER BY ventas DESC, unidades DESC
           LIMIT 5"#;

    let top_productos: Vec<serde_json::Value> = conn
        .prepare(top_query)
        .and_then(|mut stmt| {
            let rows = stmt.query_map(params![&inicio_dia, &fin_dia], |row| {
                Ok(serde_json::json!({
                    "producto_id":    row.get::<_, i64>(0)?,
                    "nombre":         row.get::<_, String>(1)?,
                    "codigo_interno": row.get::<_, Option<String>>(2)?,
                    "unidades":       row.get::<_, f64>(3)?,
                    "ventas":         row.get::<_, f64>(4)?,
                    "ganancia":       row.get::<_, f64>(5)?,
                }))
            })?;
            Ok(rows.filter_map(|r| r.ok()).collect())
        })
        .unwrap_or_default();

    let stats = serde_json::json!({
        "ventas_hoy":              ventas_hoy,
        "ganancia_hoy":            ganancia_hoy,
        "ventas_facturables":      ventas_facturables,
        "costo_facturables":       costo_facturables,
        "ganancia_facturables":    ganancia_facturables,
        "ventas_no_facturables":   ventas_no_facturables,
        "costo_no_facturables":    costo_no_facturables,
        "ganancia_no_facturables": ganancia_no_facturables,
        "pago_efectivo":           pago_efectivo,
        "pago_tarjeta":            pago_tarjeta,
        "pago_transferencia":      pago_transferencia,
        "pago_otros":              pago_otros,
        "top_productos":           top_productos,
        "tickets_hoy":             tickets_hoy,
        "tickets_mixtos":          tickets_mixtos,
        "productos_vendidos_hoy":  productos_vendidos_hoy,
        "stock_bajo":              stock_bajo,
        "devoluciones_hoy":        devoluciones_hoy,
        "ticket_promedio": if tickets_hoy > 0 { ventas_hoy / tickets_hoy as f64 } else { 0.0 }
    });

    ApiResponse::success("Estadísticas obtenidas", stats)
}
