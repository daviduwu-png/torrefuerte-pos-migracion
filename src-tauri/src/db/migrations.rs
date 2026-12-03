use rusqlite::Connection;

/// Tablas principales preparadas con `sync_uuid` para futura sincronización en la nube (Beta - AWS Serverless).
const SYNC_TABLES: [&str; 10] = [
    "producto",
    "ticket",
    "cliente",
    "categoria",
    "usuario",
    "devolucion",
    "cuenta_por_cobrar",
    "cotizacion",
    "pedido_proveedor",
    "apartado",
];

/// Ejecuta las migraciones estructurales (columna `sync_uuid`) y garantiza que los triggers
/// experimentales de `sync_queue` permanezcan desactivados mientras Cloud Sync esté en Beta.
pub fn run_migrations(conn: &Connection) -> rusqlite::Result<()> {
    // 1. Siempre limpiar triggers antiguos de sync_queue para evitar bloqueos, sobrecarga
    //    o errores de constraint NOT NULL en operación 100% local.
    disable_beta_sync_triggers(conn);

    // 2. Verificar si la migración de columna `sync_uuid` ya se aplicó.
    let is_migrated = check_if_migrated(conn)?;
    if !is_migrated {
        println!("[Migración] Preparando columnas sync_uuid (modo local seguro)...");

        // Desactivar llaves foráneas temporalmente durante la migración estructural
        conn.execute_batch("PRAGMA foreign_keys = OFF;")?;
        conn.execute_batch("BEGIN TRANSACTION;")?;

        match perform_uuid_migration(conn) {
            Ok(_) => {
                conn.execute_batch("COMMIT;")?;
                println!("[Migración] Columnas sync_uuid preparadas con éxito.");
            }
            Err(e) => {
                conn.execute_batch("ROLLBACK;")?;
                eprintln!("[Migración] Error durante la migración, revirtiendo cambios: {}", e);
                let _ = conn.execute_batch("PRAGMA foreign_keys = ON;");
                return Err(e);
            }
        }

        conn.execute_batch("PRAGMA foreign_keys = ON;")?;
    }

    // 3. Preparar rastreo ligero de cambios públicos de `producto` para Catálogo Web Móvil
    ensure_catalogo_web_tracking(conn)?;

    Ok(())
}

/// Elimina cualquier trigger previo de `sync_queue` (de la fase experimental de Hetzner)
/// y limpia eventos pendientes obsoletos para no afectar la operación local.
fn disable_beta_sync_triggers(conn: &Connection) {
    for tabla in SYNC_TABLES {
        let _ = conn.execute(&format!("DROP TRIGGER IF EXISTS trg_{}_insert;", tabla), []);
        let _ = conn.execute(&format!("DROP TRIGGER IF EXISTS trg_{}_update;", tabla), []);
        let _ = conn.execute(&format!("DROP TRIGGER IF EXISTS trg_{}_delete;", tabla), []);
    }
    let _ = conn.execute("DELETE FROM sync_queue WHERE estado = 'PENDIENTE'", []);
    let _ = conn.execute(
        "UPDATE configuracion SET valor = '0' WHERE clave = 'CLOUD_SYNC_ENABLED'",
        [],
    );
}

fn check_if_migrated(conn: &Connection) -> rusqlite::Result<bool> {
    // Si la tabla producto no existe aún, no hay nada que migrar
    let table_exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='producto';",
        [],
        |row| row.get(0),
    )?;

    if table_exists == 0 {
        return Ok(true);
    }

    // Revisar si la columna 'sync_uuid' existe en la tabla 'producto'
    let mut stmt = conn.prepare("PRAGMA table_info(producto);")?;
    let mut rows = stmt.query([])?;

    while let Some(row) = rows.next()? {
        let name: String = row.get(1)?;
        if name == "sync_uuid" {
            return Ok(true);
        }
    }

    Ok(false)
}

fn perform_uuid_migration(conn: &Connection) -> rusqlite::Result<()> {
    // Estrategia de "Doble ID" para no romper la operación local:
    // 1. El 'id' local (INTEGER) se mantiene intacto para todas las relaciones y la UI.
    // 2. Se agrega 'sync_uuid' (TEXT) como identificador global preparado para la futura
    //    sincronización serverless en AWS Lambda (actualmente en Beta / deshabilitada).
    // 3. NO se crean triggers de `sync_queue` mientras la sincronización esté en Beta.

    for tabla in SYNC_TABLES {
        let _ = conn.execute(&format!("ALTER TABLE {} ADD COLUMN sync_uuid TEXT;", tabla), []);

        // Asignar un UUIDv4 a registros existentes sin sync_uuid
        let _ = conn.execute(
            &format!(
                "
                UPDATE {}
                SET sync_uuid = lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-a' || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))
                WHERE sync_uuid IS NULL;
                ",
                tabla
            ),
            [],
        );

        let _ = conn.execute(
            &format!(
                "CREATE UNIQUE INDEX IF NOT EXISTS idx_{}_sync_uuid ON {}(sync_uuid);",
                tabla, tabla
            ),
            [],
        );

        // Trigger ligero únicamente para auto-generar sync_uuid en nuevos registros locales
        let _ = conn.execute(
            &format!(
                "
                CREATE TRIGGER IF NOT EXISTS trg_{}_auto_uuid
                AFTER INSERT ON {}
                FOR EACH ROW
                WHEN NEW.sync_uuid IS NULL
                BEGIN
                    UPDATE {}
                    SET sync_uuid = lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-a' || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))
                    WHERE rowid = NEW.rowid;
                END;
                ",
                tabla, tabla, tabla
            ),
            [],
        );
    }

    Ok(())
}

