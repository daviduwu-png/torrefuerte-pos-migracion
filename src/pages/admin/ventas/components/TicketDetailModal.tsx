import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  FileText,
  Loader2,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  Wallet,
  X,
} from "lucide-react";
import type { TicketConProductos, TicketProducto } from "../../../../api/types";
import { formatFechaHoraCorta } from "../../../../utils/dateFormat";

export function getMetodoPagoBadge(metodo?: string): string {
  const normalized = (metodo || "").toLowerCase();
  if (normalized.includes("efectivo")) {
    return "bg-emerald-500/12 border-emerald-500/30 text-emerald-300";
  }
  if (
    normalized.includes("tarjeta") ||
    normalized.includes("débito") ||
    normalized.includes("debito") ||
    normalized.includes("crédito") ||
    normalized.includes("credito")
  ) {
    return "bg-sky-500/12 border-sky-500/30 text-sky-300";
  }
  if (normalized.includes("transferencia") || normalized.includes("spei")) {
    return "bg-violet-500/15 border-violet-500/30 text-violet-300";
  }
  return "bg-white/[0.05] border-white/10 text-slate-300";
}

function formatMoney(amount: number): string {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

interface TicketDetailModalProps {
  ticketData: TicketConProductos;
  loadingPrint: boolean;
  onClose: () => void;
  onReimprimir: () => void;
  onDevolucion: (producto: TicketProducto, ticketId: number) => void;
}

export default function TicketDetailModal({
  ticketData,
  loadingPrint,
  onClose,
  onReimprimir,
  onDevolucion,
}: TicketDetailModalProps) {
  const [copiedFolio, setCopiedFolio] = useState(false);
  const { ticket, productos } = ticketData;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".swal2-container")) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const { totalDevuelto, originalTotal, totalUnidades } = useMemo(() => {
    let devueltoMonto = 0;
    let unidades = 0;
    for (const p of productos) {
      const dev = p.devuelto || 0;
      devueltoMonto += dev * p.precio_unitario;
      unidades += p.cantidad + dev;
    }
    return {
      totalDevuelto: devueltoMonto,
      originalTotal: ticket.total + devueltoMonto,
      totalUnidades: unidades,
    };
  }, [productos, ticket.total]);

  const addressLines = [
    ticket.direccion_local,
    ticket.direccion_local_2,
    ticket.direccion_local_3,
  ].filter((line) => Boolean(line && line.trim()));

  const handleCopyFolio = async () => {
    if (!ticket.folio_fiscal) return;
    try {
      await navigator.clipboard.writeText(ticket.folio_fiscal);
      setCopiedFolio(true);
      window.setTimeout(() => setCopiedFolio(false), 1800);
    } catch {
      // Clipboard no disponible
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[900] flex items-center justify-center p-3 sm:p-5 bg-black/80"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle del ticket #${ticket.id}`}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0E0E15] border border-white/12 shadow-2xl overflow-hidden relative"
      >
        {/* Contorno superior de acento */}
        <div className="h-1 w-full bg-violet-600/85 shrink-0" />
        {/* Header fijo */}
        <div className="px-5 py-4 bg-[#0A0A10] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center text-violet-300 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold tracking-wide uppercase text-white truncate">
                  {ticket.nombre_local || "Torre Fuerte"}
                </h2>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 shrink-0">
                  #{ticket.id}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {formatFechaHoraCorta(ticket.fecha)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onReimprimir}
              disabled={loadingPrint}
              title="Reimprimir ticket"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold border border-violet-500/30 transition-colors"
            >
              {loadingPrint ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Reimprimir</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Cerrar (Esc)"
              aria-label="Cerrar detalle de ticket"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-5">
          {/* Datos fiscales y de comprobante */}
          <div className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 text-xs text-slate-400">
              {ticket.rfc && (
                <p className="font-mono text-[11px] font-semibold text-slate-300">
                  RFC: <span className="text-white">{ticket.rfc}</span>
                </p>
              )}
              {addressLines.length > 0 && (
                <div className="flex items-start gap-1.5 text-slate-400 leading-relaxed">
                  <MapPin className="w-3.5 h-3.5 text-violet-400/80 shrink-0 mt-0.5" />
                  <p className="break-words">{addressLines.join(" · ")}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFolio}
                title="Copiar folio fiscal"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-violet-500/15 border border-white/10 hover:border-violet-500/35 text-[11px] font-mono text-slate-300 hover:text-violet-200 transition-colors"
              >
                <span className="text-slate-500">Folio:</span>
                <span className="font-bold text-white">{ticket.folio_fiscal}</span>
                {copiedFolio ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${getMetodoPagoBadge(
                  ticket.metodo_pago,
                )}`}
              >
                <Wallet className="w-3 h-3" />
                {ticket.metodo_pago}
              </span>
            </div>
          </div>

          {/* Lista de productos */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Package className="w-3.5 h-3.5 text-violet-400" />
                <span>Artículos</span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {productos.length}{" "}
                {productos.length === 1 ? "producto" : "productos"} ·{" "}
                <span className="text-slate-200 font-semibold">
                  {totalUnidades} {totalUnidades === 1 ? "ud." : "uds."}
                </span>
              </span>
            </div>

            <div className="space-y-2">
              {productos.map((p, idx) => {
                const devuelto = p.devuelto || 0;
                const originalQty = p.cantidad + devuelto;
                const originalSubtotal = originalQty * p.precio_unitario;
                const fullyReturned = p.cantidad <= 0;

                return (
                  <div
                    key={`${p.producto_id}-${idx}`}
                    className={`rounded-xl p-3.5 border transition-colors ${
                      fullyReturned
                        ? "bg-[#111119]/70 border-white/[0.05] opacity-75"
                        : "bg-[#14141E] border-white/[0.08] hover:border-violet-500/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {/* Izquierda: cantidad + nombre + código + precio unitario */}
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-200 font-mono text-xs font-extrabold tabular-nums shrink-0 mt-0.5">
                          {originalQty}x
                        </span>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold leading-snug break-words ${
                              fullyReturned
                                ? "text-slate-400 line-through"
                                : "text-white"
                            }`}
                          >
                            {p.nombre}
                          </p>

                          <div className="flex items-center flex-wrap gap-2 mt-1.5">
                            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-300">
                              {p.codigo_interno ?? p.producto_id}
                            </span>

                            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                              ${formatMoney(p.precio_unitario)} c/u
                            </span>

                            {devuelto > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-semibold text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                                <RotateCcw className="w-3 h-3" />
                                {devuelto} devuelto{devuelto === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Derecha: subtotal + acción devolver */}
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span
                          className={`font-mono text-sm sm:text-base font-bold tabular-nums ${
                            fullyReturned
                              ? "text-slate-500 line-through"
                              : "text-white"
                          }`}
                        >
                          ${formatMoney(originalSubtotal)}
                        </span>

                        {!fullyReturned ? (
                          <button
                            type="button"
                            onClick={() => onDevolucion(p, ticket.id)}
                            title="Devolver artículo"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/15 text-slate-300 hover:text-rose-300 border border-white/10 hover:border-rose-500/35 text-[11px] font-semibold transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Devolver</span>
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300/80 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-md">
                            Devuelto
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer fijo: Totales y desglose de pago */}
        <div className="px-5 py-4 bg-[#0A0A10] border-t border-dashed border-white/15 shrink-0 space-y-3">
          {totalDevuelto > 0 && (
            <div className="space-y-1 pb-2 border-b border-white/[0.07] text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Subtotal original</span>
                <span className="font-mono tabular-nums">
                  ${formatMoney(originalTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-rose-400 font-semibold">
                <span>Devoluciones</span>
                <span className="font-mono tabular-nums">
                  -${formatMoney(totalDevuelto)}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Total Neto
            </span>
            <span className="text-2xl sm:text-3xl font-bold font-mono text-white tabular-nums tracking-tight">
              ${formatMoney(ticket.total)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-[#14141E] border border-white/[0.06] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Método
              </p>
              <p className="text-xs font-semibold text-slate-200 truncate mt-0.5">
                {ticket.metodo_pago}
              </p>
            </div>
            <div className="rounded-xl bg-[#14141E] border border-white/[0.06] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Recibido
              </p>
              <p className="text-xs font-mono font-semibold text-slate-200 tabular-nums mt-0.5">
                ${formatMoney(ticket.dinero_recibido)}
              </p>
            </div>
            <div className="rounded-xl bg-[#14141E] border border-white/[0.06] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Cambio
              </p>
              <p className="text-xs font-mono font-semibold text-slate-200 tabular-nums mt-0.5">
                ${formatMoney(ticket.cambio)}
              </p>
            </div>
          </div>

          <p className="text-center text-[10px] tracking-[0.2em] uppercase text-slate-600 pt-1">
            *** Gracias por su compra ***
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
