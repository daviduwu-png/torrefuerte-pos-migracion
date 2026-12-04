import { useEffect, useState } from "react";
import { X, Edit, Plus, Minus } from "lucide-react";
import { CarritoItem } from "../types";
import { esUnidadDecimal } from "../hooks/useCarrito";

interface CarritoItemRowProps {
  item: CarritoItem;
  onEliminar: (id: number) => void;
  onActualizarCantidad: (id: number, delta: number) => void;
  onEstablecerCantidad: (id: number, cantidad: number) => void;
  onEditarPrecio: (id: number, precioActual: number) => void;
}

export function CarritoItemRow({
  item,
  onEliminar,
  onActualizarCantidad,
  onEstablecerCantidad,
  onEditarPrecio,
}: CarritoItemRowProps) {
  const esDecimal = esUnidadDecimal(item.producto.tipo_medida);
  const step = esDecimal ? 0.25 : 1;
  const [draftCantidad, setDraftCantidad] = useState(String(item.cantidad));

  useEffect(() => {
    setDraftCantidad(String(item.cantidad));
  }, [item.cantidad]);

  const confirmarCantidad = () => {
    const parsed = parseFloat(draftCantidad.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) {
      onEstablecerCantidad(item.id, parsed);
    } else {
      setDraftCantidad(String(item.cantidad));
    }
  };

  return (
    <div className="glass-card p-3 sm:p-3.5 rounded-xl flex flex-col gap-2.5 group relative">
      {/* Fila Superior: Cantidad, Nombre, Subtotal y Eliminar */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
          <div className="px-2 h-7 shrink-0 rounded-lg bg-violet-500/15 flex items-center justify-center text-violet-200 font-bold text-xs font-mono border border-violet-500/30 min-w-[34px] tabular-nums">
            {item.cantidad}
            {esDecimal ? "" : "x"}
          </div>
          <div className="flex flex-col min-w-0">
            <h4 className="font-bold text-white text-sm leading-snug line-clamp-2 break-words">
              {item.producto.nombre}
            </h4>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#0A0A10] border border-white/10 text-slate-300">
                Cód: {item.producto.codigo_interno || item.producto.id}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 text-slate-400 uppercase">
                {item.producto.tipo_medida || "UNIDAD"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <p className="font-black text-base text-white tabular-nums text-right">
            $
            {(item.producto.precio_venta * item.cantidad).toLocaleString(
              "en-US",
              { minimumFractionDigits: 2, maximumFractionDigits: 2 },
            )}
          </p>
          <button
            type="button"
            onClick={() => onEliminar(item.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors opacity-75 sm:opacity-50 group-hover:opacity-100"
            title="Eliminar producto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Fila Inferior: Precio Unitario, Stock y Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-mono text-slate-300 tabular-nums">
            ${item.producto.precio_venta.toFixed(2)} c/u
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditarPrecio(item.id, item.producto.precio_venta);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-violet-300 bg-violet-500/12 hover:bg-violet-500/20 border border-violet-500/25 rounded-md transition-colors"
            title="Cambiar Precio (Preferencial)"
          >
            <Edit className="w-3 h-3" />
            <span className="hidden sm:inline">Precio</span>
          </button>

          {item.producto.stock <= item.cantidad ? (
            <span
              className="text-[10px] text-rose-300 font-bold bg-rose-500/12 px-2 py-0.5 rounded-md border border-rose-500/30 font-mono tabular-nums"
              title="¡La cantidad pedida iguala o supera el stock actual!"
            >
              Stock: {item.producto.stock}
            </span>
          ) : item.producto.stock < 10 ? (
            <span className="text-[10px] text-amber-300 font-bold bg-amber-500/12 px-2 py-0.5 rounded-md border border-amber-500/30 font-mono tabular-nums">
              Stock: {item.producto.stock}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400 font-bold bg-[#0A0A10] px-2 py-0.5 rounded-md border border-white/[0.08] font-mono tabular-nums">
              Disp: {item.producto.stock}
            </span>
          )}
        </div>

        {/* Controles de cantidad */}
        <div className="flex items-center bg-[#0A0A10] rounded-lg p-0.5 border border-white/10 ml-auto">
          <button
            type="button"
            onClick={() => onActualizarCantidad(item.id, -step)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.08] text-slate-300 hover:text-white transition-colors"
            title={esDecimal ? "Restar 0.25" : "Restar 1"}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            inputMode={esDecimal ? "decimal" : "numeric"}
            value={draftCantidad}
            onChange={(e) => {
              const raw = e.target.value;
              const regex = esDecimal ? /^[0-9]*[.,]?[0-9]*$/ : /^[0-9]*$/;
              if (regex.test(raw)) {
                setDraftCantidad(raw);
              }
            }}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={confirmarCantidad}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                confirmarCantidad();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setDraftCantidad(String(item.cantidad));
                e.currentTarget.blur();
              }
            }}
            aria-label={`Cantidad de ${item.producto.nombre}`}
            title="Haz clic para escribir cantidad directa"
            className="w-12 px-1 text-center text-xs font-bold text-white bg-transparent rounded-md font-mono tabular-nums outline-none focus:bg-white/[0.08] focus:ring-1 focus:ring-violet-500/50 transition-colors"
          />
          <button
            type="button"
            onClick={() => onActualizarCantidad(item.id, step)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-violet-500/25 text-slate-300 hover:text-violet-200 transition-colors"
            title={esDecimal ? "Sumar 0.25" : "Sumar 1"}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
