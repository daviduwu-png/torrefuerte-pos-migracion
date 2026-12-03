import { useState, useMemo, useCallback } from "react";
import {
  AlertTriangle,
  AlertCircle,
  TrendingUp,
  ShoppingCart,
  RefreshCw,
  Filter,
  Search,
} from "lucide-react";
import { usePedidos } from "./pedidos/hooks/usePedidos";
import { NuevoPedidoModal } from "./pedidos/components/NuevoPedidoModal";
import { ProductosTabla } from "./pedidos/components/ProductosTabla";
import { Select } from "../../../components/ui/Select";
import { notify } from "../../../utils/sileo";
import { Producto } from "../../../api/tauri";

type SubTab = "critico" | "sin_stock" | "mas_vendidos";

export default function PedidosTab() {
  const {
    productos,
    proveedores,
    marcas,
    loading,
    cargarDatos,
    stockCritico,
    sinStock,
    masVendidos,
    PAGE_SIZE,
  } = usePedidos();
  const [activeTab, setActiveTab] = useState<SubTab>("sin_stock");
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [filtroProveedor, setFiltroProveedor] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const handleCambiarTab = useCallback((tab: SubTab) => {
    setActiveTab(tab);
    setSeleccionados(new Set());
    setPage(1); // resetear página al cambiar de tab
    setBusqueda(""); // limpiar busqueda al cambiar tab
  }, []);

  // Aplicar filtro de proveedor ANTES de contar tabs para que los contadores reflejen el proveedor activo
  const sinStockProv = useMemo(
    () => (filtroProveedor ? sinStock.filter((p) => p.proveedor === filtroProveedor) : sinStock),
    [sinStock, filtroProveedor],
  );
  const stockCriticoProv = useMemo(
    () => (filtroProveedor ? stockCritico.filter((p) => p.proveedor === filtroProveedor) : stockCritico),
    [stockCritico, filtroProveedor],
  );
  const masVendidosProv = useMemo(
    () => (filtroProveedor ? masVendidos.filter((p) => p.proveedor === filtroProveedor) : masVendidos),
    [masVendidos, filtroProveedor],
  );

  // tabsConfig solo se recrea si cambian los conteos filtrados
  const tabsConfig = useMemo(
    () => [
      {
        key: "sin_stock" as SubTab,
        label: "Sin Stock",
        count: sinStockProv.length,
        icon: <AlertCircle className="w-4 h-4 text-rose-400" />,
        activeClass: "bg-rose-500/12 border-rose-500/35 text-rose-200",
        activeBadge: "bg-rose-500/20 text-rose-300",
      },
      {
        key: "critico" as SubTab,
        label: "Stock Crítico",
        count: stockCriticoProv.length,
        icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
        activeClass: "bg-amber-500/12 border-amber-500/35 text-amber-200",
        activeBadge: "bg-amber-500/20 text-amber-300",
      },
      {
        key: "mas_vendidos" as SubTab,
        label: "Más Vendidos",
        count: masVendidosProv.length,
        icon: <TrendingUp className="w-4 h-4 text-violet-300" />,
        activeClass: "bg-violet-500/12 border-violet-500/35 text-violet-200",
        activeBadge: "bg-violet-500/20 text-violet-200",
      },
    ],
    [sinStockProv.length, stockCriticoProv.length, masVendidosProv.length],
  );

  // productosActivos ya viene filtrado por proveedor
  const productosActivos = useMemo((): Producto[] => {
    switch (activeTab) {
      case "sin_stock":
        return sinStockProv;
      case "critico":
        return stockCriticoProv;
      case "mas_vendidos":
        return masVendidosProv;
      default:
        return [];
    }
  }, [activeTab, sinStockProv, stockCriticoProv, masVendidosProv]);

  // Aplicar filtro de búsqueda rápida
  const productosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return productosActivos;
    const term = busqueda.trim().toLowerCase();
    return productosActivos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(term) ||
        (p.codigo_interno && p.codigo_interno.toLowerCase().includes(term)) ||
        (p.codigo_barras && p.codigo_barras.toLowerCase().includes(term)),
    );
  }, [productosActivos, busqueda]);

  // productosSeleccionadosData solo cambia si cambia la selección o los datos
  const productosSeleccionadosData = useMemo(
    () => productos.filter((p) => seleccionados.has(p.id)),
    [productos, seleccionados],
  );

  const handleToggleSeleccion = useCallback((id: number) => {
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // handleSelectAll solo selecciona la página actual (mejor UX con 15K items)
  const handleSelectAll = useCallback(() => {
    const inicio = (page - 1) * PAGE_SIZE;
    const paginaActual = productosFiltrados.slice(inicio, inicio + PAGE_SIZE);
    const todosEnPagina = paginaActual.every((p) => seleccionados.has(p.id));
    if (todosEnPagina) {
      setSeleccionados((prev) => {
        const next = new Set(prev);
        paginaActual.forEach((p) => next.delete(p.id));
        return next;
      });
    } else {
      setSeleccionados((prev) => {
        const next = new Set(prev);
        paginaActual.forEach((p) => next.add(p.id));
        return next;
      });
    }
  }, [productosFiltrados, seleccionados, page, PAGE_SIZE]);

  const handleAbrirPedido = useCallback(() => {
    if (seleccionados.size === 0) {
      notify.warning({
        title: "Sin selección",
        description: "Selecciona al menos un producto para generar el pedido.",
        duration: 4000,
      });
      return;
    }

    // Verificar que todos los seleccionados sean del mismo proveedor
    const proveedoresSeleccionados = new Set(
      productosSeleccionadosData.map((p) => p.proveedor),
    );
    if (proveedoresSeleccionados.size > 1) {
      notify.warning({
        title: "Múltiples proveedores",
        description:
          "Solo se pueden generar pedidos de un solo proveedor a la vez.",
        duration: 5000,
      });
      return;
    }

    setModalOpen(true);
  }, [seleccionados.size, productosSeleccionadosData]);

  const handleRefresh = useCallback(async () => {
    await cargarDatos();
    notify.success({
      title: "Datos actualizados",
      description: "La lista de productos ha sido recargada correctamente.",
      duration: 3000,
    });
  }, [cargarDatos]);

  // emptyConfig memoizado por tab
  const emptyConfig = useMemo(() => {
    switch (activeTab) {
      case "sin_stock":
        return {
          icon: <AlertCircle className="w-10 h-10 opacity-30" />,
          text: "¡Excelente! No hay productos sin stock.",
        };
      case "critico":
        return {
          icon: <AlertTriangle className="w-10 h-10 opacity-30" />,
          text: "No hay productos con stock crítico (≤5).",
        };
      case "mas_vendidos":
        return {
          icon: <TrendingUp className="w-10 h-10 opacity-30" />,
          text: "No hay ventas registradas en los últimos 90 días para este filtro.",
        };
      default:
        return {
          icon: <AlertCircle className="w-10 h-10 opacity-30" />,
          text: "No hay datos disponibles.",
        };
    }
  }, [activeTab]);

  const proveedorOptions = useMemo(
    () => [
      { value: "", label: "Todos los proveedores" },
      ...proveedores.map((prov) => ({ value: prov, label: prov })),
    ],
    [proveedores],
  );

  return (
    <div className="flex flex-col lg:flex-row animate-in fade-in duration-300 lg:h-full min-h-0 flex-1 gap-4 lg:gap-6">
      {/* Sidebar Panel (Left) */}
      <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl shrink-0 w-full lg:w-72 xl:w-80 flex flex-col relative z-20">
        <div className="p-4 sm:p-5 flex flex-col gap-5 lg:h-full overflow-y-auto custom-scrollbar min-h-0">

          {/* Tabs */}
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-violet-400" />
              Estado de Inventario
            </h3>
            <div className="flex flex-col gap-2">
              {tabsConfig.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => handleCambiarTab(tab.key)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                    activeTab === tab.key
                      ? tab.activeClass
                      : "bg-[#0A0A10] border-white/[0.08] text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {tab.icon}
                    {tab.label}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${
                      activeTab === tab.key
                        ? tab.activeBadge
                        : "bg-white/[0.06] text-slate-400"
                    }`}
                  >
                    {tab.count.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.08]" />

          {/* Filtro Proveedor */}
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
              <TrendingUp className="w-3.5 h-3.5 text-violet-400" />
              Proveedor
            </h3>
            <Select
              value={filtroProveedor}
              onChange={(val) => {
                setFiltroProveedor(val);
                setPage(1);
                setSeleccionados(new Set());
              }}
              options={proveedorOptions}
              searchable
              searchPlaceholder="Buscar proveedor..."
              accent="violet"
              className="w-full"
            />
          </div>

          <div className="border-t border-white/[0.08]" />

          {/* Búsqueda */}
          <div>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-violet-400" />
              Búsqueda Rápida
            </h3>
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-violet-400 transition-colors pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar código o nombre..."
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-4 py-2.5 glass-input rounded-xl text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Botones de acción inferiores */}
          <div className="lg:mt-auto flex flex-col gap-2.5 pt-4 border-t border-white/[0.08]">
            {seleccionados.size > 0 && (
              <div className="flex items-center justify-between px-3 py-2 bg-violet-500/15 border border-violet-500/30 rounded-xl">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-violet-300 font-bold font-mono">
                    {seleccionados.size}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-violet-300/80">
                    seleccionados
                  </span>
                </div>
                <button
                  onClick={() => setSeleccionados(new Set())}
                  className="text-violet-200 hover:text-white px-2 py-1 bg-violet-500/25 hover:bg-violet-500/40 rounded-md transition-colors text-[10px] font-bold"
                  title="Limpiar selección"
                >
                  Limpiar
                </button>
              </div>
            )}

            <button
              onClick={handleRefresh}
              className="w-full flex items-center justify-center gap-2 p-2.5 text-slate-200 bg-[#14141E] hover:bg-white/[0.08] border border-white/12 rounded-xl text-xs font-bold transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Recargar Datos
            </button>

            <button
              onClick={handleAbrirPedido}
              disabled={seleccionados.size === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" />
              Generar Pedido
            </button>
          </div>
        </div>
      </div>

      {/* Main Content (Table) */}
      <div className="bg-[#0E0E15] rounded-2xl overflow-hidden border border-white/[0.08] flex-1 flex flex-col min-h-[380px] lg:min-h-0 relative z-10">
        <ProductosTabla
          productos={productosFiltrados}
          loading={loading}
          seleccionados={seleccionados}
          onToggleSeleccion={handleToggleSeleccion}
          onSelectAll={handleSelectAll}
          emptyIcon={emptyConfig.icon}
          emptyText={emptyConfig.text}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={(p) => {
            setPage(p);
          }}
        />
      </div>

      {/* Modal */}
      <NuevoPedidoModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSeleccionados(new Set());
        }}
        productosPreseleccionados={productosSeleccionadosData}
        marcas={marcas}
        proveedorFiltro={filtroProveedor}
      />
    </div>
  );
}
