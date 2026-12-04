import { useState } from "react";
import {
  AlertTriangle,
  Barcode,
  Boxes,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Hash,
  Layers,
  Tag,
  XCircle,
} from "lucide-react";
import { formatActualizadoHace } from "../api";
import type { CatalogoProducto } from "../types";

interface ProductoCardProps {
  producto: CatalogoProducto;
}

export default function ProductoCard({ producto }: ProductoCardProps) {
  const [copied, setCopied] = useState(false);

  const isOutOfStock = producto.stock <= 0;
  const isLowStock = producto.stock > 0 && producto.stock <= 5;
  const formattedStock = Number.isInteger(producto.stock)
    ? String(producto.stock)
    : Number(producto.stock.toFixed(3)).toString();

  const stockBadgeClass = isOutOfStock
    ? "text-rose-300 border-rose-500/30 bg-rose-500/15"
    : isLowStock
      ? "text-violet-200 border-violet-500/35 bg-violet-500/15"
      : "text-slate-200 border-white/10 bg-white/[0.06]";

  const StockIcon = isOutOfStock ? XCircle : isLowStock ? AlertTriangle : CheckCircle2;

  const formatMoney = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const hasMayoreo = (producto.precio_mayoreo ?? 0) > 0;

  async function handleCopyBarcode() {
    if (!producto.codigo_barras) return;
    try {
      await navigator.clipboard.writeText(producto.codigo_barras);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard no disponible en contexto inseguro
    }
  }

  return (
    <article className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 text-left min-w-0 h-full overflow-hidden transition-colors hover:border-violet-500/35 hover:bg-[#12121B]">
      <div className="flex flex-col gap-3 min-w-0">
        {/* Nombre y marca */}
        <div className="min-w-0">
          <h3 className="text-[15px] sm:text-base font-bold text-white leading-snug break-words">
            {producto.nombre}
          </h3>
          {producto.marca && (
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 mt-1 uppercase tracking-wider">
              <Tag size={11} className="text-slate-500 shrink-0" />
              <span className="truncate">{producto.marca}</span>
            </p>
          )}
        </div>

        {/* Etiquetas: código interno, unidad y stock */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {producto.codigo_interno && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/10 text-slate-200">
              <Hash size={11} className="shrink-0 text-slate-400" />
              {producto.codigo_interno}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/25 text-violet-300 uppercase">
            <Layers size={11} className="shrink-0 opacity-80" />
            {producto.tipo_medida || "UNIDAD"}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border tabular-nums ${stockBadgeClass}`}
          >
            <StockIcon size={12} className="shrink-0" />
            <span>
              {isOutOfStock ? "AGOTADO" : `STOCK: ${formattedStock}`}
            </span>
          </span>
        </div>

        {/* Precios públicos (nunca costo de compra) */}
        <div className={`grid gap-2 ${hasMayoreo ? "grid-cols-2" : "grid-cols-1"}`}>
          <div className="flex flex-col justify-center bg-[#0A0A10] px-3 py-2.5 rounded-xl border border-white/10 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Público
            </span>
            <span className="text-xl font-mono font-extrabold text-white tabular-nums leading-tight truncate mt-0.5">
              ${formatMoney(producto.precio_venta)}
            </span>
          </div>

          {hasMayoreo && (
            <div className="flex flex-col justify-center bg-violet-500/[0.07] px-3 py-2.5 rounded-xl border border-violet-500/30 min-w-0">
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-violet-300/80 font-semibold">
                <Boxes size={10} className="text-violet-400 shrink-0" />
                Mayoreo
              </span>
              <span className="text-xl font-mono font-extrabold text-violet-300 tabular-nums leading-tight truncate mt-0.5">
                ${formatMoney(producto.precio_mayoreo!)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Pie: código de barras + indicador de frescura */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06] text-[11px] text-slate-400 min-w-0">
        {producto.codigo_barras ? (
          <button
            type="button"
            onClick={handleCopyBarcode}
            title="Copiar código de barras"
            className="inline-flex items-center gap-1.5 font-mono text-slate-300 hover:text-white min-w-0 transition-colors group"
          >
            <Barcode size={14} className="text-slate-500 group-hover:text-violet-400 shrink-0 transition-colors" />
            <span className="truncate">{producto.codigo_barras}</span>
            {copied ? (
              <Check size={12} className="text-violet-300 shrink-0" />
            ) : (
              <Copy size={11} className="text-slate-600 group-hover:text-slate-300 shrink-0" />
            )}
          </button>
        ) : (
          <span className="text-slate-600 italic">Sin código de barras</span>
        )}
        <span className="inline-flex items-center gap-1 shrink-0 text-slate-400">
          <Clock size={12} className="text-violet-400/80 shrink-0" />
          <span className="whitespace-nowrap">{formatActualizadoHace(producto.actualizado_en)}</span>
        </span>
      </div>
    </article>
  );
}
