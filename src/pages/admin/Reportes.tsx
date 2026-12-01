import { useState } from "react";
import {
  FileDown,
  Calendar,
  Loader2,
  Clock,
  CalendarDays,
  CalendarRange,
  TrendingUp,
} from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { api } from "../../api/tauri";
import { getFechaHoy } from "../../utils/dateFormat";
import DatePicker from "../../components/ui/DatePicker";

export default function Reportes() {
  const [loading, setLoading] = useState(false);
  const [fechaInicio, setFechaInicio] = useState(getFechaHoy());
  const [fechaFin, setFechaFin] = useState(getFechaHoy());

  const handleExportarExcel = async (inicio: string, fin: string) => {
    setLoading(true);
    try {
      const res = await api.exportarReporteFinanciero(inicio, fin);
      if (res.success) {
        await Swal.fire({
          icon: "success",
          title: "Exportación exitosa",
          text: res.message,
        });
      } else {
        await Swal.fire({
          icon: "error",
          title: "Error al exportar",
          text: res.message,
        });
      }
    } catch (error) {
      console.error(error);
      await Swal.fire({
        icon: "error",
        title: "Error de conexión",
        text: "No se pudo comunicar con el sistema.",
      });
    } finally {
      setLoading(false);
    }
  };

  // Función para obtener fechas de inicio y fin según el período
  const obtenerRangoFechas = (periodo: "dia" | "semana" | "mes" | "anual") => {
    const hoy = new Date();
    let inicio = new Date();

    switch (periodo) {
      case "dia":
        inicio = hoy;
        break;
      case "semana":
        inicio = new Date(hoy);
        inicio.setDate(hoy.getDate() - 7);
        break;
      case "mes":
        inicio = new Date(hoy);
        inicio.setMonth(hoy.getMonth() - 1);
        break;
      case "anual":
        inicio = new Date(hoy);
        inicio.setFullYear(hoy.getFullYear() - 1);
        break;
    }

    return {
      inicio: inicio.toISOString().split("T")[0],
      fin: getFechaHoy(),
    };
  };

  const reportesRapidos = [
    {
      titulo: "Reporte Diario",
      descripcion: "Ventas del día actual",
      periodo: "dia" as const,
      icon: Clock,
      iconBg: "bg-violet-500/15 border-violet-500/30",
      iconColor: "text-violet-400",
    },
    {
      titulo: "Reporte Semanal",
      descripcion: "Últimos 7 días",
      periodo: "semana" as const,
      icon: CalendarDays,
      iconBg: "bg-sky-500/12 border-sky-500/30",
      iconColor: "text-sky-400",
    },
    {
      titulo: "Reporte Mensual",
      descripcion: "Último mes",
      periodo: "mes" as const,
      icon: Calendar,
      iconBg: "bg-emerald-500/12 border-emerald-500/30",
      iconColor: "text-emerald-400",
    },
    {
      titulo: "Reporte Anual",
      descripcion: "Último año",
      periodo: "anual" as const,
      icon: TrendingUp,
      iconBg: "bg-amber-500/12 border-amber-500/30",
      iconColor: "text-amber-400",
    },
  ];

  return (
    <div className="w-full lg:h-full flex flex-col pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-stretch">
        {/* Columna Izquierda: Reporte Personalizado y Nota */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
          {/* Reporte Personalizado por Rango de Fechas */}
          <div className="bg-[#0E0E15] rounded-2xl border border-white/[0.08] overflow-hidden flex-1 flex flex-col">
            <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                <CalendarRange className="w-5 h-5 text-violet-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  Reporte Personalizado
                </h2>
                <p className="text-slate-400 text-xs truncate">
                  Genera un reporte financiero completo por rango de fechas
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col">
              <div className="bg-[#0A0A10] rounded-xl p-5 border border-white/[0.07] flex-1 flex flex-col">
                <p className="text-sm text-slate-300 font-medium mb-3 shrink-0">
                  Este reporte genera un archivo Excel con 3 hojas detalladas:
                </p>
                <ul className="space-y-2 text-slate-400 text-xs sm:text-sm mb-6 shrink-0">
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span><strong className="text-slate-200 font-semibold">Ventas Totales</strong> — Desglose de productos y ganancia</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                    <span><strong className="text-slate-200 font-semibold">Solo Facturables</strong> — Para contabilidad fiscal</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                    <span><strong className="text-slate-200 font-semibold">Devoluciones</strong> — Registro detallado de retornos</span>
                  </li>
                </ul>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 relative">
                  <div className="flex-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                      Fecha Inicio
                    </label>
                    <DatePicker
                      value={fechaInicio}
                      onChange={(val) => setFechaInicio(val)}
                      className="w-full"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                      Fecha Fin
                    </label>
                    <DatePicker
                      value={fechaFin}
                      onChange={(val) => setFechaFin(val)}
                      className="w-full"
                    />
                  </div>
                </div>

                <button
                  onClick={() => handleExportarExcel(fechaInicio, fechaFin)}
                  disabled={loading}
                  className="w-full mt-auto py-3.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Generando Excel...
                    </>
                  ) : (
                    <>
                      <FileDown className="w-5 h-5" />
                      Generar Reporte Personalizado
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Nota informativa */}
          <div className="bg-[#0E0E15] border border-violet-500/25 rounded-2xl p-4 sm:p-5 shrink-0">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                <FileDown className="w-4 h-4 text-violet-300" />
              </div>
              <div className="min-w-0">
                <h3 className="text-white font-bold text-sm mb-1">
                  Ubicación de Reportes
                </h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  Los archivos Excel se guardan automáticamente en:{" "}
                  <code className="bg-[#0A0A10] border border-white/10 px-2 py-0.5 rounded-md text-violet-200 font-mono text-[11px] break-all">
                    Documents/Reportes_TorreFuerte/
                  </code>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Reportes Rápidos */}
        <div className="lg:col-span-5 xl:col-span-4 bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                Reportes Rápidos
              </h2>
              <p className="text-[11px] text-slate-400">Exportación directa en un clic</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 flex-1">
            {reportesRapidos.map((reporte, idx) => {
              const IconComponent = reporte.icon;
              return (
                <button
                  key={idx}
                  onClick={() => {
                    const { inicio, fin } = obtenerRangoFechas(reporte.periodo);
                    handleExportarExcel(inicio, fin);
                  }}
                  disabled={loading}
                  className="bg-[#0A0A10] hover:bg-[#14141E] p-4 rounded-xl group border border-white/[0.08] hover:border-violet-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-4 text-left w-full"
                >
                  <div
                    className={`w-11 h-11 shrink-0 rounded-xl border flex items-center justify-center ${reporte.iconBg}`}
                  >
                    <IconComponent className={`w-5 h-5 ${reporte.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-bold text-sm truncate">
                      {reporte.titulo}
                    </h3>
                    <p className="text-slate-400 text-xs truncate mt-0.5">
                      {reporte.descripcion}
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-white/[0.03] group-hover:bg-violet-500/15 border border-white/[0.06] group-hover:border-violet-500/30 flex items-center justify-center transition-colors shrink-0">
                    <FileDown className="w-4 h-4 text-slate-400 group-hover:text-violet-300 transition-colors" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
