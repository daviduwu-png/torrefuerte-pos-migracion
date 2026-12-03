import { hashPin, signJwt, timingSafeEqualStrings, verifyJwt, verifyPin } from "./crypto";
import type {
  AdminVendedorPayload,
  CatalogoPublicoItem,
  Env,
  SyncCatalogoPayload,
  VendedorRow,
} from "./types";

const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 60;
const LOGIN_LOCKOUT_SECONDS = 15 * 60;
const MAX_SYNC_BATCH = 250;
const SEARCH_LIMIT = 25;
const PIN_REGEX = /^\d{6}$/;

function buildCorsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin");
  const configured = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  let allowOrigin = "";
  if (configured.includes("*")) {
    allowOrigin = "*";
  } else if (origin && configured.includes(origin)) {
    allowOrigin = origin;
  } else if (
    origin &&
    origin.startsWith("https://") &&
    configured.some((p) => p.startsWith("*.") && origin.endsWith(p.slice(1)))
  ) {
    allowOrigin = origin;
  }

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (allowOrigin) {
    headers["Access-Control-Allow-Origin"] = allowOrigin;
  }
  return headers;
}

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: HeadersInit,
  extraHeaders?: HeadersInit
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get("Authorization");
  if (!auth) return null;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match ? match[1].trim() : null;
}

async function isSyncAuthorized(request: Request, env: Env): Promise<boolean> {
  if (!env.SYNC_API_KEY) return false;
  const token = extractBearerToken(request);
  if (!token) return false;
  return timingSafeEqualStrings(token, env.SYNC_API_KEY);
}

function getClientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

// ---------------------------------------------------------------------------
// Rate Limiting en D1 (costo $0, funciona incluso en *.workers.dev sin dominio)
// ---------------------------------------------------------------------------
async function checkRateLimit(
  db: D1Database,
  keys: string[]
): Promise<{ retryAfter: number; hasRecords: boolean }> {
  if (keys.length === 0) return { retryAfter: 0, hasRecords: false };

  const now = Math.floor(Date.now() / 1000);
  const placeholders = keys.map(() => "?").join(", ");
  const res = await db
    .prepare(`SELECT bloqueado_hasta FROM login_intentos WHERE clave IN (${placeholders})`)
    .bind(...keys)
    .all<{ bloqueado_hasta: number }>();

  let maxRetryAfter = 0;
  for (const row of res.results) {
    if (row.bloqueado_hasta > now) {
      maxRetryAfter = Math.max(maxRetryAfter, row.bloqueado_hasta - now);
    }
  }
  return { retryAfter: maxRetryAfter, hasRecords: res.results.length > 0 };
}

async function recordLoginFailure(db: D1Database, keys: string[]): Promise<void> {
  if (keys.length === 0) return;

  const now = Math.floor(Date.now() / 1000);
  const lockoutUntil = now + LOGIN_LOCKOUT_SECONDS;
  const expireCutoff = now - LOGIN_WINDOW_SECONDS;

  const upsertSql = `
    INSERT INTO login_intentos (clave, intentos, ventana_inicio, bloqueado_hasta)
    VALUES (?, 1, ?, 0)
    ON CONFLICT(clave) DO UPDATE SET
      intentos = CASE
        WHEN (? - login_intentos.ventana_inicio) <= ? THEN login_intentos.intentos + 1
        ELSE 1
      END,
      ventana_inicio = CASE
        WHEN (? - login_intentos.ventana_inicio) <= ? THEN login_intentos.ventana_inicio
        ELSE ?
      END,
      bloqueado_hasta = CASE
        WHEN (CASE WHEN (? - login_intentos.ventana_inicio) <= ? THEN login_intentos.intentos + 1 ELSE 1 END) >= ?
        THEN ?
        ELSE 0
      END
  `;

  const stmts: D1PreparedStatement[] = keys.map((key) =>
    db
      .prepare(upsertSql)
      .bind(
        key,
        now,
        now,
        LOGIN_WINDOW_SECONDS,
        now,
        LOGIN_WINDOW_SECONDS,
        now,
        now,
        LOGIN_WINDOW_SECONDS,
        MAX_LOGIN_ATTEMPTS,
        lockoutUntil
      )
  );

  // Limpieza perezosa de registros expirados para evitar crecimiento infinito de login_intentos
  stmts.push(
    db
      .prepare("DELETE FROM login_intentos WHERE bloqueado_hasta < ? AND ventana_inicio < ?")
      .bind(now, expireCutoff)
  );

  await db.batch(stmts);
}

