import { useState } from "react";
import { PieChart as PieChartIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { Estadisticas } from "../types";
import { tooltipStyle } from "./ChartCard";
import { InfoHint } from "../../../../components/ui/InfoHint";

type DonutMetric = "ganancia" | "ventas";

interface FiscalDonutCardProps {
  estadisticas: Estadisticas;
  sufijo: string;
}

const SLICE_COLORS = {
  facturables: "#7c3aed", // Morado principal de marca
  noFacturables: "#cbd5e1", // Blanco/gris claro sobrio
};

function formatMoney(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function calcPct(part: number, total: number): string {
  if (total <= 0) return "0.0%";
  return `${((part / total) * 100).toFixed(1)}%`;
}

export function FiscalDonutCard({ estadisticas, sufijo }: FiscalDonutCardProps) {
  const [metric, setMetric] = useState<DonutMetric>("ganancia");

  const factVal =
    metric === "ganancia"
      ? Math.max(0, estadisticas.ganancia_facturables)
      : Math.max(0, estadisticas.ventas_facturables);
  const noFactVal =
    metric === "ganancia"
      ? Math.max(0, estadisticas.ganancia_no_facturables)
      : Math.max(0, estadisticas.ventas_no_facturables);

  const totalMetric =
    metric === "ganancia"
      ? estadisticas.ganancia_facturables + estadisticas.ganancia_no_facturables
      : estadisticas.ventas_facturables + estadisticas.ventas_no_facturables;

  const hasData = factVal + noFactVal > 0;

  const chartData = [
    { name: "Facturables", value: factVal, color: SLICE_COLORS.facturables },
    { name: "No Facturables", value: noFactVal, color: SLICE_COLORS.noFacturables },
  ];

  const rows = [
    {
      label: "Facturables",
      dotClass: "bg-violet-600",
      badgeClass: "bg-violet-500/12 border-violet-500/25 text-violet-200",
      ventas: estadisticas.ventas_facturables,
      costo: estadisticas.costo_facturables,
      ganancia: estadisticas.ganancia_facturables,
      participacion: calcPct(factVal, factVal + noFactVal),
      margen: calcPct(estadisticas.ganancia_facturables, estadisticas.ventas_facturables),
    },
    {
      label: "No Facturables",
      dotClass: "bg-slate-300",
      badgeClass: "bg-white/[0.06] border-white/10 text-slate-200",
      ventas: estadisticas.ventas_no_facturables,
      costo: estadisticas.costo_no_facturables,
      ganancia: estadisticas.ganancia_no_facturables,
      participacion: calcPct(noFactVal, factVal + noFactVal),
      margen: calcPct(
        estadisticas.ganancia_no_facturables,
        estadisticas.ventas_no_facturables,
      ),
    },
  ];

  return (
    <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0A0A10] border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center shrink-0">
            <PieChartIcon className="w-4 h-4 text-violet-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-white truncate">
                Facturables vs No Facturables
              </h2>
              <InfoHint
                title="Distribución Fiscal"
                text="Compara las ventas y ganancias de la fecha seleccionada entre productos facturables (con IVA) y no facturables. Siempre muestra el 100% del negocio y no cambia al mover las pestañas de abajo."
              />
            </div>
            <p className="text-slate-400 text-[11px] truncate">
              Distribución de {metric === "ganancia" ? "ganancia neta" : "ventas"} · {sufijo}
            </p>
          </div>
        </div>

        {/* Toggle Ganancia / Ventas */}
        <div className="bg-[#0E0E15] p-1 rounded-xl border border-white/10 inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMetric("ganancia")}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              metric === "ganancia"
                ? "bg-white text-[#0A0A10]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Ganancia
          </button>
          <button
            type="button"
            onClick={() => setMetric("ventas")}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              metric === "ventas"
                ? "bg-white text-[#0A0A10]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Ventas
          </button>
        </div>
      </div>

      {/* Body: Donut + Desglose comparativo */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center flex-1">
        {/* Dona */}
        <div className="md:col-span-5 lg:col-span-4 flex items-center justify-center">
          <div className="relative w-52 h-52">
            {/* Centro de la dona */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {metric === "ganancia" ? "Ganancia" : "Ventas"}
              </span>
              <span className="text-base sm:text-lg font-extrabold font-mono text-white tabular-nums mt-0.5 truncate max-w-full">
                {formatMoney(totalMetric)}
              </span>
            </div>

            {hasData ? (
              <div className="relative z-10 w-full h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperStyle={{ zIndex: 30, pointerEvents: "none" }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const entry = payload[0];
                        const val = Number(entry.value ?? 0);
                        const pct = calcPct(val, factVal + noFactVal);
                        const color = (entry.payload as { color?: string })?.color ?? "#7c3aed";
                        return (
                          <div
                            style={tooltipStyle}
                            className="px-3 py-2 flex items-center gap-2.5 shadow-xl"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div className="text-xs">
                              <p className="text-slate-300 font-semibold leading-tight">
                                {entry.name}
                              </p>
                              <p className="text-white font-mono font-bold tabular-nums mt-0.5">
                                {formatMoney(val)}{" "}
                                <span className="text-slate-400 font-normal">({pct})</span>
                              </p>
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-40 h-40 rounded-full border-[14px] border-white/[0.06] flex items-center justify-center" />
              </div>
            )}
          </div>
        </div>

        {/* Tarjetas comparativas */}
        <div className="md:col-span-7 lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {rows.map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#0A0A10] border border-white/[0.07] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`} />
                  <span className="text-xs font-bold uppercase tracking-wider text-white truncate">
                    {item.label}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border tabular-nums shrink-0 ${item.badgeClass}`}
                >
                  {item.participacion}
                </span>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                  {metric === "ganancia" ? "Ganancia Neta" : "Ventas Netas"}
                </p>
                <p className="text-xl font-extrabold font-mono text-white tabular-nums mt-0.5">
                  {formatMoney(metric === "ganancia" ? item.ganancia : item.ventas)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
                <div>
                  <p className="text-slate-500">
                    {metric === "ganancia" ? "Ventas" : "Ganancia"}
                  </p>
                  <p className="font-mono font-semibold text-slate-200 tabular-nums mt-0.5">
                    {formatMoney(metric === "ganancia" ? item.ventas : item.ganancia)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 flex items-center gap-1">
                    <span>Costo</span>
                    <InfoHint
                      title="Costo de compra"
                      text="Lo que te costó adquirir la mercancía vendida a tu proveedor."
                    />
                  </p>
                  <p className="font-mono font-semibold text-slate-300 tabular-nums mt-0.5">
                    {formatMoney(item.costo)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 flex items-center gap-1">
                    <span>Margen</span>
                    <InfoHint
                      title="Margen de ganancia"
                      text="Porcentaje de cada peso vendido que queda como ganancia libre (Ganancia ÷ Ventas × 100)."
                    />
                  </p>
                  <p className="font-mono font-semibold text-violet-300 tabular-nums mt-0.5">
                    {item.margen}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desglose compacto por método de pago */}
      {(() => {
        const metodos = [
          { label: "Efectivo", valor: estadisticas.pago_efectivo, barClass: "bg-violet-600", dotClass: "bg-violet-500" },
          { label: "Tarjeta", valor: estadisticas.pago_tarjeta, barClass: "bg-white", dotClass: "bg-white" },
          { label: "Transferencia", valor: estadisticas.pago_transferencia, barClass: "bg-slate-400", dotClass: "bg-slate-400" },
          ...(estadisticas.pago_otros > 0
            ? [{ label: "Otros", valor: estadisticas.pago_otros, barClass: "bg-slate-600", dotClass: "bg-slate-600" }]
            : []),
        ];
        const totalPagos = metodos.reduce((acc, m) => acc + Math.max(0, m.valor), 0);

        return (
          <div className="px-5 py-3.5 bg-[#0A0A10] border-t border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                <span>Métodos de Pago</span>
                <InfoHint
                  title="Métodos de Pago"
                  text="Total cobrado en caja en la fecha seleccionada, separado por forma de pago (Efectivo, Tarjeta o Transferencia)."
                />
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                {formatMoney(totalPagos)}
              </span>
            </div>

            {/* Barra horizontal segmentada */}
            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5">
              {totalPagos > 0 &&
                metodos.map((m) =>
                  m.valor > 0 ? (
                    <div
                      key={m.label}
                      className={`h-full ${m.barClass} transition-all duration-300`}
                      style={{ width: `${(m.valor / totalPagos) * 100}%` }}
                      title={`${m.label}: ${formatMoney(m.valor)}`}
                    />
                  ) : null,
                )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
              {metodos.map((m) => (
                <div key={m.label} className="inline-flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${m.dotClass}`} />
                  <span className="text-slate-400">{m.label}:</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatMoney(m.valor)}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    ({calcPct(m.valor, totalPagos)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

