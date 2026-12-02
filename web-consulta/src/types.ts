export interface CatalogoProducto {
  sync_uuid: string;
  nombre: string;
  codigo_barras: string | null;
  codigo_interno: string | null;
  marca: string | null;
  tipo_medida: string;
  precio_venta: number;
  precio_mayoreo: number | null;
  stock: number;
  actualizado_en: string;
}

export interface SessionData {
  token: string;
  expira_en: string;
  vendedor: {
    usuario: string;
    nombre: string | null;
  };
}