async function clearLoginFailures(db: D1Database, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const placeholders = keys.map(() => "?").join(", ");
  await db
    .prepare(`DELETE FROM login_intentos WHERE clave IN (${placeholders})`)
    .bind(...keys)
    .run();
}

// ---------------------------------------------------------------------------
// POST /api/login
// ---------------------------------------------------------------------------
async function handleLogin(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  if (!env.JWT_SECRET) {
    return jsonResponse({ error: "Servidor sin JWT_SECRET configurado" }, 500, corsHeaders);
  }

  let body: { usuario?: unknown; pin?: unknown };
  try {
    body = (await request.json()) as { usuario?: unknown; pin?: unknown };
  } catch {
    return jsonResponse({ error: "JSON invalido" }, 400, corsHeaders);
  }

  const usuario = typeof body.usuario === "string" ? body.usuario.trim().toLowerCase() : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";

  if (!usuario || !PIN_REGEX.test(pin)) {
    return jsonResponse(
      { error: "Ingresa un usuario valido y un PIN numerico de 6 digitos" },
      400,
      corsHeaders
    );
  }

  const ip = getClientIp(request);
  const rateKeys = [`ip:${ip}`, `user:${usuario}`];
  const { retryAfter, hasRecords } = await checkRateLimit(env.DB, rateKeys);
  if (retryAfter > 0) {
    return jsonResponse(
      {
        error: `Demasiados intentos fallidos. Intenta nuevamente en ${Math.ceil(retryAfter / 60)} min.`,
        retry_after: retryAfter,
      },
      429,
      corsHeaders,
      { "Retry-After": String(retryAfter) }
    );
  }

  const vendedor = await env.DB.prepare(
    "SELECT id, usuario, nombre, pin_hash, activo, token_version FROM vendedores WHERE usuario = ?"
  )
    .bind(usuario)
    .first<VendedorRow>();

  if (!vendedor || vendedor.activo !== 1) {
    await recordLoginFailure(env.DB, rateKeys);
    return jsonResponse({ error: "Usuario o PIN incorrecto" }, 401, corsHeaders);
  }

  const validPin = await verifyPin(pin, vendedor.pin_hash);
  if (!validPin) {
    await recordLoginFailure(env.DB, rateKeys);
    return jsonResponse({ error: "Usuario o PIN incorrecto" }, 401, corsHeaders);
  }

  // Solo ejecuta DELETE si realmente había intentos fallidos previos (ahorra escrituras en D1)
  if (hasRecords) {
    await clearLoginFailures(env.DB, rateKeys);
  }

  const ttlDays = Math.max(1, Number(env.JWT_TTL_DAYS || "7") || 7);
  const { token, exp } = await signJwt(
    {
      sub: vendedor.id,
      usuario: vendedor.usuario,
      nombre: vendedor.nombre,
      ver: vendedor.token_version,
    },
    env.JWT_SECRET,
    ttlDays * 86400
  );

  return jsonResponse(
    {
      token,
      expira_en: new Date(exp * 1000).toISOString(),
      vendedor: {
        usuario: vendedor.usuario,
        nombre: vendedor.nombre,
      },
    },
    200,
    corsHeaders
  );
}

// ---------------------------------------------------------------------------
// GET /api/buscar?q=...
// ---------------------------------------------------------------------------
function buildFtsQuery(raw: string): string | null {
  // Conserva únicamente letras Unicode y números; evita operadores o signos sueltos que rompan FTS5
  const tokens = raw
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 8);

  if (tokens.length === 0) return null;
  // Cada termino entre comillas + prefijo * para encontrar "tala" -> "taladro"
  return tokens.map((t) => `"${t}"*`).join(" ");
}

