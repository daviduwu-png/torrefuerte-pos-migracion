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

-- Indices B-Tree para busquedas exactas y por prefijo (codigos de barras e internos)
CREATE INDEX IF NOT EXISTS idx_catalogo_codigo_barras  ON catalogo_publico(codigo_barras);
CREATE INDEX IF NOT EXISTS idx_catalogo_codigo_interno ON catalogo_publico(codigo_interno);
CREATE INDEX IF NOT EXISTS idx_catalogo_nombre         ON catalogo_publico(nombre);
CREATE INDEX IF NOT EXISTS idx_catalogo_actualizado    ON catalogo_publico(actualizado_en);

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

CREATE TRIGGER IF NOT EXISTS trg_catalogo_au AFTER UPDATE ON catalogo_publico BEGIN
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

CREATE INDEX IF NOT EXISTS idx_vendedores_usuario ON vendedores(usuario);

-- 3. Control de intentos fallidos de login (Rate Limiting costo $0 sin dominio propio)
CREATE TABLE IF NOT EXISTS login_intentos (
    clave           TEXT PRIMARY KEY,
    intentos        INTEGER NOT NULL DEFAULT 0,
    ventana_inicio  INTEGER NOT NULL,
    bloqueado_hasta INTEGER NOT NULL DEFAULT 0
);