/// Prepara la columna `actualizado_en`, la tabla `catalogo_web_eliminados` y triggers
/// ligeros únicamente sobre los campos públicos de `producto` para sincronización
/// unidireccional hacia Cloudflare D1 (sin afectar ventas ni otras tablas).
fn ensure_catalogo_web_tracking(conn: &Connection) -> rusqlite::Result<()> {
    let table_exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='producto';",
        [],
        |row| row.get(0),
    )?;
    if table_exists == 0 {
        return Ok(());
    }

    // 1. Verificar si existe `actualizado_en` en `producto`
    let mut has_actualizado_en = false;
    {
        let mut stmt = conn.prepare("PRAGMA table_info(producto);")?;
        let mut rows = stmt.query([])?;
        while let Some(row) = rows.next()? {
            let name: String = row.get(1)?;
            if name == "actualizado_en" {
                has_actualizado_en = true;
                break;
            }
        }
    }

    if !has_actualizado_en {
        println!("[Migración] Agregando columna producto.actualizado_en para catálogo web...");
        conn.execute("ALTER TABLE producto ADD COLUMN actualizado_en TEXT;", [])?;
        conn.execute(
            "UPDATE producto SET actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE actualizado_en IS NULL;",
            [],
        )?;
    }

    conn.execute_batch(
        "
        CREATE INDEX IF NOT EXISTS idx_producto_actualizado_en ON producto(actualizado_en);
        -- Eliminar índices redundantes en SQLite local (codigo_barras/codigo_interno ya son UNIQUE)
        DROP INDEX IF EXISTS idx_codigo_barras;
        DROP INDEX IF EXISTS idx_codigo_interno;

        CREATE TABLE IF NOT EXISTS catalogo_web_eliminados (
            sync_uuid TEXT PRIMARY KEY,
            eliminado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        );

        -- Marca `actualizado_en` en inserciones nuevas si viene NULL
        CREATE TRIGGER IF NOT EXISTS trg_producto_catalogo_insert
        AFTER INSERT ON producto
        FOR EACH ROW
        WHEN NEW.actualizado_en IS NULL
        BEGIN
            UPDATE producto
            SET actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE rowid = NEW.rowid;
        END;

        -- Marca `actualizado_en` solo cuando realmente cambia algún valor público del catálogo
        -- (evita disparar subidas masivas por UPDATEs sin cambio real, ej. importaciones o sanitizaciones)
        DROP TRIGGER IF EXISTS trg_producto_catalogo_update;
        CREATE TRIGGER trg_producto_catalogo_update
        AFTER UPDATE OF nombre, codigo_barras, codigo_interno, marca, tipo_medida, precio_venta, precio_mayoreo, stock
        ON producto
        FOR EACH ROW
        WHEN OLD.nombre IS NOT NEW.nombre
          OR OLD.codigo_barras IS NOT NEW.codigo_barras
          OR OLD.codigo_interno IS NOT NEW.codigo_interno
          OR OLD.marca IS NOT NEW.marca
          OR OLD.tipo_medida IS NOT NEW.tipo_medida
          OR OLD.precio_venta IS NOT NEW.precio_venta
          OR OLD.precio_mayoreo IS NOT NEW.precio_mayoreo
          OR OLD.stock IS NOT NEW.stock
        BEGIN
            UPDATE producto
            SET actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE rowid = NEW.rowid;
        END;

        -- Registra bajas de producto para eliminarlas también en Cloudflare D1
        CREATE TRIGGER IF NOT EXISTS trg_producto_catalogo_delete
        AFTER DELETE ON producto
        FOR EACH ROW
        WHEN OLD.sync_uuid IS NOT NULL
        BEGIN
            INSERT OR REPLACE INTO catalogo_web_eliminados (sync_uuid, eliminado_en)
            VALUES (OLD.sync_uuid, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));
        END;

        -- Claves de configuración iniciales (no sobrescribe valores existentes)
        INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('CATALOGO_WEB_ENABLED', '0');
        INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('CATALOGO_WEB_ENDPOINT', '');
        INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('CATALOGO_WEB_LAST_SYNC', '');
        INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('CATALOGO_WEB_DEBOUNCE_SECS', '90');
        ",
    )?;

    Ok(())
}
