import { Eye, EyeOff, ScanBarcode, Search } from "lucide-react";
import { ProductoCard } from "../../../../components";
import { Producto } from "../types";

interface BusquedaPanelProps {
  busqueda: string;
  resultados: Producto[];
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onBusquedaChange: (query: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onSeleccionar: (producto: Producto) => void;
  onVerificarPrecios: () => void;
  mostrarPrecioCompra: boolean;
  onTogglePrecioCompra: () => void;
}

export function BusquedaPanel({
  busqueda,
  resultados,
  searchInputRef,
  onBusquedaChange,
  onKeyDown,
  onSeleccionar,
  onVerificarPrecios,
  mostrarPrecioCompra,
  onTogglePrecioCompra,
}: BusquedaPanelProps) {
  return (
    <div className="shrink-0 w-full lg:w-[39%] xl:w-[430px] flex flex-col min-h-[340px] lg:min-h-0 lg:h-full relative z-20">
      <div className="bg-[#0E0E15] rounded-2xl flex-1 flex flex-col min-h-0 overflow-hidden border border-white/[0.08]">
        {/* Header del panel */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#0A0A10] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 flex items-center justify-center text-violet-300 border border-violet-500/30 shrink-0">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                Agregar Productos
              </h2>
              <p className="text-[11px] text-slate-400 font-medium truncate">
                Escanea código o escribe nombre
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePrecioCompra}
              className={`px-2.5 py-2 flex items-center gap-1.5 text-xs font-bold rounded-xl border transition-colors shrink-0 ${
                mostrarPrecioCompra
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25"
                  : "bg-white/[0.04] border-white/10 text-slate-400 hover:bg-white/[0.08] hover:text-slate-200"
              }`}
              title={
                mostrarPrecioCompra
                  ? "Ocultar precio de compra"
                  : "Mostrar precio de compra"
              }
              aria-label={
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
              <span className="hidden xl:inline">Compra</span>
            </button>

            <button
              type="button"
              onClick={onVerificarPrecios}
              className="px-3 py-2 flex items-center gap-1.5 bg-white hover:bg-slate-100 text-[#08080C] text-xs font-bold rounded-xl transition-colors shrink-0 shadow-sm"
              title="Verificar Precio (F4)"
            >
              <ScanBarcode className="w-4 h-4" />
              <span>Verificar</span>
              <kbd className="hidden sm:inline-block text-[10px] font-mono bg-black/10 px-1.5 py-0.5 rounded text-black/80">
                F4
              </kbd>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 flex-1 flex flex-col min-h-0 gap-3.5">
          {/* Input */}
          <div className="relative group shrink-0">
            <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none">
              <Search className="text-slate-400 w-4 h-4 sm:w-5 sm:h-5 group-focus-within:text-violet-400 transition-colors" />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={busqueda}
              onChange={(e) => onBusquedaChange(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Escanear código o buscar..."
              className="w-full pl-10 sm:pl-11 pr-3 sm:pr-28 py-3 sm:py-3.5 glass-input rounded-xl text-sm font-medium outline-none transition-all"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 pointer-events-none">
              <kbd className="text-[10px] font-mono font-bold bg-white/[0.06] text-slate-400 px-1.5 py-0.5 rounded border border-white/10">
                F2
              </kbd>
              <kbd className="text-[10px] font-mono font-bold bg-white/[0.06] text-slate-400 px-1.5 py-0.5 rounded border border-white/10">
                ENTER
              </kbd>
            </div>
          </div>

          {/* Resultados */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2.5 pr-1">
            {resultados.map((prod) => (
              <div
                key={prod.id}
                onClick={() => onSeleccionar(prod)}
                className="cursor-pointer active:opacity-80 transition-opacity duration-150"
              >
                <ProductoCard
                  producto={prod}
                  variant="search"
                  showPriceType="all"
                  showPrecioCompra={mostrarPrecioCompra}
                  size="md"
                />
              </div>
            ))}

            {busqueda && resultados.length === 0 && (
              <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-slate-500 p-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-3">
                  <Search className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-sm sm:text-base font-bold text-slate-300">
                  Sin coincidencias
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Intenta con otro nombre o código de barras
                </p>
              </div>
            )}

            {!busqueda && resultados.length === 0 && (
              <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center mb-4">
                  <ScanBarcode
                    className="w-8 h-8 sm:w-10 sm:h-10 text-violet-300"
                    strokeWidth={1.5}
                  />
                </div>
                <p className="text-base sm:text-lg font-bold text-white">
                  Listo para escanear
                </p>
                <p className="text-xs sm:text-sm mt-1 text-slate-400">
                  Escanea un código o escribe el nombre del artículo
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
