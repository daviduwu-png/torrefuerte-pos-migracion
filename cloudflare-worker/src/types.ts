export interface Env {
  DB: D1Database;
  SYNC_API_KEY: string;
  JWT_SECRET: string;
  ALLOWED_ORIGINS?: string;
  JWT_TTL_DAYS?: string;
}

export interface CatalogoPublicoItem {
  sync_uuid: string;
  nombre: string;
  codigo_barras?: string | null;
  codigo_interno?: string | null;
  marca?: string | null;
  tipo_medida?: string | null;
  precio_venta: number;
  precio_mayoreo?: number | null;
  stock: number;
  actualizado_en?: string;
}

export interface SyncCatalogoPayload {
  productos?: CatalogoPublicoItem[];
  eliminados?: string[];
}

export interface VendedorRow {
  id: number;
  usuario: string;
  nombre: string | null;
  pin_hash: string;
  activo: number;
  token_version: number;
}

export interface AdminVendedorPayload {
  usuario: string;
  nombre?: string | null;
  pin?: string;
  activo?: boolean;
  revocar_sesiones?: boolean;
}

export interface JwtPayload {
  sub: number;
  usuario: string;
  nombre: string | null;
  ver: number;
  iat: number;
  exp: number;
}

