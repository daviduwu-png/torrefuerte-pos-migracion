-- =============================================================================
-- Torre Fuerte POS - Esquema D1 para Consulta Movil de Catalogo (Solo Lectura)
-- =============================================================================
-- Ejecutar local:  npx wrangler d1 execute torrefuerte-catalogo --local  --file=./schema.sql
-- Ejecutar remoto: npx wrangler d1 execute torrefuerte-catalogo --remote --file=./schema.sql

-- 1. Catalogo publico (NUNCA incluye precio_compra, proveedores, clientes ni tickets)
CREATE TABLE IF NOT EXISTS catalogo_publico (
    sync_uuid       TEXT PRIMARY KEY,
    nombre          TEXT NOT NULL,
    codigo_barras   TEXT,
    codigo_interno  TEXT,
    marca           TEXT,
    tipo_medida     TEXT NOT NULL DEFAULT 'UNIDAD',
    precio_venta    REAL NOT NULL,
    precio_mayoreo  REAL,
    stock           REAL NOT NULL DEFAULT 0,
    actualizado_en  TEXT NOT NULL
);

-- Indices B-Tree para busquedas exactas por codigos de barras e internos
-- (nombre y marca se buscan mediante catalogo_fts; evitar indices B-Tree sin uso reduce escrituras en D1)
CREATE INDEX IF NOT EXISTS idx_catalogo_codigo_barras  ON catalogo_publico(codigo_barras);
CREATE INDEX IF NOT EXISTS idx_catalogo_codigo_interno ON catalogo_publico(codigo_interno);

-- Indice Full-Text Search (FTS5) para busquedas instantaneas por nombre/marca sin escanear 17,000 filas.
-- `remove_diacritics 2` permite que "espatula" encuentre "Espátula" y viceversa.
CREATE VIRTUAL TABLE IF NOT EXISTS catalogo_fts USING fts5(
    nombre,
    marca,
    codigo_barras,
    codigo_interno,
    content='catalogo_publico',
    content_rowid='rowid',
    tokenize='unicode61 remove_diacritics 2'
);

-- Triggers para mantener catalogo_fts sincronizado automaticamente.
-- IMPORTANTE: el Worker usa `ON CONFLICT(sync_uuid) DO UPDATE` (no `INSERT OR REPLACE`)
-- para preservar el rowid y garantizar que estos triggers siempre mantengan FTS5 integro.
CREATE TRIGGER IF NOT EXISTS trg_catalogo_ai AFTER INSERT ON catalogo_publico BEGIN
    INSERT INTO catalogo_fts(rowid, nombre, marca, codigo_barras, codigo_interno)
    VALUES (new.rowid, new.nombre, coalesce(new.marca, ''), coalesce(new.codigo_barras, ''), coalesce(new.codigo_interno, ''));
END;

CREATE TRIGGER IF NOT EXISTS trg_catalogo_ad AFTER DELETE ON catalogo_publico BEGIN
    INSERT INTO catalogo_fts(catalogo_fts, rowid, nombre, marca, codigo_barras, codigo_interno)
    VALUES ('delete', old.rowid, old.nombre, coalesce(old.marca, ''), coalesce(old.codigo_barras, ''), coalesce(old.codigo_interno, ''));
END;

-- Solo re-indexa FTS5 si cambió algún campo buscable (nombre, marca o códigos).
-- Así las ventas (que solo actualizan stock) o cambios de precio escriben 1 sola fila en D1
-- en lugar de reescribir las tablas internas de FTS5 (~70% menos escrituras en plan Free).
DROP TRIGGER IF EXISTS trg_catalogo_au;
CREATE TRIGGER trg_catalogo_au
AFTER UPDATE ON catalogo_publico
WHEN old.nombre IS NOT new.nombre
  OR old.marca IS NOT new.marca
  OR old.codigo_barras IS NOT new.codigo_barras
  OR old.codigo_interno IS NOT new.codigo_interno
BEGIN
    INSERT INTO catalogo_fts(catalogo_fts, rowid, nombre, marca, codigo_barras, codigo_interno)
    VALUES ('delete', old.rowid, old.nombre, coalesce(old.marca, ''), coalesce(old.codigo_barras, ''), coalesce(old.codigo_interno, ''));
    INSERT INTO catalogo_fts(rowid, nombre, marca, codigo_barras, codigo_interno)
    VALUES (new.rowid, new.nombre, coalesce(new.marca, ''), coalesce(new.codigo_barras, ''), coalesce(new.codigo_interno, ''));
END;

-- 2. Vendedores autorizados para la consulta movil
CREATE TABLE IF NOT EXISTS vendedores (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario         TEXT NOT NULL UNIQUE,
    nombre          TEXT,
    pin_hash        TEXT NOT NULL,
    activo          INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0, 1)),
    token_version   INTEGER NOT NULL DEFAULT 1,
    creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    actualizado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- `usuario` ya tiene restricción UNIQUE (SQLite crea un índice único automático).
-- Eliminamos el índice redundante para ahorrar espacio y escrituras en D1.
DROP INDEX IF EXISTS idx_vendedores_usuario;

-- 3. Control de intentos fallidos de login (Rate Limiting costo $0 sin dominio propio)
CREATE TABLE IF NOT EXISTS login_intentos (
    clave           TEXT PRIMARY KEY,
    intentos        INTEGER NOT NULL DEFAULT 0,
    ventana_inicio  INTEGER NOT NULL,
    bloqueado_hasta INTEGER NOT NULL DEFAULT 0
);

