import { useState, useEffect, useRef } from "react";
import { api } from "../../../../api/tauri";
import { Estadisticas, ChartData } from "../types";

const EMPTY_STATS: Estadisticas = {
  ventas_hoy: 0,
  ganancia_hoy: 0,
  ventas_facturables: 0,
  costo_facturables: 0,
  ganancia_facturables: 0,
  ventas_no_facturables: 0,
  costo_no_facturables: 0,
  ganancia_no_facturables: 0,
  pago_efectivo: 0,
  pago_tarjeta: 0,
  pago_transferencia: 0,
  pago_otros: 0,
  top_productos: [],
  tickets_hoy: 0,
  tickets_mixtos: 0,
  ticket_promedio: 0,
  stock_bajo: 0,
  devoluciones_hoy: 0,
  clientes_atendidos: 0,
  productos_vendidos: 0,
};

function toChart(d?: { labels: string[]; ventas: number[] } | null): ChartData[] {
  if (!d) return [];
  return d.labels.map((label: string, idx: number) => ({
    name: label,
    ventas: d.ventas[idx] ?? 0,
  }));
}

export function useDashboard(facturable: boolean | null, fechaBase: string | null) {
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const hasLoadedRef = useRef(false);
  const [estadisticas, setEstadisticas] = useState<Estadisticas>(EMPTY_STATS);
  const [ventasDiarias, setVentasDiarias] = useState<ChartData[]>([]);
  const [ventasSemanales, setVentasSemanales] = useState<ChartData[]>([]);
  const [ventasMensuales, setVentasMensuales] = useState<ChartData[]>([]);
  const [ventasAnuales, setVentasAnuales] = useState<ChartData[]>([]);

  useEffect(() => {
    let cancelled = false;

    const cargarDatos = async () => {
      setLoading(true);
      try {
        const [statsRes, diariasRes, semanalesRes, mensualesRes, anualesRes] =
          await Promise.all([
            api.obtenerEstadisticas(facturable, fechaBase),
            api.reporteVentasDiarias(facturable, fechaBase),
            api.reporteVentasSemanales(facturable, fechaBase),
            api.reporteVentasMensuales(facturable, fechaBase),
            api.reporteVentasAnuales(facturable, fechaBase),
          ]);

        if (cancelled) return;

        const data = statsRes.success ? statsRes.data : null;
        setEstadisticas(
          data
            ? {
                ventas_hoy: data.ventas_hoy || 0,
                ganancia_hoy: data.ganancia_hoy || 0,
                ventas_facturables: data.ventas_facturables || 0,
                costo_facturables: data.costo_facturables || 0,
                ganancia_facturables: data.ganancia_facturables || 0,
                ventas_no_facturables: data.ventas_no_facturables || 0,
                costo_no_facturables: data.costo_no_facturables || 0,
                ganancia_no_facturables: data.ganancia_no_facturables || 0,
                pago_efectivo: data.pago_efectivo || 0,
                pago_tarjeta: data.pago_tarjeta || 0,
                pago_transferencia: data.pago_transferencia || 0,
                pago_otros: data.pago_otros || 0,
                top_productos: Array.isArray(data.top_productos) ? data.top_productos : [],
                tickets_hoy: data.tickets_hoy || 0,
                tickets_mixtos: data.tickets_mixtos || 0,
                ticket_promedio: data.ticket_promedio || 0,
                stock_bajo: data.stock_bajo || 0,
                devoluciones_hoy: data.devoluciones_hoy || 0,
                clientes_atendidos: data.tickets_hoy || 0,
                productos_vendidos: data.productos_vendidos_hoy || 0,
              }
            : EMPTY_STATS,
        );

        setVentasDiarias(toChart(diariasRes.success ? diariasRes.data : null));
        setVentasSemanales(toChart(semanalesRes.success ? semanalesRes.data : null));
        setVentasMensuales(toChart(mensualesRes.success ? mensualesRes.data : null));
        setVentasAnuales(toChart(anualesRes.success ? anualesRes.data : null));
      } catch (error) {
        if (cancelled) return;
        console.error("Error cargando dashboard:", error);
        setEstadisticas(EMPTY_STATS);
        setVentasDiarias([]);
        setVentasSemanales([]);
        setVentasMensuales([]);
        setVentasAnuales([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
          if (!hasLoadedRef.current) {
            hasLoadedRef.current = true;
            setInitialLoaded(true);
          }
        }
      }
    };

    cargarDatos();
    return () => {
      cancelled = true;
    };
  }, [facturable, fechaBase]);

  return {
    loading,
    initialLoaded,
    estadisticas,
    ventasDiarias,
    ventasSemanales,
    ventasMensuales,
    ventasAnuales,
  };
}
