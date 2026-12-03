import { useMemo, useState } from "react";
import {
  Search,
  Filter,
  Loader2,
  Package,
  CheckCircle,
  XCircle,
  Clock,
  X,
} from "lucide-react";
import { useApartados } from "./apartados/hooks/useApartados";
import { ApartadoDetalleModal } from "./apartados/components/ApartadoDetalleModal";
import { Select } from "../../../components/ui/Select";
import { Apartado } from "../../../api/tauri";
import { formatFechaHoraCorta } from "../../../utils/dateFormat";

interface ApartadosTabMainProps {
  isActive?: boolean;
}

export default function ApartadosTabMain({ isActive = true }: ApartadosTabMainProps) {
  const {
    apartados,
    loading,
    busqueda,
    setBusqueda,
    estadoFiltro,
    setFiltroEstado,
    recargar,
  } = useApartados(isActive);

  const [apartadoSeleccionado, setApartadoSeleccionado] = useState<
    number | null
  >(null);

  const opcionesFiltro = [
    { value: "", label: "Todos los estados" },
    { value: "activo", label: "Activos" },
    { value: "liquidado", label: "Liquidados" },
    { value: "cancelado", label: "Cancelados" },
  ];

  const estadoAccent =
    estadoFiltro === "liquidado"
      ? "emerald"
      : estadoFiltro === "activo"
        ? "amber"
        : estadoFiltro === "cancelado"
          ? "rose"
          : "violet";

  const filtrados = useMemo(
    () =>
      apartados.filter((a) => {
        const termFolio = busqueda.toLowerCase().replace(/[^a-z0-9]/g, "");
        const folioStr = `apt${a.id}`;
        return (
          a.id.toString().includes(busqueda.trim()) ||
          (termFolio && folioStr.includes(termFolio)) ||
          a.cliente_nombre.toLowerCase().includes(busqueda.toLowerCase().trim())
        );
      }),
    [apartados, busqueda],
  );

  const totalPendiente = useMemo(
    () =>
      filtrados.reduce(
        (acc, a) => acc + (a.estado === "activo" ? a.monto_pendiente : 0),
        0,
      ),
    [filtrados],
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 lg:h-full min-h-0 flex-1 animate-in fade-in duration-300">
      {/* Sidebar (Izquierda) */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 xl:w-80 flex flex-col relative z-20">
        <div className="p-4 sm:p-5 flex flex-col gap-5 lg:h-full overflow-y-auto custom-scrollbar min-h-0">

          {/* Filtros */}
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-violet-400" />
                Estado del Apartado
              </h3>

              <Select
                value={estadoFiltro}
                onChange={setFiltroEstado}
                options={opcionesFiltro}
                searchable={false}
                accent={estadoAccent}
                className="w-full"
              />
            </div>

            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-violet-400" />
                Búsqueda
              </h3>
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Por cliente o folio..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 glass-input rounded-xl text-xs sm:text-sm"
                />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:mt-auto pt-4 border-t border-white/[0.08] flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0A0A10] border border-white/[0.08] rounded-xl">
              <span className="text-xs font-semibold text-slate-400">
                Total de Registros
              </span>
              <span className="text-sm font-bold text-white font-mono tabular-nums">
                {filtrados.length}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0A0A10] border border-white/[0.08] rounded-xl">
              <span className="text-xs font-semibold text-slate-400">
                Saldo Pendiente
              </span>
              <span className="text-sm font-bold text-violet-300 font-mono tabular-nums">
                ${totalPendiente.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Lista (Derecha) */}
      <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex-1 flex flex-col min-h-[360px] lg:min-h-0 relative z-10">
        <div className="flex-1 overflow-auto custom-scrollbar relative">
          {loading ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-slate-400 py-16">
              <Loader2 className="w-7 h-7 animate-spin mb-3 text-violet-400" />
              <p className="text-sm font-medium">Cargando apartados...</p>
            </div>
          ) : filtrados.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-slate-500 py-16">
              <Package className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">No se encontraron apartados</p>
            </div>
          ) : (
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs text-slate-400 uppercase bg-[#0A0A10] border-b border-white/[0.08] sticky top-0 z-10">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Folio</th>
                  <th className="px-5 py-3.5 font-semibold">Cliente</th>
                  <th className="px-5 py-3.5 font-semibold">Fecha</th>
                  <th className="px-5 py-3.5 font-semibold">Total</th>
                  <th className="px-5 py-3.5 font-semibold">Pendiente</th>
                  <th className="px-5 py-3.5 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtrados.map((a: Apartado) => (
                  <tr
                    key={a.id}
                    onClick={() => setApartadoSeleccionado(a.id)}
                    className="hover:bg-white/[0.04] transition-colors cursor-pointer group"
                  >
                    <td className="px-5 py-3.5 font-mono text-slate-300 font-semibold">
                      APT-{a.id}
                    </td>
                    <td className="px-5 py-3.5 text-slate-100 font-medium">
                      {a.cliente_nombre}
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs tabular-nums">
                      {formatFechaHoraCorta(a.fecha)}
                    </td>
                    <td className="px-5 py-3.5 text-white font-bold font-mono tabular-nums">
                      ${a.total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5 text-rose-400 font-bold font-mono tabular-nums">
                      ${a.monto_pendiente.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5">
                      {a.estado === "activo" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/12 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1.5">
                          <Clock className="w-3 h-3" /> ACTIVO
                        </span>
                      )}
                      {a.estado === "cancelado" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/12 text-rose-400 border border-rose-500/30 inline-flex items-center gap-1.5">
                          <XCircle className="w-3 h-3" /> CANCELADO
                        </span>
                      )}
                      {a.estado === "liquidado" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1.5">
                          <CheckCircle className="w-3 h-3" /> LIQUIDADO
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {apartadoSeleccionado && (
        <ApartadoDetalleModal
          apartadoId={apartadoSeleccionado}
          onClose={() => setApartadoSeleccionado(null)}
          onApartadoActualizado={recargar}
        />
      )}
    </div>
  );
}
