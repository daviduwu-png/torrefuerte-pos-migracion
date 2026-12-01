import { useState, useEffect } from "react";
import { api } from "../../../../api/tauri";
import { Estadisticas, ChartData } from "../types";

const EMPTY_STATS: Estadisticas = {
  ventas_hoy: 0,
  tickets_hoy: 0,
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
  const [estadisticas, setEstadisticas] = useState<Estadisticas>(EMPTY_STATS);
  const [ventasDiarias, setVentasDiarias] = useState<ChartData[]>([]);
  const [ventasSemanales, setVentasSemanales] = useState<ChartData[]>([]);
  const [ventasMensuales, setVentasMensuales] = useState<ChartData[]>([]);
  const [ventasAnuales, setVentasAnuales] = useState<ChartData[]>([]);

  useEffect(() => {
    // Evita que respuestas lentas de una consulta anterior (otro tab/fecha)
    // sobrescriban los datos de la consulta más reciente.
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
                tickets_hoy: data.tickets_hoy || 0,
                devoluciones_hoy: data.devoluciones_hoy || 0,
                clientes_atendidos: data.tickets_hoy || 0,
                productos_vendidos: data.productos_vendidos_hoy || 0,
              }
            : EMPTY_STATS,
        );

        // Si una consulta falla se limpian los datos para no mostrar valores de otro filtro/fecha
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
        if (!cancelled) setLoading(false);
      }
    };

    cargarDatos();
    return () => {
      cancelled = true;
    };
  }, [facturable, fechaBase]);

  return {
    loading,
    estadisticas,
    ventasDiarias,
    ventasSemanales,
    ventasMensuales,
    ventasAnuales,
  };
}
