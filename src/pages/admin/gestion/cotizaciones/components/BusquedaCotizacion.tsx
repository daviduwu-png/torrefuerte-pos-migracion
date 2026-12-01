import { Search, AlertCircle, ScanBarcode } from "lucide-react";
import { Producto } from "../types";
import ProductoCard from "../../../../../components/ProductoCard";

interface BusquedaCotizacionProps {
  busqueda: string;
  resultados: Producto[];
  buscando: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onBusquedaChange: (q: string) => void;
  onSeleccionar: (producto: Producto) => void;
}

export function BusquedaCotizacion({
  busqueda,
  resultados,
  buscando,
  searchInputRef,
  onBusquedaChange,
  onSeleccionar,
}: BusquedaCotizacionProps) {
  return (
    <div className="flex-1 flex flex-col min-h-[200px] lg:min-h-0 gap-3">
      <div className="shrink-0">
        <label className="text-[10px] font-bold text-slate-400 uppercase mb-2.5 tracking-widest flex items-center gap-2">
          <ScanBarcode className="w-3.5 h-3.5 text-violet-400" />
          Buscar Producto
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={busqueda}
            onChange={(e) => onBusquedaChange(e.target.value)}
            placeholder="Código de barras o nombre..."
            autoFocus
            className="w-full pl-9 pr-4 py-2.5 glass-input rounded-xl text-xs sm:text-sm"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar -mx-1 px-1">
        {buscando ? (
          <div className="text-center py-6 text-slate-500 text-xs font-medium">
            Buscando productos...
          </div>
        ) : resultados.length > 0 ? (
          <div className="flex flex-col gap-2 pb-1">
            {resultados.map((prod) => (
              <div
                key={prod.id}
                onClick={() => onSeleccionar(prod)}
                className="cursor-pointer hover:scale-[1.01] active:scale-[0.99] transition-transform duration-150"
              >
                <ProductoCard producto={prod} variant="search" showPriceType="all" />
              </div>
            ))}
          </div>
        ) : busqueda ? (
          <div className="text-center py-8 text-slate-500 text-xs flex flex-col items-center gap-2">
            <AlertCircle className="w-7 h-7 opacity-40" />
            <p>No se encontraron productos</p>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center py-8 text-center px-3 rounded-xl bg-[#0A0A10]/60 border border-dashed border-white/[0.06]">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center mb-3">
              <ScanBarcode className="w-6 h-6 text-violet-400" strokeWidth={1.5} />
            </div>
            <p className="text-xs font-semibold text-slate-300">Escanea o escribe</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Código de barras o nombre</p>
          </div>
        )}
      </div>
    </div>
  );
}
