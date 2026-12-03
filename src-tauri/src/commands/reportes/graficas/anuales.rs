//reporte_ventas_anuales — últimos 5 años desde la fecha base.

use super::utils::{campo_total, filtro_facturable, joins_facturable, resolver_fecha};
use crate::commands::AppState;
use crate::models::*;
use chrono::{Datelike, Duration};
use rusqlite::params;
use std::collections::HashMap;
use tauri::State;

/// Obtener ventas anuales (últimos 5 años desde la fecha base).
#[tauri::command]
pub fn reporte_ventas_anuales(
    state: State<AppState>,
    facturable: Option<bool>,
    fecha_base: Option<String>,
) -> ApiResponse<VentasDiarias> {
    let conn = state.db.conn.lock().unwrap();

    let base = resolver_fecha(&fecha_base);
    let año_base = base.year();
    let inicio_str = format!("{:04}-01-01", año_base - 4);
    let fin_exclusivo = (base + Duration::days(1)).format("%Y-%m-%d").to_string();

    let query = format!(
        r#"SELECT substr(t.fecha, 1, 4) as anio, COALESCE(SUM({campo}), 0)
           FROM ticket t{joins}
           WHERE t.fecha >= ? AND t.fecha < ?{filtro}
           GROUP BY substr(t.fecha, 1, 4)"#,
        campo = campo_total(facturable),
        joins = joins_facturable(facturable),
        filtro = filtro_facturable(facturable),
    );

    let mut totales_por_anio: HashMap<String, f64> = HashMap::with_capacity(5);
    if let Ok(mut stmt) = conn.prepare(&query) {
        if let Ok(rows) = stmt.query_map(params![inicio_str, fin_exclusivo], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, f64>(1)?))
        }) {
            for (anio, total) in rows.flatten() {
                totales_por_anio.insert(anio, total);
            }
        }
    }

    let mut labels = Vec::with_capacity(5);
    let mut ventas = Vec::with_capacity(5);

    for i in (0..5).rev() {
        let año_str = (año_base - i).to_string();
        ventas.push(*totales_por_anio.get(&año_str).unwrap_or(&0.0));
        labels.push(año_str);
    }

    ApiResponse::success("Ventas anuales", VentasDiarias { labels, ventas })
}
