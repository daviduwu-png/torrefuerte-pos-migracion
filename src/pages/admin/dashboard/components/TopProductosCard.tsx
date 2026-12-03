import { Award, Package } from "lucide-react";
import type { TopProductoItem } from "../types";
import { InfoHint } from "../../../../components/ui/InfoHint";

interface TopProductosCardProps {
  items: TopProductoItem[];
  sufijo: string;
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TopProductosCard({ items, sufijo }: TopProductosCardProps) {
  const maxVentas = items.reduce((max, i) => Math.max(max, i.ventas), 0);

  return (
    <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0A0A10] border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4 text-violet-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-white truncate">
                Top 5 Más Vendidos
              </h2>
              <InfoHint
                title="Top 5 Más Vendidos"
                text="Los 5 artículos que más dinero generaron en la fecha seleccionada. El monto en blanco es la venta y el monto en morado (+$...) es su ganancia neta."
              />
            </div>
            <p className="text-slate-400 text-[11px] truncate">
              Mayor ingreso · {sufijo}
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            Venta
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
            Ganancia
          </span>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-center">
        {items.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-2 text-slate-500">
            <Package className="w-8 h-8 opacity-30" />
            <p className="text-xs">Sin ventas registradas en esta fecha</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const barPct = maxVentas > 0 ? Math.max(6, (item.ventas / maxVentas) * 100) : 0;
              return (
                <div
                  key={`${item.producto_id}-${idx}`}
                  className="rounded-xl bg-[#0A0A10] border border-white/[0.06] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg font-mono text-[11px] font-bold flex items-center justify-center shrink-0 border ${
                          idx === 0
                            ? "bg-violet-600 text-white border-violet-500/40"
                            : "bg-white/[0.05] text-slate-300 border-white/10"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate" title={item.nombre}>
                          {item.nombre}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          {item.codigo_interno && (
                            <span className="font-mono text-slate-300">
                              {item.codigo_interno}
                            </span>
                          )}
                          <span className="tabular-nums">
                            {item.unidades.toLocaleString("en-US")} uds.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-bold text-white tabular-nums leading-tight">
                        {formatMoney(item.ventas)}
                      </p>
                      <p className="text-xs font-mono text-violet-300 tabular-nums mt-0.5 leading-tight">
                        +{formatMoney(item.ganancia)}
                      </p>
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? "bg-violet-500" : "bg-slate-400/70"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

