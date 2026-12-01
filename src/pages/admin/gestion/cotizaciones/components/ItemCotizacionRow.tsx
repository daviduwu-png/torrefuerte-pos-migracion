import { X, Edit, Plus, Minus } from "lucide-react";
import { ItemCotizacion } from "../types";
import { esUnidadDecimal } from "../hooks/useCotizacion";

interface ItemRowProps {
  item: ItemCotizacion;
  onEliminar: (id: number) => void;
  onActualizarCantidad: (id: number, delta: number) => void;
  onEditarPrecio: (id: number, precioActual: number) => void;
}

export function ItemCotizacionRow({
  item,
  onEliminar,
  onActualizarCantidad,
  onEditarPrecio,
}: ItemRowProps) {
  const esDecimal = esUnidadDecimal(item.producto.tipo_medida);
  const step = esDecimal ? 0.25 : 1;
  const subtotal = item.precioUnitario * item.cantidad;
  const precioEditado = item.precioUnitario !== item.producto.precio_venta;

  return (
    <div className="glass-card p-3.5 rounded-xl flex flex-col gap-2.5 group border border-white/[0.08] hover:border-violet-500/30 transition-all">
      {/* Fila superior */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="px-2 h-8 shrink-0 rounded-lg bg-[#0A0A10] flex items-center justify-center text-violet-300 font-bold text-xs font-mono border border-white/10 min-w-[38px]">
            {item.cantidad}{esDecimal ? "" : "x"}
          </div>
          <div className="flex flex-col min-w-0 pr-1">
            <h4 className="font-bold text-slate-100 text-sm leading-snug truncate">
              {item.producto.nombre}
            </h4>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/12 border border-amber-500/30 text-amber-300">
                {item.producto.codigo_interno || item.producto.id}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/12 border border-sky-500/30 text-sky-300 uppercase">
                {item.producto.tipo_medida || "UNIDAD"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <p className="font-bold text-base text-emerald-400 min-w-[70px] text-right font-mono">
            ${subtotal.toFixed(2)}
          </p>
          <button
            onClick={() => onEliminar(item.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/12 transition-colors opacity-75 sm:opacity-50 group-hover:opacity-100"
            title="Eliminar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Fila inferior */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`text-xs font-mono ${
              precioEditado ? "text-amber-300 font-bold" : "text-slate-400"
            }`}
          >
            ${item.precioUnitario.toFixed(2)} c/u
            {precioEditado && (
              <span className="ml-1.5 text-[10px] bg-amber-500/15 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded font-bold">
                PREFERENCIAL
              </span>
            )}
          </span>

          <button
            onClick={() => onEditarPrecio(item.id, item.precioUnitario)}
            className="p-1 text-sky-400 hover:bg-sky-500/15 rounded-md opacity-75 hover:opacity-100 transition-all"
            title="Cambiar precio"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>

          {/* Badge stock */}
          {item.producto.stock <= item.cantidad ? (
            <span className="text-[10px] text-rose-400 font-bold bg-rose-500/12 px-2 py-0.5 rounded border border-rose-500/30 font-mono">
              Stock: {item.producto.stock}
            </span>
          ) : item.producto.stock < 10 ? (
            <span className="text-[10px] text-amber-300 font-bold bg-amber-500/12 px-2 py-0.5 rounded border border-amber-500/30 font-mono">
              Stock: {item.producto.stock}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400 bg-[#0A0A10] px-2 py-0.5 rounded border border-white/10 font-mono">
              Disp: {item.producto.stock}
            </span>
          )}
        </div>

        {/* Controles cantidad */}
        <div className="flex items-center bg-[#0A0A10] rounded-lg p-0.5 border border-white/10 ml-auto">
          <button
            onClick={() => onActualizarCantidad(item.id, -step)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="px-2 text-center text-xs font-bold text-slate-200 min-w-[32px] font-mono">
            {item.cantidad}
          </span>
          <button
            onClick={() => onActualizarCantidad(item.id, step)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
