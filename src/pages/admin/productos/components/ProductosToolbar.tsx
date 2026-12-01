import { Search, Box, Plus, X } from "lucide-react";
import { ProductoInput } from "../types";
import { EMPTY_FORM } from "../types";

interface ProductosToolbarProps {
    busqueda: string;
    totalFiltrados: number;
    onBusquedaChange: (v: string) => void;
    onNuevoProducto: () => void;
}

export function ProductosToolbar({
    busqueda,
    totalFiltrados,
    onBusquedaChange,
    onNuevoProducto,
}: ProductosToolbarProps) {
    return (
        <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0A0A10] flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex-1 min-w-[180px] max-w-md relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-violet-400 transition-colors" />
                <input
                    type="text"
                    placeholder="Buscar por nombre, código..."
                    value={busqueda}
                    onChange={(e) => onBusquedaChange(e.target.value)}
                    className="glass-input h-9 w-full pl-9 pr-8 bg-[#0A0A10] border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:border-violet-500 outline-none transition-all"
                />
                {busqueda && (
                    <button
                        type="button"
                        onClick={() => onBusquedaChange("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
                <div className="h-9 px-3 bg-[#14141E] rounded-xl border border-white/[0.08] flex items-center gap-2 shrink-0">
                    <Box className="w-4 h-4 text-violet-400 shrink-0" />
                    <span className="text-xs font-bold text-white tabular-nums">
                        {totalFiltrados.toLocaleString()}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                        productos
                    </span>
                </div>

                <button
                    onClick={onNuevoProducto}
                    className="h-9 px-4 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white border border-violet-400/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shadow-sm"
                >
                    <Plus className="w-4 h-4" /> Nuevo Producto
                </button>
            </div>
        </div>
    );
}

// Re-export for convenience
export { EMPTY_FORM };
export type { ProductoInput };
