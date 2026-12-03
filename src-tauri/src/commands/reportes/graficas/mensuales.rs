//reporte_ventas_mensuales — últimos 12 meses desde la fecha base.

use super::utils::{campo_total, filtro_facturable, joins_facturable, resolver_fecha, MESES_ES};
use crate::commands::AppState;
use crate::models::*;
use chrono::{Datelike, Duration};
use rusqlite::params;
use std::collections::HashMap;
use tauri::State;

/// Obtener ventas mensuales (últimos 12 meses desde la fecha base).
#[tauri::command]
pub fn reporte_ventas_mensuales(
    state: State<AppState>,
    facturable: Option<bool>,
    fecha_base: Option<String>,
) -> ApiResponse<VentasDiarias> {
    let conn = state.db.conn.lock().unwrap();

    let base = resolver_fecha(&fecha_base);
    let base_total_months = base.year() * 12 + (base.month() as i32 - 1);
    let inicio_months = base_total_months - 11;
    let inicio_str = format!(
        "{:04}-{:02}-01",
        inicio_months.div_euclid(12),
        inicio_months.rem_euclid(12) + 1
    );
    let fin_exclusivo = (base + Duration::days(1)).format("%Y-%m-%d").to_string();

    let query = format!(
        r#"SELECT substr(t.fecha, 1, 7) as mes, COALESCE(SUM({campo}), 0)
           FROM ticket t{joins}
           WHERE t.fecha >= ? AND t.fecha < ?{filtro}
           GROUP BY substr(t.fecha, 1, 7)"#,
        campo = campo_total(facturable),
        joins = joins_facturable(facturable),
        filtro = filtro_facturable(facturable),
    );

    let mut totales_por_mes: HashMap<String, f64> = HashMap::with_capacity(12);
    if let Ok(mut stmt) = conn.prepare(&query) {
        if let Ok(rows) = stmt.query_map(params![inicio_str, fin_exclusivo], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, f64>(1)?))
        }) {
            for (mes, total) in rows.flatten() {
                totales_por_mes.insert(mes, total);
            }
        }
    }

    let mut labels = Vec::with_capacity(12);
    let mut ventas = Vec::with_capacity(12);

    for i in (0..12).rev() {
        let target_months = base_total_months - i;
        let año = target_months.div_euclid(12);
        let mes = target_months.rem_euclid(12) as usize;

        labels.push(format!("{} {}", MESES_ES[mes], año));

        let mes_str = format!("{:04}-{:02}", año, mes + 1);
        ventas.push(*totales_por_mes.get(&mes_str).unwrap_or(&0.0));
    }

    ApiResponse::success("Ventas mensuales", VentasDiarias { labels, ventas })
}
