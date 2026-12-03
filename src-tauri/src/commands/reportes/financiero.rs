use crate::commands::AppState;
use crate::models::*;
use rusqlite::params;
use rust_xlsxwriter::{Color, Format, FormatAlign, Workbook};
use std::collections::HashSet;
use tauri::State;

use super::utils::get_home_dir;

struct VentaRow {
    ticket_id: i64,
    folio: String,
    fecha: String,
    metodo_pago: String,
    ticket_total: f64,
    usuario: String,
    producto_id: i64,
    producto_nombre: String,
    facturable: bool,
    precio_compra_actual: f64,
    cantidad: f64,
    precio_venta_ticket: f64,
    subtotal: f64,
    costo_historico: f64,
}

struct DevolucionRow {
    ticket_id: i64,
    folio: String,
    fecha: String,
    producto_nombre: String,
    cantidad: f64,
    precio_unitario: f64,
    motivo: String,
    usuario: String,
}

fn round2(val: f64) -> f64 {
    (val * 100.0).round() / 100.0
}

/// `costo_historico` (y `precio_compra`) ya guarda el costo efectivo configurado en el producto
/// (con IVA si el producto tenía marcada la casilla de IVA en compra). Nunca re-aplicar IVA aquí.
fn effective_cost(v: &VentaRow) -> f64 {
    if v.costo_historico > 0.0 {
        v.costo_historico
    } else {
        v.precio_compra_actual
    }
}

fn write_sheet_headers(
    sheet: &mut rust_xlsxwriter::Worksheet,
    headers: &[&str],
    widths: &[f64],
    format: &Format,
) {
    for (i, h) in headers.iter().enumerate() {
        sheet.write_string_with_format(0, i as u16, *h, format).ok();
        if let Some(&w) = widths.get(i) {
            sheet.set_column_width(i as u16, w).ok();
        }
    }
}