async function handleBuscar(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  if (!env.JWT_SECRET) {
    return jsonResponse({ error: "Servidor sin JWT_SECRET configurado" }, 500, corsHeaders);
  }

  const token = extractBearerToken(request);
  if (!token) {
    return jsonResponse({ error: "Token requerido" }, 401, corsHeaders);
  }

  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (!payload) {
    return jsonResponse({ error: "Sesion invalida o expirada" }, 401, corsHeaders);
  }

  // Validar consulta ANTES de tocar D1 (ahorra lecturas en búsquedas vacías o de 1 carácter)
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();

  if (q.length < 2) {
    return jsonResponse({ resultados: [], total: 0 }, 200, corsHeaders);
  }

  // 1 solo round-trip a D1: valida revocación del vendedor + búsqueda exacta por códigos B-Tree
  const [vendedorRes, exactosRes] = await env.DB.batch([
    env.DB.prepare("SELECT activo, token_version FROM vendedores WHERE id = ?").bind(payload.sub),
    env.DB.prepare(
      `SELECT sync_uuid, nombre, codigo_barras, codigo_interno, marca, tipo_medida,
              precio_venta, precio_mayoreo, stock, actualizado_en
       FROM catalogo_publico
       WHERE codigo_barras = ? OR codigo_interno = ?
       LIMIT ?`
    ).bind(q, q, SEARCH_LIMIT),
  ]);

  const vendedor = (vendedorRes.results?.[0] ?? null) as
    | { activo: number; token_version: number }
    | null;

  if (!vendedor || vendedor.activo !== 1 || vendedor.token_version !== payload.ver) {
    return jsonResponse({ error: "Sesion revocada. Inicia sesion nuevamente." }, 401, corsHeaders);
  }

  const resultados: CatalogoPublicoItem[] = [];
  const seen = new Set<string>();
  const exactos = (exactosRes.results ?? []) as CatalogoPublicoItem[];

  for (const row of exactos) {
    seen.add(row.sync_uuid);
    resultados.push(row);
  }

  // Cortocircuito: si hubo coincidencia exacta por código de barras (o código largo sin espacios),
  // no desperdiciar una segunda consulta FTS5 en D1.
  const matchedExactBarcode = exactos.some((row) => row.codigo_barras === q);
  const isLongCodeMatch = exactos.length > 0 && !q.includes(" ") && q.length >= 6;

  // 2. Busqueda Full-Text (FTS5) con subconsulta LIMIT antes del JOIN para minimizar rows_read
  const remaining = SEARCH_LIMIT - resultados.length;
  const ftsQuery = !matchedExactBarcode && !isLongCodeMatch ? buildFtsQuery(q) : null;

  if (remaining > 0 && ftsQuery) {
    try {
      const ftsResults = await env.DB.prepare(
        `SELECT p.sync_uuid, p.nombre, p.codigo_barras, p.codigo_interno, p.marca, p.tipo_medida,
                p.precio_venta, p.precio_mayoreo, p.stock, p.actualizado_en
         FROM (
           SELECT rowid, bm25(catalogo_fts) AS score
           FROM catalogo_fts
           WHERE catalogo_fts MATCH ?
           ORDER BY score
           LIMIT ?
         ) f
         JOIN catalogo_publico p ON p.rowid = f.rowid
         ORDER BY f.score`
      )
        .bind(ftsQuery, SEARCH_LIMIT)
        .all<CatalogoPublicoItem>();

      for (const row of ftsResults.results) {
        if (!seen.has(row.sync_uuid) && resultados.length < SEARCH_LIMIT) {
          seen.add(row.sync_uuid);
          resultados.push(row);
        }
      }
    } catch (err) {
      console.warn("[FTS5 Query Warning]", ftsQuery, err);
    }
  }

  return jsonResponse(
    { resultados, total: resultados.length },
    200,
    corsHeaders,
    { "Cache-Control": "private, max-age=15" }
  );
}

