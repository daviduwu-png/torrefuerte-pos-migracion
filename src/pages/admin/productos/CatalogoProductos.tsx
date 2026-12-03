import { useMemo, useState, useCallback, useEffect, memo } from "react";
import {
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Package,
  CheckCircle2,
  XCircle,
  LayoutGrid,
  SlidersHorizontal,
  RefreshCw,
  X,
  Save,
  Undo2,
  Truck,
} from "lucide-react";
import { useCatalogo, TabFacturable } from "./hooks/useCatalogo";
import type { Producto } from "../../../api/tauri";
import { api } from "../../../api/tauri";
import { notify } from "../../../utils/sileo";
import { Select } from "../../../components/ui/Select";
import { globalPendingState } from "../../../utils/pendingState";

interface CatalogoProductosProps {
  onPendingChangesChange?: (count: number) => void;
  onDataMutated?: () => void;
  refreshTrigger?: number;
}

function TabBtn({
  active,
  onClick,
  icon,
  label,
  count,
  colorActive,
  badgeActive,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  colorActive: string;
  badgeActive: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between gap-2 w-full px-3 py-2 rounded-xl text-xs font-bold transition-colors border ${
        active
          ? colorActive
          : "bg-[#0A0A10] border-white/[0.08] text-slate-400 hover:bg-white/[0.05] hover:text-white"
      }`}
    >
      <div className="flex items-center gap-2">
        {icon}
        {label}
      </div>
      <span
        className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
          active ? badgeActive : "bg-white/[0.06] text-slate-400"
        }`}
      >
        {count.toLocaleString()}
      </span>
    </button>
  );
}

function SidebarSelect({
  label,
  icon,
  value,
  onChange,
  options,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="min-h-0">
      <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2 tracking-widest flex items-center gap-1.5">
        {icon}
        {label}
      </h3>
      <Select
        accent="violet"
        searchable
        value={value}
        onChange={onChange}
        options={options}
      />
    </div>
  );
}