/// Generar Reporte Financiero completo (Ventas Totales, Solo Facturables con IVA, Devoluciones)
#[tauri::command]
pub fn exportar_reporte_financiero(
    fecha_inicio: String,
    fecha_fin: String,
    state: State<AppState>,
) -> ApiResponse<String> {
    let inicio = fecha_inicio.trim().to_string();
    let fin = fecha_fin.trim().to_string();

    if inicio.is_empty() || fin.is_empty() {
        return ApiResponse::error("Debes seleccionar fecha de inicio y fecha de fin.");
    }
    if inicio > fin {
        return ApiResponse::error("La fecha de inicio no puede ser mayor que la fecha de fin.");
    }

    let conn = match state.db.conn.lock() {
        Ok(c) => c,
        Err(_) => return ApiResponse::error("No se pudo acceder a la base de datos."),
    };

    // Leer tasa de IVA configurada (por defecto 16% -> 0.16)
    let iva_pct: f64 = conn
        .query_row(
            "SELECT valor FROM configuracion WHERE clave = 'sistema_iva'",
            [],
            |row| row.get::<_, String>(0),
        )
        .ok()
        .and_then(|v| v.trim().parse::<f64>().ok())
        .filter(|v| v.is_finite() && *v >= 0.0 && *v <= 100.0)
        .unwrap_or(16.0);
    let iva_rate = iva_pct / 100.0;

    // 1. Ventas Totales (LEFT JOIN producto para no perder ventas de artículos eliminados;
    //    tp.cantidad > 0 para mostrar solo ventas netas activas, las devoluciones van en Hoja 3)
    let mut stmt = match conn.prepare(
        r#"SELECT
            t.id,
            t.folio_fiscal,
            t.fecha,
            t.metodo_pago,
            t.total,
            COALESCE(u.nombre, '') as usuario,
            tp.producto_id,
            COALESCE(p.nombre, 'Producto eliminado #' || tp.producto_id) as producto_nombre,
            COALESCE(p.facturable, 0) as facturable,
            COALESCE(p.precio_compra, 0) as precio_compra_actual,
            tp.cantidad,
            tp.precio_unitario as precio_venta_ticket,
            tp.subtotal,
            COALESCE(tp.costo_historico, 0) as costo_historico
        FROM ticket t
        LEFT JOIN usuario u ON t.usuario_id = u.id
        JOIN ticket_producto tp ON t.id = tp.ticket_id
        LEFT JOIN producto p ON tp.producto_id = p.id
        WHERE DATE(t.fecha) BETWEEN ?1 AND ?2
          AND tp.cantidad > 0
        ORDER BY t.fecha DESC, t.id DESC"#,
    ) {
        Ok(s) => s,
        Err(e) => return ApiResponse::error(&format!("Error al consultar ventas: {}", e)),
    };

    let ventas_totales: Vec<VentaRow> = match stmt.query_map(params![&inicio, &fin], |row| {
        Ok(VentaRow {
            ticket_id: row.get(0)?,
            folio: row.get(1)?,
            fecha: row.get(2)?,
            metodo_pago: row.get(3)?,
            ticket_total: row.get(4)?,
            usuario: row.get(5)?,
            producto_id: row.get(6)?,
            producto_nombre: row.get(7)?,
            facturable: row.get::<_, i64>(8)? == 1,
            precio_compra_actual: row.get(9)?,
            cantidad: row.get(10)?,
            precio_venta_ticket: row.get(11)?,
            subtotal: row.get(12)?,
            costo_historico: row.get(13)?,
        })
    }) {
        Ok(rows) => rows.filter_map(|r| r.ok()).collect(),
        Err(e) => return ApiResponse::error(&format!("Error al leer ventas: {}", e)),
    };

    // 2. Devoluciones (cantidad como f64 para no perder devoluciones decimales ej. 0.5m / 1.5kg)
    let mut stmt_dev = match conn.prepare(
        r#"SELECT
            d.ticket_id,
            t.folio_fiscal,
            d.fecha,
            COALESCE(p.nombre, 'Producto eliminado #' || d.producto_id) as producto_nombre,
            CAST(d.cantidad AS REAL) as cantidad,
            COALESCE(tp.precio_unitario, p.precio_venta, 0) as precio_unitario,
            COALESCE(d.motivo, '') as motivo,
            COALESCE(u.nombre, '') as usuario
        FROM devolucion d
        JOIN ticket t ON d.ticket_id = t.id
        LEFT JOIN producto p ON d.producto_id = p.id
        LEFT JOIN ticket_producto tp ON tp.ticket_id = d.ticket_id AND tp.producto_id = d.producto_id
        LEFT JOIN usuario u ON d.usuario_id = u.id
        WHERE DATE(d.fecha) BETWEEN ?1 AND ?2
        ORDER BY d.fecha DESC, d.id DESC"#,
    ) {
        Ok(s) => s,
        Err(e) => return ApiResponse::error(&format!("Error al consultar devoluciones: {}", e)),
    };

    let devoluciones: Vec<DevolucionRow> = match stmt_dev.query_map(params![&inicio, &fin], |row| {
        Ok(DevolucionRow {
            ticket_id: row.get(0)?,
            folio: row.get(1)?,
            fecha: row.get(2)?,
            producto_nombre: row.get(3)?,
            cantidad: row.get(4)?,
            precio_unitario: row.get(5)?,
            motivo: row.get(6)?,
            usuario: row.get(7)?,
        })
    }) {
        Ok(rows) => rows.filter_map(|r| r.ok()).collect(),
        Err(e) => return ApiResponse::error(&format!("Error al leer devoluciones: {}", e)),
    };

    drop(stmt);
    drop(stmt_dev);
    drop(conn);

    // --- Generación Excel ---
    // Directorio de reportes multiplataforma: ~/TorreFuerte/Reportes/
    let reportes_dir = get_home_dir().join("TorreFuerte").join("Reportes");
    if let Err(e) = std::fs::create_dir_all(&reportes_dir) {
        return ApiResponse::error(&format!(
            "No se pudo crear la carpeta de reportes ({}): {}",
            reportes_dir.display(),
            e
        ));
    }

    let file_name = format!("Reporte_Financiero_Del_{}_al_{}.xlsx", inicio, fin);
    let file_path = reportes_dir.join(&file_name);

    let mut workbook = Workbook::new();

    let header_format = Format::new()
        .set_bold()
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0x1E1B4B))
        .set_align(FormatAlign::Center);
    let total_label_format = Format::new()
        .set_bold()
        .set_background_color(Color::RGB(0xF1F5F9));
    let total_money_format = Format::new()
        .set_bold()
        .set_num_format("$#,##0.00")
        .set_background_color(Color::RGB(0xF1F5F9));
    let total_pct_format = Format::new()
        .set_bold()
        .set_num_format("0.0%")
        .set_background_color(Color::RGB(0xF1F5F9));
    let money_format = Format::new().set_num_format("$#,##0.00");
    let qty_format = Format::new().set_num_format("#,##0.###");

    // =========================================================================
    // Hoja 1: Ventas Totales
    // =========================================================================
    let sheet1 = workbook.add_worksheet();
    sheet1.set_name("Ventas Totales").ok();

    let h1 = [
        "Ticket ID",
        "Folio",
        "Fecha",
        "Método Pago",
        "Total Ticket",
        "Usuario",
        "Prod. ID",
        "Producto",
        "Facturable",
        "Cant.",
        "Precio Venta",
        "Subtotal",
        "Costo Unit. (Hist/Act)",
        "Ganancia Unit.",
        "Costo Total",
        "Ganancia Total",
    ];
    let w1 = [10.0, 14.0, 20.0, 14.0, 14.0, 16.0, 10.0, 36.0, 11.0, 9.0, 14.0, 14.0, 18.0, 14.0, 14.0, 15.0];
    write_sheet_headers(sheet1, &h1, &w1, &header_format);

    let mut row = 1u32;
    let mut seen_tickets = HashSet::<i64>::new();
    let mut total_tickets_sum = 0.0;
    let mut total_subtotal_global = 0.0;
    let mut total_costo_global = 0.0;
    let mut total_ganancia_global = 0.0;

    for v in &ventas_totales {
        let costo_final = effective_cost(v);

        let ganancia_unitaria = round2(v.precio_venta_ticket - costo_final);
        let costo_total = round2(v.cantidad * costo_final);
        let ganancia_total = round2(v.subtotal - costo_total);

        sheet1.write_number(row, 0, v.ticket_id as f64).ok();
        sheet1.write_string(row, 1, &v.folio).ok();
        sheet1.write_string(row, 2, &v.fecha).ok();
        sheet1.write_string(row, 3, &v.metodo_pago).ok();
        sheet1
            .write_number_with_format(row, 4, v.ticket_total, &money_format)
            .ok();
        sheet1.write_string(row, 5, &v.usuario).ok();
        sheet1.write_number(row, 6, v.producto_id as f64).ok();
        sheet1.write_string(row, 7, &v.producto_nombre).ok();
        sheet1
            .write_string(row, 8, if v.facturable { "Sí" } else { "No" })
            .ok();
        sheet1
            .write_number_with_format(row, 9, v.cantidad, &qty_format)
            .ok();
        sheet1
            .write_number_with_format(row, 10, v.precio_venta_ticket, &money_format)
            .ok();
        sheet1
            .write_number_with_format(row, 11, v.subtotal, &money_format)
            .ok();
        sheet1
            .write_number_with_format(row, 12, costo_final, &money_format)
            .ok();
        sheet1
            .write_number_with_format(row, 13, ganancia_unitaria, &money_format)
            .ok();
        sheet1
            .write_number_with_format(row, 14, costo_total, &money_format)
            .ok();
        sheet1
            .write_number_with_format(row, 15, ganancia_total, &money_format)
            .ok();

        if seen_tickets.insert(v.ticket_id) {
            total_tickets_sum += v.ticket_total;
        }
        total_subtotal_global += v.subtotal;
        total_costo_global += costo_total;
        total_ganancia_global += ganancia_total;
        row += 1;
    }

    row += 1;
    let margen_global = if total_subtotal_global > 0.0 {
        total_ganancia_global / total_subtotal_global
    } else {
        0.0
    };
    sheet1
        .write_string_with_format(row, 3, "TOTAL TICKETS:", &total_label_format)
        .ok();
    sheet1
        .write_number_with_format(row, 4, round2(total_tickets_sum), &total_money_format)
        .ok();
    sheet1
        .write_string_with_format(row, 10, "VENTAS NETAS:", &total_label_format)
        .ok();
    sheet1
        .write_number_with_format(row, 11, round2(total_subtotal_global), &total_money_format)
        .ok();
    sheet1
        .write_string_with_format(row, 13, "TOTALES:", &total_label_format)
        .ok();
    sheet1
        .write_number_with_format(row, 14, round2(total_costo_global), &total_money_format)
        .ok();
    sheet1
        .write_number_with_format(row, 15, round2(total_ganancia_global), &total_money_format)
        .ok();

    row += 1;
    sheet1
        .write_string_with_format(row, 14, "MARGEN %:", &total_label_format)
        .ok();
    sheet1
        .write_number_with_format(row, 15, margen_global, &total_pct_format)
        .ok();

    // =========================================================================
    // Hoja 2: Solo Facturables (Desglose fiscal con IVA configurado)
    // =========================================================================
    let sheet2 = workbook.add_worksheet();
    sheet2.set_name("Solo Facturables").ok();

    let iva_col_label = format!("IVA ({:.0}%)", iva_pct);
    let h2 = [
        "Ticket ID",
        "Folio",
        "Fecha",
        "Método",
        "ID Prod",
        "Producto",
        "Cant.",
        "Precio c/IVA",
        "Base sin IVA",
        iva_col_label.as_str(),
        "Total c/IVA",
        "Costo Unit. (Hist/Act)",
        "Costo Total",
        "Ganancia Total",
    ];
    let w2 = [10.0, 14.0, 20.0, 14.0, 10.0, 36.0, 9.0, 14.0, 14.0, 13.0, 14.0, 18.0, 14.0, 15.0];
    write_sheet_headers(sheet2, &h2, &w2, &header_format);

    row = 1;
    let mut total_base_fact = 0.0;
    let mut total_iva_fact = 0.0;
    let mut total_facturable = 0.0;
    let mut total_costo_fact = 0.0;
    let mut total_ganancia_fact = 0.0;

    for f in ventas_totales.iter().filter(|v| v.facturable) {
        let costo_final = effective_cost(f);

        // Precio de venta incluye IVA -> desglosar base gravable e IVA trasladado
        let base_sin_iva = if iva_rate > 0.0 {
            round2(f.subtotal / (1.0 + iva_rate))
        } else {
            round2(f.subtotal)
        };
        let iva_trasladado = round2(f.subtotal - base_sin_iva);
        let costo_total = round2(f.cantidad * costo_final);
        let ganancia_total = round2(f.subtotal - costo_total);

        sheet2.write_number(row, 0, f.ticket_id as f64).ok();
        sheet2.write_string(row, 1, &f.folio).ok();
        sheet2.write_string(row, 2, &f.fecha).ok();
        sheet2.write_string(row, 3, &f.metodo_pago).ok();
        sheet2.write_number(row, 4, f.producto_id as f64).ok();
        sheet2.write_string(row, 5, &f.producto_nombre).ok();
        sheet2
            .write_number_with_format(row, 6, f.cantidad, &qty_format)
            .ok();
        sheet2
            .write_number_with_format(row, 7, f.precio_venta_ticket, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 8, base_sin_iva, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 9, iva_trasladado, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 10, f.subtotal, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 11, costo_final, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 12, costo_total, &money_format)
            .ok();
        sheet2
            .write_number_with_format(row, 13, ganancia_total, &money_format)
            .ok();

        total_base_fact += base_sin_iva;
        total_iva_fact += iva_trasladado;
        total_facturable += f.subtotal;
        total_costo_fact += costo_total;
        total_ganancia_fact += ganancia_total;
        row += 1;
    }

    row += 1;
    let margen_fact = if total_facturable > 0.0 {
        total_ganancia_fact / total_facturable
    } else {
        0.0
    };
    sheet2
        .write_string_with_format(row, 7, "TOTALES FACT.:", &total_label_format)
        .ok();
    sheet2
        .write_number_with_format(row, 8, round2(total_base_fact), &total_money_format)
        .ok();
    sheet2
        .write_number_with_format(row, 9, round2(total_iva_fact), &total_money_format)
        .ok();
    sheet2
        .write_number_with_format(row, 10, round2(total_facturable), &total_money_format)
        .ok();
    sheet2
        .write_number_with_format(row, 12, round2(total_costo_fact), &total_money_format)
        .ok();
    sheet2
        .write_number_with_format(row, 13, round2(total_ganancia_fact), &total_money_format)
        .ok();

    row += 1;
    sheet2
        .write_string_with_format(row, 12, "MARGEN %:", &total_label_format)
        .ok();
    sheet2
        .write_number_with_format(row, 13, margen_fact, &total_pct_format)
        .ok();

    // =========================================================================
    // Hoja 3: Solo No Facturables (Ventas, costo y ganancia sin desglose de IVA)
    // =========================================================================
    let sheet_nf = workbook.add_worksheet();
    sheet_nf.set_name("Solo No Facturables").ok();
    let h_nf = [
        "Ticket ID",
        "Folio",
        "Fecha",
        "Método",
        "ID Prod",
        "Producto",
        "Cant.",
        "Precio Venta",
        "Subtotal",
        "Costo Unit. (Hist/Act)",
        "Ganancia Unit.",
        "Costo Total",
        "Ganancia Total",
    ];
    let w_nf = [10.0, 14.0, 20.0, 14.0, 10.0, 36.0, 9.0, 14.0, 14.0, 18.0, 14.0, 14.0, 15.0];
    write_sheet_headers(sheet_nf, &h_nf, &w_nf, &header_format);

    row = 1;
    let mut total_no_fact = 0.0;
    let mut total_costo_no_fact = 0.0;
    let mut total_ganancia_no_fact = 0.0;

    for nf in ventas_totales.iter().filter(|v| !v.facturable) {
        let costo_final = effective_cost(nf);
        let ganancia_unitaria = round2(nf.precio_venta_ticket - costo_final);
        let costo_total = round2(nf.cantidad * costo_final);
        let ganancia_total = round2(nf.subtotal - costo_total);

        sheet_nf.write_number(row, 0, nf.ticket_id as f64).ok();
        sheet_nf.write_string(row, 1, &nf.folio).ok();
        sheet_nf.write_string(row, 2, &nf.fecha).ok();
        sheet_nf.write_string(row, 3, &nf.metodo_pago).ok();
        sheet_nf.write_number(row, 4, nf.producto_id as f64).ok();
        sheet_nf.write_string(row, 5, &nf.producto_nombre).ok();
        sheet_nf
            .write_number_with_format(row, 6, nf.cantidad, &qty_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 7, nf.precio_venta_ticket, &money_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 8, nf.subtotal, &money_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 9, costo_final, &money_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 10, ganancia_unitaria, &money_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 11, costo_total, &money_format)
            .ok();
        sheet_nf
            .write_number_with_format(row, 12, ganancia_total, &money_format)
            .ok();

        total_no_fact += nf.subtotal;
        total_costo_no_fact += costo_total;
        total_ganancia_no_fact += ganancia_total;
        row += 1;
    }

    row += 1;
    let margen_no_fact = if total_no_fact > 0.0 {
        total_ganancia_no_fact / total_no_fact
    } else {
        0.0
    };
    sheet_nf
        .write_string_with_format(row, 7, "TOTAL NO FACT.:", &total_label_format)
        .ok();
    sheet_nf
        .write_number_with_format(row, 8, round2(total_no_fact), &total_money_format)
        .ok();
    sheet_nf
        .write_string_with_format(row, 10, "TOTALES:", &total_label_format)
        .ok();
    sheet_nf
        .write_number_with_format(row, 11, round2(total_costo_no_fact), &total_money_format)
        .ok();
    sheet_nf
        .write_number_with_format(row, 12, round2(total_ganancia_no_fact), &total_money_format)
        .ok();

    row += 1;
    sheet_nf
        .write_string_with_format(row, 11, "MARGEN %:", &total_label_format)
        .ok();
    sheet_nf
        .write_number_with_format(row, 12, margen_no_fact, &total_pct_format)
        .ok();

    // =========================================================================
    // Hoja 4: Devoluciones (con decimales exactos y monto devuelto)
    // =========================================================================
    let sheet3 = workbook.add_worksheet();
    sheet3.set_name("Devoluciones").ok();
    let h3 = [
        "Ticket ID",
        "Folio Orig.",
        "Fecha Devolución",
        "Producto",
        "Cant. Devuelta",
        "Precio Unit.",
        "Monto Devuelto",
        "Motivo",
        "Usuario",
    ];
    let w3 = [10.0, 14.0, 20.0, 36.0, 14.0, 14.0, 15.0, 26.0, 16.0];
    write_sheet_headers(sheet3, &h3, &w3, &header_format);

    row = 1;
    let mut total_devuelto_monto = 0.0;
    for d in &devoluciones {
        let monto = round2(d.cantidad * d.precio_unitario);
        sheet3.write_number(row, 0, d.ticket_id as f64).ok();
        sheet3.write_string(row, 1, &d.folio).ok();
        sheet3.write_string(row, 2, &d.fecha).ok();
        sheet3.write_string(row, 3, &d.producto_nombre).ok();
        sheet3
            .write_number_with_format(row, 4, d.cantidad, &qty_format)
            .ok();
        sheet3
            .write_number_with_format(row, 5, d.precio_unitario, &money_format)
            .ok();
        sheet3
            .write_number_with_format(row, 6, monto, &money_format)
            .ok();
        sheet3.write_string(row, 7, &d.motivo).ok();
        sheet3.write_string(row, 8, &d.usuario).ok();

        total_devuelto_monto += monto;
        row += 1;
    }

    row += 1;
    sheet3
        .write_string_with_format(row, 5, "TOTAL DEVUELTO:", &total_label_format)
        .ok();
    sheet3
        .write_number_with_format(row, 6, round2(total_devuelto_monto), &total_money_format)
        .ok();

    if let Err(e) = workbook.save(&file_path) {
        return ApiResponse::error(&format!("Error al guardar reporte financiero: {}", e));
    }

    ApiResponse::success(
        &format!("Reporte generado exitosamente en: {}", file_path.display()),
        file_path.to_string_lossy().to_string(),
    )
}