// ---------------------------------------------------------------------------
// POST /api/sync/catalogo (validado con SYNC_API_KEY)
// ---------------------------------------------------------------------------
async function handleSyncCatalogo(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  if (!(await isSyncAuthorized(request, env))) {
    return jsonResponse({ error: "No autorizado" }, 401, corsHeaders);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: "JSON invalido" }, 400, corsHeaders);
  }

  let productos: CatalogoPublicoItem[] = [];
  let eliminados: string[] = [];

  if (Array.isArray(rawBody)) {
    productos = rawBody as CatalogoPublicoItem[];
  } else if (rawBody && typeof rawBody === "object") {
    const payload = rawBody as SyncCatalogoPayload;
    if (Array.isArray(payload.productos)) productos = payload.productos;
    if (Array.isArray(payload.eliminados)) {
      eliminados = payload.eliminados.filter((id): id is string => typeof id === "string" && id.trim().length > 0);
    }
  } else {
    return jsonResponse({ error: "Formato de payload invalido" }, 400, corsHeaders);
  }

  if (productos.length + eliminados.length === 0) {
    return jsonResponse({ ok: true, procesados: 0, eliminados: 0 }, 200, corsHeaders);
  }

  if (productos.length + eliminados.length > MAX_SYNC_BATCH) {
    return jsonResponse(
      { error: `El lote excede el maximo permitido de ${MAX_SYNC_BATCH} elementos por peticion` },
      400,
      corsHeaders
    );
  }

  const nowIso = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];

  const upsertSql = `
    INSERT INTO catalogo_publico (
      sync_uuid, nombre, codigo_barras, codigo_interno, marca, tipo_medida,
      precio_venta, precio_mayoreo, stock, actualizado_en
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(sync_uuid) DO UPDATE SET
      nombre = excluded.nombre,
      codigo_barras = excluded.codigo_barras,
      codigo_interno = excluded.codigo_interno,
      marca = excluded.marca,
      tipo_medida = excluded.tipo_medida,
      precio_venta = excluded.precio_venta,
      precio_mayoreo = excluded.precio_mayoreo,
      stock = excluded.stock,
      actualizado_en = excluded.actualizado_en
    WHERE catalogo_publico.nombre IS NOT excluded.nombre
       OR catalogo_publico.codigo_barras IS NOT excluded.codigo_barras
       OR catalogo_publico.codigo_interno IS NOT excluded.codigo_interno
       OR catalogo_publico.marca IS NOT excluded.marca
       OR catalogo_publico.tipo_medida IS NOT excluded.tipo_medida
       OR catalogo_publico.precio_venta IS NOT excluded.precio_venta
       OR catalogo_publico.precio_mayoreo IS NOT excluded.precio_mayoreo
       OR catalogo_publico.stock IS NOT excluded.stock
  `;

  for (const item of productos) {
    if (
      !item ||
      typeof item.sync_uuid !== "string" ||
      !item.sync_uuid.trim() ||
      typeof item.nombre !== "string" ||
      !item.nombre.trim() ||
      typeof item.precio_venta !== "number" ||
      !Number.isFinite(item.precio_venta) ||
      typeof item.stock !== "number" ||
      !Number.isFinite(item.stock)
    ) {
      return jsonResponse(
        { error: "Producto invalido en el lote (requiere sync_uuid, nombre, precio_venta y stock)" },
        400,
        corsHeaders
      );
    }

    const precioMayoreo =
      typeof item.precio_mayoreo === "number" && Number.isFinite(item.precio_mayoreo)
        ? item.precio_mayoreo
        : null;

    stmts.push(
      env.DB.prepare(upsertSql).bind(
        item.sync_uuid.trim(),
        item.nombre.trim(),
        item.codigo_barras?.trim() || null,
        item.codigo_interno?.trim() || null,
        item.marca?.trim() || null,
        item.tipo_medida?.trim() || "UNIDAD",
        item.precio_venta,
        precioMayoreo,
        item.stock,
        item.actualizado_en?.trim() || nowIso
      )
    );
  }

  for (const uuid of eliminados) {
    stmts.push(env.DB.prepare("DELETE FROM catalogo_publico WHERE sync_uuid = ?").bind(uuid.trim()));
  }

  await env.DB.batch(stmts);

  return jsonResponse(
    {
      ok: true,
      procesados: productos.length,
      eliminados: eliminados.length,
      actualizado_en: nowIso,
    },
    200,
    corsHeaders
  );
}