const ProductoRow = memo(function ProductoRow({
  producto: p,
  pendingFacturable,
  onToggleFacturable,
}: {
  producto: Producto;
  pendingFacturable: boolean | undefined;
  onToggleFacturable: (id: number, current: boolean) => void;
}) {
  const currentFacturable =
    pendingFacturable !== undefined ? pendingFacturable : p.facturable;
  const isDirty = pendingFacturable !== undefined;

  return (
    <tr
      className={`hover:bg-white/[0.04] transition-colors group ${
        isDirty
          ? "bg-violet-500/[0.07] shadow-[inset_3px_0_0_0_#7c3aed]"
          : ""
      }`}
    >
      <td className="py-2.5 pl-4 pr-3 whitespace-nowrap">
        <div className="flex flex-col gap-0.5">
          <span className="text-slate-200 font-mono text-xs font-semibold">
            {p.codigo_interno || p.codigo_barras || "—"}
          </span>
          <span className="text-slate-500 text-[10px] font-mono">ID:{p.id}</span>
        </div>
      </td>
      <td className="py-2.5 px-3 text-white text-sm font-medium max-w-[260px]">
        <div className="line-clamp-2 leading-tight">{p.nombre}</div>
        {p.descripcion && p.descripcion !== p.nombre && (
          <p className="text-slate-500 text-[11px] mt-0.5 truncate">
            {p.descripcion}
          </p>
        )}
      </td>
      <td className="hidden md:table-cell py-2.5 px-3 whitespace-nowrap">
        {p.marca ? (
          <span className="px-2 py-0.5 rounded-md bg-[#14141E] border border-white/[0.08] text-slate-300 text-xs font-medium">
            {p.marca}
          </span>
        ) : (
          <span className="text-slate-600 text-xs">—</span>
        )}
      </td>
      <td className="py-2.5 px-3 text-center whitespace-nowrap">
        <button
          type="button"
          onClick={() => onToggleFacturable(p.id, currentFacturable)}
          title={
            isDirty
              ? `Cambio pendiente · Clic para marcar como ${
                  currentFacturable ? "No Facturable" : "Facturable"
                }`
              : `Clic para marcar como ${
                  currentFacturable ? "No Facturable" : "Facturable"
                }`
          }
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border ${
            currentFacturable
              ? "bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20 border-emerald-500/30"
              : "bg-rose-500/12 text-rose-300 hover:bg-rose-500/20 border-rose-500/30"
          }`}
        >
          {currentFacturable ? (
            <>
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              Sí
            </>
          ) : (
            <>
              <XCircle className="w-3 h-3 shrink-0" />
              No
            </>
          )}
          {isDirty && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0"
              aria-label="Cambio pendiente"
            />
          )}
        </button>
      </td>
      <td
        className={`py-2.5 pl-3 pr-4 text-right text-sm font-bold whitespace-nowrap tabular-nums ${
          p.stock <= 0
            ? "text-rose-400"
            : p.stock <= 5
              ? "text-amber-400"
              : "text-slate-200"
        }`}
      >
        {p.stock % 1 === 0 ? p.stock.toFixed(0) : p.stock.toFixed(2)}
        <span className="text-slate-500 font-normal text-[10px] ml-1">
          {p.tipo_medida}
        </span>
      </td>
    </tr>
  );
});

export default function CatalogoProductos({
  onPendingChangesChange,
  onDataMutated,
  refreshTrigger = 0,
}: CatalogoProductosProps) {
  const {
    productos,
    loading,
    total,
    totalPages,
    page,
    conteo,
    categorias,
    marcas,
    proveedores,
    filtros,
    setTab,
    setCategoriaId,
    setMarca,
    setProveedor,
    setBusqueda,
    setPage,
    limpiarFiltros,
    recargar,
  } = useCatalogo();

  const [pendingChanges, setPendingChanges] = useState<Map<number, boolean>>(
    new Map(),
  );
  const [applying, setApplying] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Recargar automáticamente cuando Gestión modifica productos
  useEffect(() => {
    if (refreshTrigger > 0) {
      recargar();
    }
  }, [refreshTrigger, recargar]);

  const syncPendingCount = useCallback(
    (count: number) => {
      onPendingChangesChange?.(count);
      globalPendingState.count = count;
    },
    [onPendingChangesChange],
  );

  const toggleFacturable = useCallback(
    (id: number, current: boolean) => {
      setPendingChanges((prev) => {
        const next = new Map(prev);
        const original = productos.find((p) => p.id === id)?.facturable;
        const newVal = !current;
        if (newVal === original) {
          next.delete(id);
        } else {
          next.set(id, newVal);
        }
        syncPendingCount(next.size);
        return next;
      });
    },
    [productos, syncPendingCount],
  );

  const descartarCambios = useCallback(() => {
    setPendingChanges(new Map());
    syncPendingCount(0);
  }, [syncPendingCount]);

  useEffect(() => {
    globalPendingState.discard = descartarCambios;
    return () => {
      if (globalPendingState.discard === descartarCambios) {
        globalPendingState.discard = () => {};
      }
      globalPendingState.count = 0;
    };
  }, [descartarCambios]);

  const aplicarCambios = useCallback(async () => {
    if (pendingChanges.size === 0) return;
    setApplying(true);
    try {
      const cambios = Array.from(pendingChanges.entries()).map(
        ([id, facturable]) => ({ id, facturable }),
      );
      const res = await api.actualizarFacturableProducto(cambios);
      if (res.success) {
        notify.success({
          title: "Cambios aplicados",
          description: `${res.data ?? cambios.length} producto(s) actualizados.`,
          duration: 3000,
        });
        setPendingChanges(new Map());
        syncPendingCount(0);
        recargar();
        onDataMutated?.();
      } else {
        notify.error({
          title: "Error",
          description: res.message || "No se pudieron aplicar los cambios",
          duration: 5000,
        });
      }
    } catch {
      notify.error({
        title: "Error",
        description: "Error de conexión al aplicar cambios",
        duration: 5000,
      });
    } finally {
      setApplying(false);
    }
  }, [pendingChanges, recargar, syncPendingCount, onDataMutated]);

  const tabsConfig = useMemo(
    () => [
      {
        key: "todos" as TabFacturable,
        label: "Todos",
        icon: <LayoutGrid className="w-3.5 h-3.5" />,
        count: conteo?.total ?? 0,
        colorActive: "bg-violet-500/15 text-violet-200 border-violet-500/35",
        badgeActive: "bg-violet-500/25 text-violet-100",
      },
      {
        key: "facturables" as TabFacturable,
        label: "Facturables",
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        count: conteo?.facturables ?? 0,
        colorActive: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
        badgeActive: "bg-emerald-500/20 text-emerald-200",
      },
      {
        key: "no_facturables" as TabFacturable,
        label: "No Facturables",
        icon: <XCircle className="w-3.5 h-3.5" />,
        count: conteo?.no_facturables ?? 0,
        colorActive: "bg-rose-500/15 text-rose-300 border-rose-500/35",
        badgeActive: "bg-rose-500/20 text-rose-200",
      },
    ],
    [conteo],
  );

  const categoriaOptions = useMemo(
    () => [
      { value: "", label: "Todas las categorías" },
      ...categorias.map((c) => ({ value: String(c.id), label: c.nombre })),
    ],
    [categorias],
  );
  const marcaOptions = useMemo(
    () => [
      { value: "", label: "Todas las marcas" },
      ...marcas.map((m) => ({ value: m, label: m })),
    ],
    [marcas],
  );
  const proveedorOptions = useMemo(
    () => [
      { value: "", label: "Todos los proveedores" },
      ...proveedores.map((p) => ({ value: p, label: p })),
    ],
    [proveedores],
  );

  const activeFilterCount =
    (filtros.tab !== "todos" ? 1 : 0) +
    (filtros.categoriaId !== null ? 1 : 0) +
    (filtros.marca !== "" ? 1 : 0) +
    (filtros.proveedor !== "" ? 1 : 0);

  const hayFiltros = activeFilterCount > 0 || filtros.busqueda !== "";

  const pageButtons = useMemo(() => {
    const t = Math.max(1, totalPages);
    const start = Math.max(1, Math.min(page - 2, t - 4));
    const end = Math.min(t, start + 4);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 flex-1 min-h-0">
        {/* Sidebar */}
        <div className="w-full lg:w-64 bg-[#0E0E15] rounded-2xl border border-white/[0.08] shrink-0 flex flex-col min-h-0 overflow-hidden">
          <div
            className={`px-4 py-3 bg-[#0A0A10] flex items-center justify-between gap-2 ${
              mobileFiltersOpen
                ? "border-b border-white/[0.08]"
                : "lg:border-b lg:border-white/[0.08]"
            }`}
          >
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="flex items-center gap-2 text-left flex-1 lg:pointer-events-none"
            >
              <SlidersHorizontal className="w-4 h-4 text-violet-400 shrink-0" />
              <span className="font-bold text-slate-200 text-xs uppercase tracking-wider">
                Filtros
              </span>
              {activeFilterCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px] font-bold leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2">
              {hayFiltros && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="lg:hidden px-2 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[10px] font-bold"
                >
                  Limpiar
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="lg:hidden p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Alternar filtros"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    mobileFiltersOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          <div
            className={`${
              mobileFiltersOpen ? "flex" : "hidden"
            } lg:flex flex-1 p-3.5 flex-col gap-4 overflow-y-auto custom-scrollbar max-h-80 lg:max-h-none min-h-0`}
          >
            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2 tracking-widest">
                Estado Fiscal
              </h3>
              <div className="flex flex-col gap-1.5">
                {tabsConfig.map((t) => (
                  <TabBtn
                    key={t.key}
                    active={filtros.tab === t.key}
                    onClick={() => setTab(t.key)}
                    icon={t.icon}
                    label={t.label}
                    count={t.count}
                    colorActive={t.colorActive}
                    badgeActive={t.badgeActive}
                  />
                ))}
              </div>
            </div>

            <div className="border-t border-white/[0.06]" />

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-col gap-3.5">
              <SidebarSelect
                label="Categoría"
                icon={<LayoutGrid className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
                value={filtros.categoriaId?.toString() || ""}
                onChange={(val) => setCategoriaId(val ? Number(val) : null)}
                options={categoriaOptions}
              />
              <SidebarSelect
                label="Marca"
                icon={<Package className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
                value={filtros.marca}
                onChange={setMarca}
                options={marcaOptions}
              />
              <SidebarSelect
                label="Proveedor"
                icon={<Truck className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
                value={filtros.proveedor}
                onChange={setProveedor}
                options={proveedorOptions}
              />
            </div>

            <div className="mt-auto flex flex-col gap-2 pt-3 border-t border-white/[0.06]">
              {hayFiltros && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-400 hover:text-rose-300 bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={recargar}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-300 hover:text-white bg-[#14141E] hover:bg-white/[0.08] border border-white/10 rounded-xl transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Recargar
              </button>
            </div>
          </div>
        </div>

        {/* Contenido */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0 bg-[#0E0E15] rounded-2xl border border-white/[0.08] overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.08] bg-[#0A0A10] shrink-0 flex-wrap">
            <div className="relative group flex-1 min-w-[180px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-violet-400 transition-colors" />
              <input
                type="text"
                placeholder="Buscar por nombre, código..."
                value={filtros.busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="glass-input h-9 w-full pl-9 pr-8 bg-[#0A0A10] border border-white/10 rounded-xl text-xs text-white placeholder:text-slate-500 focus:border-violet-500 outline-none transition-colors"
              />
              {filtros.busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {pendingChanges.size > 0 && (
              <div className="h-9 flex items-center gap-2 pl-3 pr-1.5 bg-[#14141E] border border-violet-500/35 rounded-xl">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0" />
                <span className="text-violet-200 text-xs font-bold tabular-nums whitespace-nowrap">
                  {pendingChanges.size} pendiente{pendingChanges.size > 1 ? "s" : ""}
                </span>
                <button
                  type="button"
                  onClick={aplicarCambios}
                  disabled={applying}
                  className="flex items-center gap-1.5 px-2.5 h-6 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 text-xs font-bold rounded-lg transition-colors disabled:opacity-60"
                >
                  {applying ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Save className="w-3 h-3" />
                  )}
                  Aplicar
                </button>
                <button
                  type="button"
                  onClick={descartarCambios}
                  disabled={applying}
                  title="Descartar cambios"
                  className="flex items-center justify-center w-6 h-6 text-slate-400 hover:text-rose-300 bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 rounded-lg transition-colors disabled:opacity-50"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="h-9 px-3 bg-[#14141E] rounded-xl border border-white/[0.08] flex items-center gap-1.5 text-xs text-slate-400 shrink-0 ml-auto">
              <span className="text-white font-bold tabular-nums">
                {total.toLocaleString()}
              </span>
              <span className="hidden sm:inline">productos</span>
              {hayFiltros && (
                <span className="text-violet-400 font-semibold">(filtrados)</span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-auto relative custom-scrollbar">
            {loading && (
              <div className="absolute inset-0 bg-[#0E0E15]/85 z-20 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-10 h-10 text-violet-500 animate-spin" />
                <p className="text-slate-300 text-sm font-medium">
                  Cargando catálogo...
                </p>
              </div>
            )}
            <table className="w-full">
              <thead className="bg-[#0A0A10] sticky top-0 z-10 border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 pl-4 pr-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap text-left">
                    Código
                  </th>
                  <th className="py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap text-left min-w-[160px]">
                    Producto
                  </th>
                  <th className="hidden md:table-cell py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap text-left">
                    Marca
                  </th>
                  <th className="py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap text-center">
                    Facturable
                  </th>
                  <th className="py-3 pl-3 pr-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap text-right">
                    Stock
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {productos.length > 0 ? (
                  productos.map((p) => (
                    <ProductoRow
                      key={p.id}
                      producto={p}
                      pendingFacturable={pendingChanges.get(p.id)}
                      onToggleFacturable={toggleFacturable}
                    />
                  ))
                ) : !loading ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center">
                      <Search className="w-10 h-10 mx-auto mb-3 text-slate-700" />
                      <p className="text-slate-500 text-sm">
                        No se encontraron productos.
                      </p>
                      {hayFiltros && (
                        <button
                          type="button"
                          onClick={limpiarFiltros}
                          className="mt-3 text-xs text-violet-400 hover:text-violet-300 font-semibold underline"
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-t border-white/[0.08] bg-[#0A0A10]">
            <p className="text-xs text-slate-500">
              Página <span className="text-white font-bold">{page}</span> de{" "}
              <span className="text-white font-bold">
                {Math.max(1, totalPages)}
              </span>
              <span className="ml-2 text-slate-600 hidden sm:inline">
                ({total === 0 ? 0 : Math.min((page - 1) * 50 + 1, total)}–
                {Math.min(page * 50, total)} de {total.toLocaleString()})
              </span>
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="p-1.5 rounded-lg hover:bg-white/[0.06] text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {pageButtons.map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setPage(n)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                    n === page
                      ? "bg-violet-600 text-white border border-violet-500/30"
                      : "bg-[#14141E] text-slate-400 hover:bg-white/[0.08] hover:text-white border border-white/[0.06]"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
                className="p-1.5 rounded-lg hover:bg-white/[0.06] text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
