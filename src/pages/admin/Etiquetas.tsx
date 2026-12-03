import { useEffect, useState, useMemo, useDeferredValue } from "react";
import { api, Producto } from "../../api/tauri";
import { PanelEtiqueta } from "./etiquetas/PanelEtiqueta";
import { AlertTriangle, CheckCircle, Tag, Search, X, Loader2 } from "lucide-react";

type Filtro = "todos" | "sin_barras" | "con_barras";

const normalizeText = (str: string) =>
  str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export default function Etiquetas() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const deferredBusqueda = useDeferredValue(busqueda);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null);

  async function cargar() {
    setLoading(true);
    try {
      const res = await api.consultarProductos();
      if (res.success && res.data) setProductos(res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // Aplicar filtros con búsqueda diferida para evitar lag en 17,000+ productos
  const { productosFiltrados, sinBarras } = useMemo(() => {
    const searchNormalized = normalizeText(deferredBusqueda.trim());
    const tokens = searchNormalized.split(/\s+/).filter(Boolean);

    let sinBarrasCount = 0;

    const filtrados = productos.filter((p) => {
      if (!p.codigo_barras) sinBarrasCount++;

      const matchFiltro =
        filtro === "todos" ||
        (filtro === "sin_barras" && !p.codigo_barras) ||
        (filtro === "con_barras" && !!p.codigo_barras);

      if (!matchFiltro) return false;
      if (!searchNormalized) return true;

      const barrasNorm = normalizeText(p.codigo_barras ?? "");
      const internoNorm = normalizeText(p.codigo_interno ?? "");
      const nombreNorm = normalizeText(p.nombre);

      const matchCodigo =
        barrasNorm.includes(searchNormalized) ||
        internoNorm.includes(searchNormalized);

      const matchNombre = tokens.every((t) => nombreNorm.includes(t));

      return matchCodigo || matchNombre;
    });

    return {
      productosFiltrados: filtrados,
      sinBarras: sinBarrasCount,
    };
  }, [productos, deferredBusqueda, filtro]);

  //Limitado a 100 resultados
  const productosRender = productosFiltrados.slice(0, 100);

  function handleAsignado(updated: Producto) {
    setProductos((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p)),
    );
    setSeleccionado(updated);
  }

  return (
    <div className="flex-1 flex flex-col gap-3 lg:gap-4 min-h-0">
      {/* Integrated Toolbar */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl px-4 py-3 flex items-center gap-3 flex-wrap shrink-0">
        {/* Search Input */}
        <div className="relative group flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-violet-400 transition-colors" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, código de barras o interno…"
            className="glass-input h-9 w-full bg-[#0A0A10] border border-white/10 rounded-xl pl-9 pr-8 text-xs text-white placeholder-slate-500 focus:border-violet-500 outline-none transition-all"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="bg-[#0A0A10] p-1 rounded-xl border border-white/10 flex items-center gap-1">
          {(["todos", "sin_barras", "con_barras"] as Filtro[]).map((f) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filtro === f
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
              }`}
            >
              {f === "todos"
                ? "Todos"
                : f === "sin_barras"
                  ? "Sin código"
                  : "Con código"}
            </button>
          ))}
        </div>

        {/* Warning Badge */}
        {sinBarras > 0 && (
          <button
            type="button"
            onClick={() => setFiltro(filtro === "sin_barras" ? "todos" : "sin_barras")}
            className="flex items-center gap-2 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl px-3 py-1.5 ml-auto transition-colors"
            title="Filtrar productos sin código de barras"
          >
            <AlertTriangle size={14} className="text-amber-400 shrink-0" />
            <span className="text-amber-300 text-xs font-bold">
              {sinBarras.toLocaleString()} sin código
            </span>
          </button>
        )}
      </div>

      {/* Body: lista + panel */}
      <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 flex-1 min-h-0">
        {/* Lista de productos */}
        <div className="flex-1 bg-[#0E0E15] rounded-2xl border border-white/[0.08] flex flex-col min-h-0 min-w-0 overflow-hidden">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400 py-12">
              <Loader2 className="w-9 h-9 text-violet-500 animate-spin" />
              <p className="text-sm font-medium">Cargando productos…</p>
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
              <Search className="w-10 h-10 text-slate-700" />
              <p className="text-sm">Sin resultados para los filtros actuales</p>
              {(busqueda || filtro !== "todos") && (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda("");
                    setFiltro("todos");
                  }}
                  className="mt-1 text-xs text-violet-400 hover:text-violet-300 font-semibold underline"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-auto flex-1 custom-scrollbar">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[#0A0A10] border-b border-white/[0.08] z-10">
                  <tr>
                    <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Producto
                    </th>
                    <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider text-slate-400 font-bold hidden md:table-cell">
                      Código barras
                    </th>
                    <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider text-slate-400 font-bold hidden xl:table-cell">
                      Interno
                    </th>
                    <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {productosRender.map((p) => {
                    const isSelected = seleccionado?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSeleccionado(p)}
                        className={`cursor-pointer transition-colors border-l-2 ${
                          isSelected
                            ? "bg-violet-500/15 border-l-violet-500"
                            : "border-l-transparent hover:bg-white/[0.04]"
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <p
                            className={`font-medium truncate max-w-[200px] lg:max-w-[260px] xl:max-w-sm ${
                              isSelected ? "text-white" : "text-slate-200"
                            }`}
                          >
                            {p.nombre}
                          </p>
                          <p className="text-slate-600 text-[11px] font-mono">
                            ID #{p.id}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 hidden md:table-cell whitespace-nowrap">
                          {p.codigo_barras ? (
                            <span className="font-mono text-slate-200 text-xs font-medium">
                              {p.codigo_barras}
                            </span>
                          ) : (
                            <span className="text-slate-600 text-xs italic">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 hidden xl:table-cell whitespace-nowrap">
                          <span className="font-mono text-amber-400/90 text-xs font-medium">
                            {p.codigo_interno || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center whitespace-nowrap">
                          {p.codigo_barras ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-400 text-[11px] font-bold border border-emerald-500/30">
                              <CheckCircle size={12} /> OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-400 text-[11px] font-bold border border-amber-500/30">
                              <AlertTriangle size={12} /> Sin código
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {/* Pie de tabla */}
          <div className="border-t border-white/[0.08] bg-[#0A0A10] px-4 py-2.5 flex items-center justify-between flex-wrap gap-2 shrink-0">
            <span className="text-slate-500 text-xs">
              Mostrando <span className="text-white font-bold">{productosRender.length}</span> de{" "}
              <span className="text-white font-bold">{productosFiltrados.length.toLocaleString()}</span>{" "}
              productos
            </span>
            {productosFiltrados.length > productosRender.length && (
              <span className="text-amber-400/80 text-xs">
                Usa el buscador para acotar más resultados
              </span>
            )}
          </div>
        </div>

        {/* Panel derecho: detalle / asignación */}
        <div className="w-full lg:w-80 shrink-0 bg-[#0E0E15] rounded-2xl border border-white/[0.08] p-4 flex flex-col overflow-y-auto custom-scrollbar">
          {seleccionado ? (
            <PanelEtiqueta
              key={seleccionado.id}
              producto={seleccionado}
              onAsignado={handleAsignado}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 text-slate-400 p-6 min-h-[220px]">
              <div className="w-14 h-14 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center">
                <Tag size={26} className="text-violet-400" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-200">
                  Vista previa POS-58
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Selecciona un producto de la tabla para generar, asignar o imprimir su etiqueta de código de barras.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
