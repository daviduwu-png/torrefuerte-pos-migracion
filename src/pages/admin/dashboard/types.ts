export interface TopProductoItem {
  producto_id: number;
  nombre: string;
  codigo_interno?: string | null;
  unidades: number;
  ventas: number;
  ganancia: number;
}

export interface Estadisticas {
  ventas_hoy: number;
  ganancia_hoy: number;
  ventas_facturables: number;
  costo_facturables: number;
  ganancia_facturables: number;
  ventas_no_facturables: number;
  costo_no_facturables: number;
  ganancia_no_facturables: number;
  pago_efectivo: number;
  pago_tarjeta: number;
  pago_transferencia: number;
  pago_otros: number;
  top_productos: TopProductoItem[];
  tickets_hoy: number;
  tickets_mixtos: number;
  ticket_promedio: number;
  stock_bajo: number;
  devoluciones_hoy: number;
  clientes_atendidos: number;
  productos_vendidos: number;
}

export interface ChartData {
  name: string;
  ventas: number;
}