// ---------------------------------------------------------------------------
// POST /api/admin/vendedor (validado con SYNC_API_KEY)
// ---------------------------------------------------------------------------
async function handleAdminVendedor(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  if (!(await isSyncAuthorized(request, env))) {
    return jsonResponse({ error: "No autorizado" }, 401, corsHeaders);
  }

  let body: AdminVendedorPayload;
  try {
    body = (await request.json()) as AdminVendedorPayload;
  } catch {
    return jsonResponse({ error: "JSON invalido" }, 400, corsHeaders);
  }

  const usuario = typeof body.usuario === "string" ? body.usuario.trim().toLowerCase() : "";
  if (!usuario) {
    return jsonResponse({ error: "Campo 'usuario' es requerido" }, 400, corsHeaders);
  }

  if (body.pin !== undefined && (typeof body.pin !== "string" || !PIN_REGEX.test(body.pin.trim()))) {
    return jsonResponse({ error: "El PIN debe ser numerico de exactamente 6 digitos" }, 400, corsHeaders);
  }

  const existing = await env.DB.prepare(
    "SELECT id, usuario, nombre, pin_hash, activo, token_version FROM vendedores WHERE usuario = ?"
  )
    .bind(usuario)
    .first<VendedorRow>();

  const nowIso = new Date().toISOString();

  if (!existing) {
    if (!body.pin) {
      return jsonResponse(
        { error: "Para crear un vendedor nuevo debes enviar un 'pin' de 6 digitos" },
        400,
        corsHeaders
      );
    }
    const pinHash = await hashPin(body.pin.trim());
    const activo = body.activo === false ? 0 : 1;
    const nombre = body.nombre?.trim() || null;

    await env.DB.prepare(
      `INSERT INTO vendedores (usuario, nombre, pin_hash, activo, token_version, creado_en, actualizado_en)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    )
      .bind(usuario, nombre, pinHash, activo, nowIso, nowIso)
      .run();

    const created = await env.DB.prepare(
      "SELECT id, usuario, nombre, activo, token_version FROM vendedores WHERE usuario = ?"
    )
      .bind(usuario)
      .first();

    return jsonResponse({ ok: true, accion: "creado", vendedor: created }, 201, corsHeaders);
  }

  const nextPinHash = body.pin ? await hashPin(body.pin.trim()) : existing.pin_hash;
  const nextActivo = body.activo !== undefined ? (body.activo ? 1 : 0) : existing.activo;
  const nextNombre = body.nombre !== undefined ? body.nombre?.trim() || null : existing.nombre;
  const shouldBumpVersion = Boolean(body.pin || body.revocar_sesiones || body.activo === false);
  const nextTokenVersion = shouldBumpVersion ? existing.token_version + 1 : existing.token_version;

  await env.DB.prepare(
    `UPDATE vendedores
     SET nombre = ?, pin_hash = ?, activo = ?, token_version = ?, actualizado_en = ?
     WHERE id = ?`
  )
    .bind(nextNombre, nextPinHash, nextActivo, nextTokenVersion, nowIso, existing.id)
    .run();

  return jsonResponse(
    {
      ok: true,
      accion: "actualizado",
      vendedor: {
        id: existing.id,
        usuario: existing.usuario,
        nombre: nextNombre,
        activo: nextActivo,
        token_version: nextTokenVersion,
      },
    },
    200,
    corsHeaders
  );
}

// ---------------------------------------------------------------------------
// Router principal
// ---------------------------------------------------------------------------
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (request.method === "GET" && path === "/api/health") {
        return jsonResponse({ ok: true, service: "torrefuerte-catalogo-api" }, 200, corsHeaders);
      }
      if (request.method === "POST" && path === "/api/login") {
        return await handleLogin(request, env, corsHeaders);
      }
      if (request.method === "GET" && path === "/api/buscar") {
        return await handleBuscar(request, env, corsHeaders);
      }
      if (request.method === "POST" && path === "/api/sync/catalogo") {
        return await handleSyncCatalogo(request, env, corsHeaders);
      }
      if (request.method === "POST" && path === "/api/admin/vendedor") {
        return await handleAdminVendedor(request, env, corsHeaders);
      }

      return jsonResponse({ error: "Ruta no encontrada" }, 404, corsHeaders);
    } catch (err) {
      console.error("[Worker Error]", err);
      return jsonResponse({ error: "Error interno del servidor" }, 500, corsHeaders);
    }
  },
};

