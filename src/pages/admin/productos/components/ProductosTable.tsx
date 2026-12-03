import {
    Search,
    Edit,
    Trash2,
    Loader2,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import { Producto } from "../types";

interface ProductosTableProps {
    productos: Producto[];
    loading: boolean;
    currentPage: number;
    totalPages: number;
    hayFiltros?: boolean;
    onLimpiarFiltros?: () => void;
    onGoToPage: (p: number) => void;
    onEdit: (producto: Producto) => void;
    onDelete: (id: number) => void;
}

export function ProductosTable({
    productos,
    loading,
    currentPage,
    totalPages,
    hayFiltros = false,
    onLimpiarFiltros,
    onGoToPage,
    onEdit,
    onDelete,
}: ProductosTableProps) {
    return (
        <>
            {/* Table Area */}
            <div className="flex-1 overflow-auto relative custom-scrollbar">
                {loading && (
                    <div className="absolute inset-0 bg-[#0E0E15]/85 z-20 flex flex-col items-center justify-center gap-3">
                        <Loader2 className="w-10 h-10 text-violet-500 animate-spin" />
                        <p className="text-slate-300 text-sm font-medium">Cargando inventario...</p>
                    </div>
                )}

                <table className="w-full">
                    <thead className="bg-[#0A0A10] sticky top-0 z-10 border-b border-white/[0.08]">
                        <tr>
                            <th className="text-left py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                                Código / ID
                            </th>
                            <th className="text-left py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[160px] xl:min-w-[200px]">
                                Producto
                            </th>
                            <th className="hidden md:table-cell text-left py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                                Marca
                            </th>
                            <th className="hidden xl:table-cell text-left py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                                Proveed.
                            </th>
                            <th className="text-right py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                                Stock
                            </th>
                            <th className="text-right py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                                Precio
                            </th>
                            <th className="text-center py-3 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20 whitespace-nowrap" />
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                        {productos.length > 0 ? (
                            productos.map((prod) => (
                                <tr
                                    key={prod.id}
                                    className="hover:bg-white/[0.04] transition-colors group"
                                >
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-slate-200 font-mono text-xs font-semibold">
                                                {prod.codigo_interno || prod.codigo_barras || "S/C"}
                                            </span>
                                            <span className="text-slate-500 text-[10px] font-mono">
                                                ID:{prod.id}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-white text-sm font-medium max-w-[260px]">
                                        <div className="line-clamp-2 leading-tight">{prod.nombre}</div>
                                        {prod.descripcion && prod.descripcion !== prod.nombre && (
                                            <p className="text-slate-500 text-[11px] mt-0.5 truncate">
                                                {prod.descripcion}
                                            </p>
                                        )}
                                    </td>
                                    <td className="hidden md:table-cell py-2.5 px-3 whitespace-nowrap">
                                        {prod.marca ? (
                                            <span className="px-2 py-0.5 rounded-md bg-[#14141E] border border-white/[0.08] text-slate-300 text-xs font-medium">
                                                {prod.marca}
                                            </span>
                                        ) : (
                                            <span className="text-slate-600 text-xs">—</span>
                                        )}
                                    </td>
                                    <td className="hidden xl:table-cell py-2.5 px-3 text-slate-400 text-xs whitespace-nowrap">
                                        {prod.proveedor || "—"}
                                    </td>
                                    <td
                                        className={`py-2.5 px-3 text-right text-sm font-bold whitespace-nowrap tabular-nums ${
                                            prod.stock <= 0
                                                ? "text-rose-400"
                                                : prod.stock <= 5
                                                  ? "text-amber-400"
                                                  : "text-slate-200"
                                        }`}
                                    >
                                        {prod.stock % 1 === 0 ? prod.stock.toFixed(0) : prod.stock.toFixed(2)}
                                        <span className="text-slate-500 font-normal text-[10px] ml-1">
                                            {prod.tipo_medida}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-emerald-400 text-sm font-bold whitespace-nowrap tabular-nums">
                                        ${prod.precio_venta.toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                onClick={() => onEdit(prod)}
                                                className="p-1.5 text-slate-300 hover:text-violet-300 bg-[#14141E] hover:bg-violet-500/15 border border-white/10 hover:border-violet-500/30 rounded-lg transition-colors"
                                                title="Editar"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => onDelete(prod.id)}
                                                className="p-1.5 text-rose-400 bg-rose-500/12 hover:bg-rose-500/25 border border-rose-500/30 rounded-lg transition-colors"
                                                title="Eliminar"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={7} className="py-16 text-center text-slate-500">
                                    <Search className="w-10 h-10 mx-auto mb-3 text-slate-700" />
                                    <p className="text-sm">No se encontraron productos con los filtros actuales.</p>
                                    {hayFiltros && onLimpiarFiltros && (
                                        <button
                                            type="button"
                                            onClick={onLimpiarFiltros}
                                            className="mt-3 text-xs text-violet-400 hover:text-violet-300 font-semibold underline"
                                        >
                                            Limpiar filtros
                                        </button>
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0A0A10] flex items-center justify-between shrink-0">
                <div className="text-xs text-slate-500">
                    Página <span className="text-white font-bold">{currentPage}</span> de{" "}
                    <span className="text-white font-bold">{Math.max(1, totalPages)}</span>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => onGoToPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="p-1.5 rounded-lg hover:bg-white/[0.06] text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum = currentPage;
                        if (totalPages > 5) {
                            if (currentPage <= 3) pageNum = i + 1;
                            else if (currentPage >= totalPages - 2)
                                pageNum = totalPages - 4 + i;
                            else pageNum = currentPage - 2 + i;
                        } else {
                            pageNum = i + 1;
                        }

                        if (pageNum > totalPages || pageNum < 1) return null;

                        return (
                            <button
                                key={pageNum}
                                onClick={() => onGoToPage(pageNum)}
                                className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                                    currentPage === pageNum
                                        ? "bg-violet-600 text-white border border-violet-400/30 shadow-sm"
                                        : "bg-[#14141E] text-slate-400 hover:text-white hover:bg-white/[0.08] border border-white/[0.06]"
                                }`}
                            >
                                {pageNum}
                            </button>
                        );
                    })}

                    <button
                        onClick={() => onGoToPage(currentPage + 1)}
                        disabled={currentPage >= totalPages}
                        className="p-1.5 rounded-lg hover:bg-white/[0.06] text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </>
    );
}
