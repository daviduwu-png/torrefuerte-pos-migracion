import type { CatalogoProducto, SessionData } from "./types";

const SESSION_KEY = "tf_consulta_session_v1";
const SEARCH_CACHE_TTL_MS = 20_000;
const SEARCH_CACHE_MAX_ENTRIES = 50;
const searchCache = new Map<string, { expiresAt: number; items: CatalogoProducto[] }>();

export function getApiBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL as string | undefined) || "";
  return envUrl.trim().replace(/\/+$/, "");
}

export function loadSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionData;
    if (!parsed?.token || !parsed?.vendedor?.usuario) return null;
    if (parsed.expira_en && Date.parse(parsed.expira_en) <= Date.now()) {
      clearSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: SessionData): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
  searchCache.clear();
}

export class UnauthorizedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function loginVendedor(usuario: string, pin: string): Promise<SessionData> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error("Falta configurar VITE_API_URL en el despliegue.");
  }

  const resp = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario: usuario.trim(), pin: pin.trim() }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<SessionData> & { error?: string };
  if (!resp.ok || !data.token || !data.vendedor) {
    throw new Error(data.error || "No se pudo iniciar sesión");
  }

  const session: SessionData = {
    token: data.token,
    expira_en: data.expira_en || "",
    vendedor: data.vendedor,
  };
  saveSession(session);
  return session;
}

export async function buscarCatalogo(
  query: string,
  token: string,
  signal?: AbortSignal
): Promise<CatalogoProducto[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error("Falta configurar VITE_API_URL en el despliegue.");
  }

  const normalizedKey = query.trim().toLowerCase();
  const cached = searchCache.get(normalizedKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const url = `${baseUrl}/api/buscar?q=${encodeURIComponent(query)}`;
  const resp = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  const data = (await resp.json().catch(() => ({}))) as {
    resultados?: CatalogoProducto[];
    error?: string;
  };

  if (resp.status === 401) {
    clearSession();
    throw new UnauthorizedError(data.error || "Sesión revocada o expirada");
  }

  if (!resp.ok) {
    throw new Error(data.error || "Error al consultar el catálogo");
  }

  const items = Array.isArray(data.resultados) ? data.resultados : [];
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) searchCache.delete(oldestKey);
  }
  searchCache.set(normalizedKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, items });

  return items;
}

/**
 * Formatea una fecha ISO UTC como "Actualizado hace X min" / "hace X h" / "hace X d".
 */
export function formatActualizadoHace(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return "Actualizado recientemente";

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Actualizado hace <1 min";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Actualizado hace ${diffMin} min`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Actualizado hace ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  return `Actualizado hace ${diffDays} d`;
}

