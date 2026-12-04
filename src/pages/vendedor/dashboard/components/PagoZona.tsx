import {
  Banknote,
  CreditCard,
  ArrowRightLeft,
  Printer,
  Loader2,
} from "lucide-react";
import { MetodoPago } from "../types";

interface PagoZonaProps {
  metodoPago: MetodoPago;
  dineroRecibido: string;
  total: number;
  procesando: boolean;
  carritoVacio: boolean;
  onMetodoPagoChange: (metodo: MetodoPago) => void;
  onDineroRecibidoChange: (value: string) => void;
  onProcesarVenta: () => void;
}

const METODOS: {
  value: MetodoPago;
  label: string;
  Icon: React.ElementType;
}[] = [
  {
    value: "Efectivo",
    label: "Efectivo",
    Icon: Banknote,
  },
  {
    value: "Tarjeta",
    label: "Tarjeta",
    Icon: CreditCard,
  },
  {
    value: "Transferencia",
    label: "Transf.",
    Icon: ArrowRightLeft,
  },
];

export function PagoZona({
  metodoPago,
  dineroRecibido,
  total,
  procesando,
  carritoVacio,
  onMetodoPagoChange,
  onDineroRecibidoChange,
  onProcesarVenta,
}: PagoZonaProps) {
  const formatDisplay = (val: string) => {
    if (!val) return "";
    const [intPart, decPart] = val.split(".");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
  };

  const handleDineroChange = (val: string) => {
    let rawValue = val.replace(/[^0-9.]/g, "");
    const parts = rawValue.split(".");
    if (parts.length > 2) {
      rawValue = parts[0] + "." + parts.slice(1).join("");
    }
    onDineroRecibidoChange(rawValue);
  };

  const recibidoNum = parseFloat(dineroRecibido) || 0;
  const diferencia = recibidoNum - total;
  const mostrarCambio =
    metodoPago === "Efectivo" && total > 0 && dineroRecibido.trim() !== "";
  const billetesRapidos = [50, 100, 200, 500, 1000]
    .filter((b) => b > total)
    .slice(0, 2);
  const totalExactoStr =
    total > 0 ? String(Math.round(total * 100) / 100) : "";

  return (
    <div className="p-3.5 sm:p-4 border-t border-white/[0.08] bg-[#0A0A10] z-20 shrink-0 space-y-3">
      {/* Nivel 1: Selector de Método + Monto Recibido */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-6 xl:col-span-5">
          <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">
            Método de Pago
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-[#14141E] p-1 rounded-xl border border-white/[0.08]">
            {METODOS.map(({ value, label, Icon }) => {
              const active = metodoPago === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onMetodoPagoChange(value)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-bold transition-colors ${
                    active
                      ? "bg-white text-[#0A0A10] border-white"
                      : "bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-6 xl:col-span-7 min-w-0">
          {metodoPago === "Efectivo" ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Dinero Recibido
                </label>
                {mostrarCambio && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md border tabular-nums ${
                      diferencia >= 0
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    }`}
                  >
                    {diferencia >= 0
                      ? `Cambio: $${diferencia.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : `Faltan: $${Math.abs(diferencia).toLocaleString(
                          "en-US",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          },
                        )}`}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 bg-[#14141E] border border-white/10 rounded-xl px-3 h-[42px] focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 transition-all group">
                <span className="text-slate-400 font-bold text-base group-focus-within:text-violet-400 transition-colors shrink-0">
                  $
                </span>
                <input
                  type="text"
                  value={formatDisplay(dineroRecibido)}
                  onChange={(e) => handleDineroChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !procesando && !carritoVacio) {
                      onProcesarVenta();
                    }
                  }}
                  placeholder="0.00"
                  className="flex-1 min-w-[70px] bg-transparent text-lg font-bold tabular-nums outline-none text-white"
                />
                {total > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDineroRecibidoChange(totalExactoStr)}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-500/30 transition-colors tabular-nums"
                    >
                      Exacto
                    </button>
                    {billetesRapidos.map((billete) => (
                      <button
                        key={billete}
                        type="button"
                        onClick={() => onDineroRecibidoChange(String(billete))}
                        className="hidden sm:inline-flex px-2 py-1 rounded-lg text-[11px] font-bold font-mono bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white border border-white/10 transition-colors tabular-nums"
                      >
                        ${billete.toLocaleString("en-US")}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="h-[42px] flex items-center justify-between text-slate-400 text-xs bg-[#14141E] border border-white/[0.08] rounded-xl px-3.5">
              <span>Cobro exacto por {metodoPago.toLowerCase()}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300 bg-violet-500/15 border border-violet-500/25 px-2 py-0.5 rounded-md">
                Auto-Ref
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Nivel 2: Total a Pagar + Acción Principal Cobrar */}
      <div className="pt-2.5 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline justify-between sm:justify-start gap-3">
          <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider">
            Total a Pagar
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-lg text-violet-300 font-bold">$</span>
            <p className="text-3xl sm:text-4xl font-black text-white tracking-tight tabular-nums leading-none">
              {total.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onProcesarVenta}
          disabled={procesando || carritoVacio}
          title="Cobrar Ticket (F9 o Ctrl+Enter)"
          className="w-full sm:w-auto px-6 h-12 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white rounded-xl font-bold text-sm sm:text-base disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2.5 border border-violet-400/30 shrink-0"
        >
          {procesando ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Printer className="w-5 h-5" />
          )}
          <span>COBRAR TICKET</span>
          <kbd className="hidden md:inline-block text-[10px] font-mono bg-black/30 px-1.5 py-0.5 rounded border border-white/15 text-violet-100">
            F9
          </kbd>
        </button>
      </div>
    </div>
  );
}
