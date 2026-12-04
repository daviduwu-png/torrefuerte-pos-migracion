import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Eye,
  EyeOff,
  Search,
  ScanBarcode,
  ShoppingCart,
  X,
  PackageSearch,
} from "lucide-react";
import { api, Producto } from "../../api/tauri";
import { ProductoCard } from "../../components";
import { useNavigate } from "react-router-dom";
import { usePrecioCompraVisibility } from "./dashboard/hooks/usePrecioCompraVisibility";
import { notify } from "../../utils/sileo";

interface Props {
  isOpen?: boolean;
  onClose?: () => void;
  mostrarPrecioCompra?: boolean;
  onTogglePrecioCompra?: () => void;
  onAgregarAlCarrito?: (producto: Producto) => void;
}

export default function VerificarPrecios({
  isOpen = true,
  onClose,
  mostrarPrecioCompra: mostrarPrecioCompraProp,
  onTogglePrecioCompra,
  onAgregarAlCarrito,
}: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const {
    mostrarPrecioCompra: localMostrarCompra,
    toggleMostrarPrecioCompra: toggleLocalCompra,
  } = usePrecioCompraVisibility();
  const mostrarPrecioCompra = mostrarPrecioCompraProp ?? localMostrarCompra;
  const handleTogglePrecioCompra = onTogglePrecioCompra ?? toggleLocalCompra;

  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      requestIdRef.current++;
    };
  }, []);

  const ejecutarBusqueda = useCallback(async (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setProductos([]);
      setError("");
      setLoading(false);
      return;
    }

    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await api.buscarProducto(trimmed);
      if (reqId !== requestIdRef.current) return;
      if (res.success && res.data && res.data.length > 0) {
        setProductos(res.data);
      } else {
        setProductos([]);
        setError("Producto no encontrado");
      }
    } catch {
      if (reqId !== requestIdRef.current) return;
      setError("Error de conexión");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const handleSearch = (val: string) => {
    setBusqueda(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.trim().length < 1) {
      requestIdRef.current++;
      setProductos([]);
      setError("");
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      ejecutarBusqueda(val);
    }, 180);
  };

  const clear = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestIdRef.current++;
    setBusqueda("");
    setProductos([]);
    setError("");
    setLoading(false);
    inputRef.current?.focus();
  }, []);

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  }, [onClose, navigate]);

  useEffect(() => {
    if (!isOpen) {
      clear();
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (
          document.querySelector("[data-ui-portal]") ||
          document.querySelector(".swal2-container")
        ) {
          return;
        }
        if (busqueda) {
          clear();
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, clear, busqueda, handleClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={handleClose}
      className="fixed inset-0 z-[900] flex items-center justify-center p-3 sm:p-4 bg-black/80"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Verificador de Precios"
        className="bg-[#0E0E15] w-full max-w-5xl h-[88vh] max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden relative border border-white/12"
      >
        <div className="h-1 w-full bg-violet-600/85 shrink-0" />
        <div className="flex-shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-[#0A0A10]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
              <ScanBarcode className="w-5 h-5 text-violet-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                Verificador de Precios
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 truncate">
                Consulta existencias y tarifas antes de agregar al carrito
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTogglePrecioCompra}
              className={`px-3 py-2 flex items-center gap-1.5 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
                mostrarPrecioCompra
                  ? "bg-violet-500/15 border-violet-500/35 text-violet-200 hover:bg-violet-500/25"
                  : "bg-white/[0.04] border-white/10 text-slate-400 hover:bg-white/[0.08] hover:text-slate-200"
              }`}
              title={
                mostrarPrecioCompra
                  ? "Ocultar precio de compra"
                  : "Mostrar precio de compra"
              }
            >
              {mostrarPrecioCompra ? (
                <Eye className="w-4 h-4" />
              ) : (
                <EyeOff className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {mostrarPrecioCompra ? "Ocultar compra" : "Mostrar compra"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              title="Cerrar (Esc)"
              aria-label="Cerrar"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-hidden min-h-0 bg-[#0E0E15]">
          {/* Barra de búsqueda */}
          <div className="flex-shrink-0 mb-5 bg-[#0A0A10] rounded-2xl border border-white/12 focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 transition-all overflow-hidden">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 px-4 py-3 sm:py-3.5">
              <ScanBarcode className="w-6 h-6 text-violet-400 flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={busqueda}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Escanea código o escribe nombre del producto..."
                className="flex-1 min-w-[180px] py-1 text-base sm:text-xl font-bold bg-transparent border-none outline-none text-white placeholder-slate-500 focus:ring-0"
              />

              <div className="flex items-center gap-2 ml-auto">
                {productos.length > 0 && !loading && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-500/12 border border-violet-500/30 rounded-full flex-shrink-0">
                    <PackageSearch className="w-4 h-4 text-violet-300" />
                    <span className="text-xs font-bold text-violet-200 whitespace-nowrap tabular-nums">
                      {productos.length}{" "}
                      {productos.length === 1 ? "resultado" : "resultados"}
                    </span>
                  </div>
                )}

                {busqueda && (
                  <button
                    type="button"
                    onClick={clear}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 rounded-xl transition-colors group flex-shrink-0"
                  >
                    <X className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-400" />
                    <span className="text-xs font-bold text-slate-300 group-hover:text-rose-300 uppercase tracking-wider">
                      Limpiar
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-full animate-pulse p-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-violet-300" />
                </div>
                <p className="text-lg sm:text-xl text-violet-300 font-bold mb-1">
                  Buscando artículo...
                </p>
                <p className="text-xs sm:text-sm text-slate-400">
                  Consultando precios e inventario en tiempo real
                </p>
              </div>
            ) : productos.length > 0 ? (
              <div
                className={`pb-6 ${
                  productos.length === 1
                    ? "max-w-2xl mx-auto"
                    : "grid grid-cols-1 lg:grid-cols-2 gap-4"
                }`}
              >
                {productos.map((prod) => (
                  <div key={prod.id} className="flex flex-col gap-2 h-full">
                    <ProductoCard
                      producto={prod}
                      variant="detailed"
                      showPriceType="all"
                      showPrecioCompra={mostrarPrecioCompra}
                      className="flex-1"
                    />
                    {onAgregarAlCarrito && (
                      <button
                        type="button"
                        onClick={() => {
                          onAgregarAlCarrito(prod);
                          notify.success({
                            title: "Agregado al carrito",
                            description: prod.nombre,
                            duration: 2000,
                          });
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 border border-violet-400/30 transition-colors"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span>Agregar al carrito</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-full text-center p-6">
                <div className="w-20 h-20 bg-rose-500/12 border border-rose-500/30 rounded-2xl flex items-center justify-center mb-5">
                  <X className="w-10 h-10 text-rose-400" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                  Producto no encontrado
                </h3>
                <p className="text-slate-400 text-sm sm:text-base max-w-sm">
                  Verifica que el código de barras o el nombre sean correctos.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6">
                <div className="w-24 h-24 rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center mb-5">
                  <ScanBarcode className="w-12 h-12 text-violet-300 stroke-[1.5]" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-white mb-2">
                  Listo para verificar
                </p>
                <p className="text-sm sm:text-base text-slate-400">
                  Escanea un código de barras o escribe el nombre del artículo
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
