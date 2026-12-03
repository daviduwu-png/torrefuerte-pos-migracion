import { useState, useEffect, useMemo } from "react";
import { api, Devolucion } from "../../api/tauri";
import { Search, Loader2, RotateCcw, Clock, Calendar, Filter, ChevronDown } from "lucide-react";
import { StyledSwal as Swal } from "../../utils/swal";
import { formatFechaHoraCorta, formatLocalYMD, getFechaHoy } from "../../utils/dateFormat";
import DatePicker from "../../components/ui/DatePicker";

const FILTER_LABELS: Record<"hoy" | "semana" | "mes" | "anio" | "custom", string> = {
  hoy: "Hoy",
  semana: "Semana",
  mes: "Mes",
  anio: "Este Año",
  custom: "Rango",
};

export default function Devoluciones() {
  const [loading, setLoading] = useState(false);
  const [devoluciones, setDevoluciones] = useState<Devolucion[]>([]);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [titulo, setTitulo] = useState("Devoluciones de Hoy");
  const [activeFilter, setActiveFilter] = useState<"hoy" | "semana" | "mes" | "anio" | "custom">("hoy");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Initial load - maybe load today's returns?
  useEffect(() => {
    handleQuickFilter("hoy");
  }, []);

  const fetchDevoluciones = async (start?: string, end?: string) => {
    setLoading(true);
    try {
      const response = await api.listarDevoluciones(start, end);
      if (response.success && response.data) {
        setDevoluciones(response.data);
      } else {
        setDevoluciones([]); // Clear or handle error
      }
    } catch (error) {
      console.error("Error fetching devoluciones:", error);
    } finally {
      setLoading(false);
    }
  };

  const totalUnidades = useMemo(
    () => devoluciones.reduce((acc, d) => acc + d.cantidad, 0),
    [devoluciones],
  );

  const handleSearch = () => {
    if (!fechaInicio || !fechaFin) {
      Swal.fire({
        icon: "warning",
        title: "Fechas requeridas",
        text: "Por favor seleccione ambas fechas para buscar.",
      });
      return;
    }
    if (fechaInicio > fechaFin) {
      Swal.fire({
        icon: "warning",
        title: "Rango inválido",
        text: "La fecha inicial no puede ser mayor que la fecha final.",
      });
      return;
    }
    setTitulo(`Devoluciones del ${fechaInicio} al ${fechaFin}`);
    setActiveFilter("custom");
    setFiltersOpen(false);
    fetchDevoluciones(fechaInicio, fechaFin);
  };

  const handleQuickFilter = (period: "hoy" | "semana" | "mes" | "anio") => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();

    let start = "";
    let end = "";

    if (period === "hoy") {
      start = getFechaHoy();
      end = start;
      setTitulo("Devoluciones de Hoy");
    } else if (period === "semana") {
      const first = new Date(y, m, d - now.getDay());
      start = formatLocalYMD(first);
      end = getFechaHoy();
      setTitulo("Devoluciones de la Semana");
    } else if (period === "mes") {
      start = formatLocalYMD(new Date(y, m, 1));
      end = formatLocalYMD(new Date(y, m + 1, 0));
      setTitulo("Devoluciones del Mes");
    } else if (period === "anio") {
      start = formatLocalYMD(new Date(y, 0, 1));
      end = formatLocalYMD(new Date(y, 11, 31));
      setTitulo("Devoluciones del Año");
    }

    setFechaInicio(start);
    setFechaFin(end);
    setActiveFilter(period);
    setFiltersOpen(false);
    fetchDevoluciones(start, end);
  };

  return (
    <div className="flex flex-col lg:flex-row lg:h-full gap-5 pb-4 lg:pb-0 animate-in fade-in duration-300">
      {/* Panel de Filtros (Izquierda) */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 flex flex-col relative z-20 overflow-hidden">
        {/* Subheader / Mobile Collapsible Bar */}
        <div className="bg-[#0A0A10] px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
              <Filter className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <span className="text-xs font-bold text-white uppercase tracking-wider truncate">
              Filtros
            </span>
            <span className="lg:hidden inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-500/15 border border-violet-500/30 text-violet-300">
              {FILTER_LABELS[activeFilter]}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className="lg:hidden px-2.5 py-1.5 bg-[#14141E] hover:bg-white/[0.08] border border-white/10 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <span>{filtersOpen ? "Ocultar" : "Mostrar"}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                filtersOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        <div
          className={`${
            filtersOpen ? "flex" : "hidden"
          } lg:flex p-4 sm:p-5 flex-col gap-5 flex-1 overflow-y-auto custom-scrollbar`}
        >
          {/* Quick Filters */}
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-violet-400" />
              Filtros Rápidos
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(["hoy", "semana", "mes", "anio"] as const).map((period) => (
                <button
                  key={period}
                  onClick={() => handleQuickFilter(period)}
                  className={`px-2.5 py-2 text-xs font-bold rounded-xl transition-all border text-center ${
                    activeFilter === period
                      ? "bg-violet-600 border-violet-400/30 text-white shadow-sm"
                      : "bg-[#0A0A10] border-white/[0.08] text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  {FILTER_LABELS[period]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.06]"></div>

          {/* Custom Date Range */}
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-violet-400" />
              Rango Personalizado
            </h3>
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-0.5 tracking-wider">
                  Desde
                </label>
                <DatePicker
                  value={fechaInicio}
                  onChange={setFechaInicio}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-0.5 tracking-wider">
                  Hasta
                </label>
                <DatePicker
                  value={fechaFin}
                  onChange={setFechaFin}
                  className="w-full"
                />
              </div>
              <button
                onClick={handleSearch}
                disabled={loading}
                className="w-full mt-1.5 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition-colors disabled:opacity-50"
              >
                {loading && activeFilter === "custom" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Buscar Registros
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex-1 flex flex-col min-h-[420px] lg:min-h-0 relative z-10">
        <div className="bg-[#0A0A10] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-rose-500/12 rounded-xl border border-rose-500/30 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4 text-rose-400" />
            </div>
            <h3 className="font-bold text-base sm:text-lg text-white truncate">
              {titulo}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs font-semibold text-slate-400 tabular-nums shrink-0">
            {devoluciones.length} {devoluciones.length === 1 ? "registro" : "registros"}
            {totalUnidades > 0 && (
              <span className="text-rose-300 ml-1.5">
                · {totalUnidades % 1 === 0 ? totalUnidades : totalUnidades.toFixed(2)} uds.
              </span>
            )}
          </span>
        </div>

        <div className="flex-1 overflow-auto relative custom-scrollbar">
          {loading && (
            <div className="absolute inset-0 bg-[#0E0E15]/80 z-20 flex flex-col items-center justify-center gap-2.5 text-slate-300 text-xs">
              <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
              <span>Consultando devoluciones...</span>
            </div>
          )}
          <table className="w-full min-w-[640px] border-collapse">
            <thead className="bg-[#0A0A10] sticky top-0 z-10 border-b border-white/[0.08]">
              <tr>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Fecha
                </th>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Ticket (ID)
                </th>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Código
                </th>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Producto
                </th>
                <th className="text-center text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Cant.
                </th>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Motivo
                </th>
                <th className="text-left text-[11px] font-bold text-slate-400 uppercase px-4 py-3.5 tracking-wider">
                  Usuario
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {devoluciones.length > 0 ? (
                devoluciones.map((dev) => (
                  <tr
                    key={dev.id}
                    className="hover:bg-white/[0.04] transition-colors group"
                  >
                    <td className="px-4 py-3.5 text-sm text-slate-300 tabular-nums whitespace-nowrap">
                      {formatFechaHoraCorta(dev.fecha)}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-mono tabular-nums text-amber-300/90 font-semibold group-hover:text-amber-300">
                      #{dev.ticket_id}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-400 font-mono group-hover:text-slate-300">
                      {dev.codigo_interno || "--"}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-white font-medium">
                      {dev.producto}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-300 tabular-nums">
                        {dev.cantidad}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-xs text-slate-300">
                        {dev.motivo || "Sin motivo"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-400 group-hover:text-slate-300">
                      {dev.usuario || "Sistema"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-16 text-center text-slate-500"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-[#0A0A10] border border-white/[0.08] flex items-center justify-center">
                        <RotateCcw className="w-6 h-6 text-slate-600" />
                      </div>
                      <p className="font-bold text-base text-slate-300">No hay devoluciones registradas</p>
                      <p className="text-xs text-slate-500">
                        Prueba ajustando los filtros de fecha
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
