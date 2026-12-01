import { useState } from "react";
import { Search, SlidersHorizontal, X, ChevronDown } from "lucide-react";

interface ProductosSidebarProps {
    marcas: string[];
    proveedores: string[];
    filtrosMarcas: string[];
    filtrosProveedores: string[];
    busquedaMarca: string;
    busquedaProveedor: string;
    onBusquedaMarcaChange: (v: string) => void;
    onBusquedaProveedorChange: (v: string) => void;
    onToggleMarca: (marca: string) => void;
    onToggleProveedor: (prov: string) => void;
    onLimpiarFiltros: () => void;
}

export function ProductosSidebar({
    marcas,
    proveedores,
    filtrosMarcas,
    filtrosProveedores,
    busquedaMarca,
    busquedaProveedor,
    onBusquedaMarcaChange,
    onBusquedaProveedorChange,
    onToggleMarca,
    onToggleProveedor,
    onLimpiarFiltros,
}: ProductosSidebarProps) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const activeCount = filtrosMarcas.length + filtrosProveedores.length;

    return (
        <div className="w-full lg:w-64 bg-[#0E0E15] rounded-2xl border border-white/[0.08] flex flex-col shrink-0 overflow-hidden">
            {/* Header / Mobile Toggle */}
            <div
                className={`px-4 py-3 bg-[#0A0A10] flex items-center justify-between gap-2 ${
                    mobileOpen ? "border-b border-white/[0.08]" : "lg:border-b lg:border-white/[0.08]"
                }`}
            >
                <button
                    type="button"
                    onClick={() => setMobileOpen((v) => !v)}
                    className="flex items-center gap-2 text-left flex-1 lg:pointer-events-none"
                >
                    <SlidersHorizontal className="w-4 h-4 text-violet-400 shrink-0" />
                    <span className="font-bold text-slate-200 text-xs uppercase tracking-wider">
                        Filtros
                    </span>
                    {activeCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px] font-bold leading-none">
                            {activeCount}
                        </span>
                    )}
                </button>

                <div className="flex items-center gap-2">
                    {activeCount > 0 && (
                        <button
                            type="button"
                            onClick={onLimpiarFiltros}
                            className="lg:hidden px-2 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[10px] font-bold"
                        >
                            Limpiar
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setMobileOpen((v) => !v)}
                        className="lg:hidden p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                        aria-label="Alternar filtros"
                    >
                        <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                                mobileOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>
                </div>
            </div>

            {/* Body */}
            <div
                className={`${
                    mobileOpen ? "grid" : "hidden"
                } lg:flex grid-cols-1 sm:grid-cols-2 lg:flex-col flex-1 overflow-y-auto p-3.5 gap-5 custom-scrollbar max-h-72 lg:max-h-none min-h-0`}
            >
                {/* Marcas */}
                <div className="flex flex-col min-h-0">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            Marcas
                        </label>
                        {filtrosMarcas.length > 0 && (
                            <span className="text-[10px] font-bold text-violet-400">
                                {filtrosMarcas.length} sel.
                            </span>
                        )}
                    </div>
                    <div className="mb-2.5">
                        <div className="relative group">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 group-focus-within:text-violet-400 transition-colors" />
                            <input
                                type="text"
                                placeholder="Filtrar marca..."
                                className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors"
                                value={busquedaMarca}
                                onChange={(e) => onBusquedaMarcaChange(e.target.value)}
                            />
                            {busquedaMarca && (
                                <button
                                    type="button"
                                    onClick={() => onBusquedaMarcaChange("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="space-y-0.5 max-h-44 overflow-y-auto px-1 custom-scrollbar">
                        {marcas
                            .filter((m) =>
                                m.toLowerCase().includes(busquedaMarca.toLowerCase())
                            )
                            .map((m) => {
                                const checked = filtrosMarcas.includes(m);
                                return (
                                    <label
                                        key={m}
                                        className="flex items-center gap-2.5 text-xs cursor-pointer select-none py-1.5 px-1.5 rounded-lg hover:bg-white/[0.04] group transition-colors"
                                    >
                                        <div className="relative flex items-center justify-center shrink-0">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => onToggleMarca(m)}
                                                className="peer sr-only"
                                            />
                                            <div className="w-4 h-4 rounded-md border border-white/15 bg-[#0A0A10] peer-checked:bg-violet-600 peer-checked:border-violet-500 transition-all flex items-center justify-center group-hover:border-violet-400/50">
                                                <svg
                                                    className="w-2.5 h-2.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                    strokeWidth={3.5}
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="M5 13l4 4L19 7"
                                                    />
                                                </svg>
                                            </div>
                                        </div>
                                        <span
                                            className={`truncate transition-colors ${
                                                checked
                                                    ? "text-violet-200 font-semibold"
                                                    : "text-slate-300 group-hover:text-white"
                                            }`}
                                        >
                                            {m}
                                        </span>
                                    </label>
                                );
                            })}
                    </div>
                </div>

                <div className="hidden lg:block border-t border-white/[0.06]" />

                {/* Proveedores */}
                <div className="flex flex-col min-h-0">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            Proveedores
                        </label>
                        {filtrosProveedores.length > 0 && (
                            <span className="text-[10px] font-bold text-violet-400">
                                {filtrosProveedores.length} sel.
                            </span>
                        )}
                    </div>
                    <div className="mb-2.5">
                        <div className="relative group">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 group-focus-within:text-violet-400 transition-colors" />
                            <input
                                type="text"
                                placeholder="Filtrar proveedor..."
                                className="glass-input w-full bg-[#0A0A10] border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors"
                                value={busquedaProveedor}
                                onChange={(e) => onBusquedaProveedorChange(e.target.value)}
                            />
                            {busquedaProveedor && (
                                <button
                                    type="button"
                                    onClick={() => onBusquedaProveedorChange("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="space-y-0.5 max-h-44 overflow-y-auto px-1 custom-scrollbar">
                        {proveedores
                            .filter((p) =>
                                p.toLowerCase().includes(busquedaProveedor.toLowerCase())
                            )
                            .map((p) => {
                                const checked = filtrosProveedores.includes(p);
                                return (
                                    <label
                                        key={p}
                                        className="flex items-center gap-2.5 text-xs cursor-pointer select-none py-1.5 px-1.5 rounded-lg hover:bg-white/[0.04] group transition-colors"
                                    >
                                        <div className="relative flex items-center justify-center shrink-0">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => onToggleProveedor(p)}
                                                className="peer sr-only"
                                            />
                                            <div className="w-4 h-4 rounded-md border border-white/15 bg-[#0A0A10] peer-checked:bg-violet-600 peer-checked:border-violet-500 transition-all flex items-center justify-center group-hover:border-violet-400/50">
                                                <svg
                                                    className="w-2.5 h-2.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                    strokeWidth={3.5}
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="M5 13l4 4L19 7"
                                                    />
                                                </svg>
                                            </div>
                                        </div>
                                        <span
                                            className={`truncate transition-colors ${
                                                checked
                                                    ? "text-violet-200 font-semibold"
                                                    : "text-slate-300 group-hover:text-white"
                                            }`}
                                        >
                                            {p}
                                        </span>
                                    </label>
                                );
                            })}
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div
                className={`${
                    mobileOpen ? "block" : "hidden"
                } lg:block p-3 border-t border-white/[0.08] bg-[#0A0A10]`}
            >
                <button
                    type="button"
                    onClick={onLimpiarFiltros}
                    className="w-full py-2 px-3 bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-rose-400 hover:text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                    <X className="w-3.5 h-3.5" /> Limpiar filtros
                </button>
            </div>
        </div>
    );
}
