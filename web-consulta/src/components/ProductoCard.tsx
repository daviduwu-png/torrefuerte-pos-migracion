import { Barcode, Clock } from "lucide-react";
import { formatActualizadoHace } from "../api";
import type { CatalogoProducto } from "../types";

interface ProductoCardProps {
  producto: CatalogoProducto;
}

export default function ProductoCard({ producto }: ProductoCardProps) {
  const stockBadgeClass =
    producto.stock <= 0
      ? "text-rose-400 border-rose-500/30 bg-rose-500/15"
      : producto.stock <= 5
        ? "text-amber-400 border-amber-500/30 bg-amber-500/15"
        : "text-emerald-400 border-emerald-500/30 bg-emerald-500/15";

  const formatMoney = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  return (
    <article className="glass-card rounded-2xl p-4 flex flex-col gap-3 text-left min-w-0 overflow-hidden">
      {/* Nombre y marca */}
      <div className="min-w-0">
        <h3 className="text-base font-bold text-white leading-snug break-words">
          {producto.nombre}
        </h3>
        {producto.marca && (
          <p className="text-xs font-medium text-slate-400 mt-0.5 uppercase tracking-wide">
            {producto.marca}
          </p>
        )}
      </div>

      {/* Etiquetas: código interno, unidad y stock */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {producto.codigo_interno && (
          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300">
            {producto.codigo_interno}
          </span>
        )}
        <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 uppercase">
          {producto.tipo_medida || "UNIDAD"}
        </span>
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded-lg border tabular-nums ${stockBadgeClass}`}
        >
          STOCK: {producto.stock}
        </span>
      </div>

      {/* Precios públicos (nunca costo de compra) */}
      <div className="flex flex-wrap gap-2">
        <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-emerald-500/25">
          <span className="text-xs text-slate-400 font-medium">Público:</span>
          <span className="text-lg font-black text-emerald-400 tabular-nums">
            ${formatMoney(producto.precio_venta)}
          </span>
        </div>

        {(producto.precio_mayoreo ?? 0) > 0 && (
          <div className="flex items-center gap-2 bg-[#0A0A10] px-3 py-2 rounded-xl border border-sky-500/25">
            <span className="text-xs text-slate-400 font-medium">Mayoreo:</span>
            <span className="text-lg font-black text-sky-400 tabular-nums">
              ${formatMoney(producto.precio_mayoreo!)}
            </span>
          </div>
        )}
      </div>

      {/* Pie: código de barras + indicador de frescura */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-slate-400">
        {producto.codigo_barras ? (
          <span className="inline-flex items-center gap-1 font-mono truncate">
            <Barcode size={13} className="text-slate-500 shrink-0" />
            {producto.codigo_barras}
          </span>
        ) : (
          <span />
        )}
        <span className="inline-flex items-center gap-1 shrink-0 text-slate-400">
          <Clock size={12} className="text-violet-400/80 shrink-0" />
          {formatActualizadoHace(producto.actualizado_en)}
        </span>
      </div>
    </article>
  );
}

