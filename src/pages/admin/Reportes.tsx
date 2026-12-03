import { useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { api } from "../../api/tauri";
import { getFechaHoy } from "../../utils/dateFormat";
import DatePicker from "../../components/ui/DatePicker";

type PeriodoRapido = "dia" | "semana" | "mes" | "anual";
type LoadingKey = "custom" | PeriodoRapido | null;

const MESES_CORTOS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

/** Formatea una fecha en zona horaria LOCAL (evita el bug UTC de toISOString después de las 18:00 en México). */
function formatLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatFechaLegible(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return `${String(d).padStart(2, "0")} ${MESES_CORTOS[m - 1] ?? ""} ${y}`;
}

function calcularDiasRango(inicio: string, fin: string): number | null {
  const [y1, m1, d1] = inicio.split("-").map(Number);
  const [y2, m2, d2] = fin.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return null;
  const a = new Date(y1, m1 - 1, d1).getTime();
  const b = new Date(y2, m2 - 1, d2).getTime();
  if (b < a) return -1;
  return Math.round((b - a) / 86_400_000) + 1;
}

function obtenerRangoFechas(periodo: PeriodoRapido): { inicio: string; fin: string } {
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

  switch (periodo) {
    case "dia":
      break;
    case "semana":
      inicio.setDate(inicio.getDate() - 6);
      break;
    case "mes":
      inicio.setMonth(inicio.getMonth() - 1);
      break;
    case "anual":
      inicio.setFullYear(inicio.getFullYear() - 1);
      break;
  }

  return {
    inicio: formatLocalYMD(inicio),
    fin: formatLocalYMD(hoy),
  };
}

export default function Reportes() {
  const [loadingKey, setLoadingKey] = useState<LoadingKey>(null);
  const [fechaInicio, setFechaInicio] = useState(getFechaHoy());
  const [fechaFin, setFechaFin] = useState(getFechaHoy());
  const [ultimoArchivo, setUltimoArchivo] = useState<string | null>(null);

  const diasSeleccionados = useMemo(
    () => calcularDiasRango(fechaInicio, fechaFin),
    [fechaInicio, fechaFin],
  );
  const rangoInvalido = diasSeleccionados === -1;

  const handleExportarExcel = async (
    inicio: string,
    fin: string,
    key: Exclude<LoadingKey, null>,
  ) => {
    if (inicio > fin) {
      await Swal.fire({
        icon: "warning",
        title: "Rango inválido",
        text: "La fecha de inicio no puede ser mayor que la fecha de fin.",
      });
      return;
    }

    setLoadingKey(key);
    try {
      const res = await api.exportarReporteFinanciero(inicio, fin);
      if (res.success) {
        if (res.data) setUltimoArchivo(res.data);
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
      setLoadingKey(null);
    }
  };

  const reportesRapidos = useMemo(
    () =>
      [
        {
          titulo: "Reporte Diario",
          descripcion: "Ventas del día actual",
          periodo: "dia" as const,
          icon: Clock,
        },
        {
          titulo: "Últimos 7 Días",
          descripcion: "Corte semanal móvil",
          periodo: "semana" as const,
          icon: CalendarDays,
        },
        {
          titulo: "Último Mes",
          descripcion: "Resumen mensual completo",
          periodo: "mes" as const,
          icon: Calendar,
        },
        {
          titulo: "Último Año",
          descripcion: "Histórico anual consolidado",
          periodo: "anual" as const,
          icon: TrendingUp,
        },
      ].map((r) => ({
        ...r,
        rango: obtenerRangoFechas(r.periodo),
      })),
    [],
  );

  const isBusy = loadingKey !== null;

  return (
    <div className="w-full lg:h-full flex flex-col pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-stretch">
        {/* Columna Izquierda: Reporte Personalizado + Ubicación */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
          <div className="bg-[#0E0E15] rounded-2xl border border-white/10 overflow-hidden flex-1 flex flex-col">
            <div className="h-1 w-full bg-violet-600/85 shrink-0" />

            {/* Header */}
            <div className="px-6 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
                  <CalendarRange className="w-5 h-5 text-violet-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    Reporte Financiero Personalizado
                  </h2>
                  <p className="text-slate-400 text-xs truncate">
                    Exporta ventas, desglose fiscal de IVA, costos y devoluciones en Excel
                  </p>
                </div>
              </div>

              {diasSeleccionados !== null && diasSeleccionados > 0 && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-violet-500/12 border border-violet-500/25 text-violet-200 text-xs font-mono font-semibold shrink-0 tabular-nums">
                  {diasSeleccionados} {diasSeleccionados === 1 ? "día" : "días"}
                </span>
              )}
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 flex-1 flex flex-col gap-5">
              {/* Selector de Fechas */}
              <div className="bg-[#0A0A10] rounded-xl p-4 sm:p-5 border border-white/[0.07] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                      Fecha Inicio
                    </label>
                    <DatePicker
                      value={fechaInicio}
                      onChange={(val) => setFechaInicio(val)}
                      className="w-full"
                    />
                  </div>
                  <div>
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

                {rangoInvalido && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      La fecha de inicio debe ser menor o igual a la fecha de fin.
                    </span>
                  </div>
                )}
              </div>

              {/* Resumen de las 4 hojas del Excel */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
                    <p className="text-xs font-bold text-white">1. Ventas Totales</p>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Todos los artículos, costo histórico, ganancia neta y margen %.
                  </p>
                </div>

                <div className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white shrink-0" />
                    <p className="text-xs font-bold text-white">2. Solo Facturables</p>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Base gravable, IVA desglosado, total c/IVA y utilidad fiscal.
                  </p>
                </div>

                <div className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                    <p className="text-xs font-bold text-white">3. Solo No Facturables</p>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Ventas sin factura, costo total, ganancia neta y margen %.
                  </p>
                </div>

                <div className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                    <p className="text-xs font-bold text-white">4. Devoluciones</p>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Retornos exactos (incl. decimales), monto devuelto y motivo.
                  </p>
                </div>
              </div>

              {/* Botón principal */}
              <button
                type="button"
                onClick={() => handleExportarExcel(fechaInicio, fechaFin, "custom")}
                disabled={isBusy || rangoInvalido}
                className="w-full mt-auto py-3.5 bg-violet-600 hover:bg-violet-700 text-white border border-violet-500/30 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {loadingKey === "custom" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generando Excel...</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Generar Reporte Excel</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Nota de ubicación / último archivo */}
          <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shrink-0">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0">
                {ultimoArchivo ? (
                  <CheckCircle2 className="w-4 h-4 text-violet-300" />
                ) : (
                  <FolderOpen className="w-4 h-4 text-slate-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-white font-bold text-sm mb-1">
                  {ultimoArchivo ? "Último reporte generado" : "Ubicación de Reportes"}
                </h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  {ultimoArchivo ? (
                    <code className="bg-[#0A0A10] border border-white/10 px-2 py-0.5 rounded-md text-violet-200 font-mono text-[11px] break-all">
                      {ultimoArchivo}
                    </code>
                  ) : (
                    <>
                      Los archivos Excel se guardan automáticamente en:{" "}
                      <code className="bg-[#0A0A10] border border-white/10 px-2 py-0.5 rounded-md text-slate-200 font-mono text-[11px] break-all">
                        ~/TorreFuerte/Reportes/
                      </code>
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Reportes Rápidos */}
        <div className="lg:col-span-5 xl:col-span-4 bg-[#0E0E15] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-violet-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                Reportes Rápidos
              </h2>
              <p className="text-[11px] text-slate-400">
                Exportación directa en un clic
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 flex-1">
            {reportesRapidos.map((reporte) => {
              const IconComponent = reporte.icon;
              const isThisLoading = loadingKey === reporte.periodo;
              const rangoTexto =
                reporte.rango.inicio === reporte.rango.fin
                  ? formatFechaLegible(reporte.rango.inicio)
                  : `${formatFechaLegible(reporte.rango.inicio)} – ${formatFechaLegible(
                      reporte.rango.fin,
                    )}`;

              return (
                <button
                  key={reporte.periodo}
                  type="button"
                  onClick={() =>
                    handleExportarExcel(
                      reporte.rango.inicio,
                      reporte.rango.fin,
                      reporte.periodo,
                    )
                  }
                  disabled={isBusy}
                  className="bg-[#0A0A10] hover:bg-[#14141E] p-4 rounded-xl group border border-white/[0.08] hover:border-violet-500/35 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3.5 text-left w-full"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-white/[0.04] group-hover:bg-violet-500/12 border border-white/10 group-hover:border-violet-500/30 flex items-center justify-center transition-colors">
                    <IconComponent className="w-5 h-5 text-slate-300 group-hover:text-violet-300 transition-colors" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-bold text-sm truncate">
                      {reporte.titulo}
                    </h3>
                    <p className="text-slate-400 text-xs truncate mt-0.5">
                      {reporte.descripcion}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate mt-1 tabular-nums">
                      {rangoTexto}
                    </p>
                  </div>

                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] group-hover:bg-violet-600 border border-white/[0.08] group-hover:border-violet-500 flex items-center justify-center transition-colors shrink-0">
                    {isThisLoading ? (
                      <Loader2 className="w-4 h-4 text-violet-300 group-hover:text-white animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                    )}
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
