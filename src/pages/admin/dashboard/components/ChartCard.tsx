import { ElementType } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ChartData } from "../types";
import { InfoHint } from "../../../../components/ui/InfoHint";

export const tooltipStyle = {
  backgroundColor: "#0A0A10",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "12px",
  color: "#ffffff",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums" as const,
};

const formatCurrencyTick = (val: number) => `$${val.toLocaleString("en-US")}`;
const formatTooltipValue = (val: number | undefined): [string, string] => [
  `$${(val ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`,
  "Ventas",
];

interface ChartCardProps {
  title: string;
  subtitle: string;
  helpText?: string;
  icon: ElementType;
  iconColor: string;
  iconBg: string;
  data: ChartData[];
  type: "line" | "bar";
  chartColor: string;
  xAxisAngle?: number;
}

export function ChartCard({
  title,
  subtitle,
  helpText,
  icon: Icon,
  iconColor,
  iconBg,
  data,
  type,
  chartColor,
  xAxisAngle = 0,
}: ChartCardProps) {
  const totalPeriodo = data.reduce((acc, item) => acc + (item.ventas || 0), 0);
  const sharedAxes = (
    <>
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="rgba(255,255,255,0.06)"
        vertical={false}
      />
      <XAxis
        dataKey="name"
        stroke="#7a7a8c"
        tickLine={false}
        axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
        style={{ fontSize: "11px" }}
        tickMargin={8}
        angle={xAxisAngle}
        textAnchor={xAxisAngle !== 0 ? "end" : "middle"}
        height={xAxisAngle !== 0 ? 42 : 30}
      />
      <YAxis
        stroke="#7a7a8c"
        tickLine={false}
        axisLine={false}
        style={{ fontSize: "11px", fontVariantNumeric: "tabular-nums" }}
        tickFormatter={formatCurrencyTick}
        width={66}
      />
    </>
  );

  return (
    <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col min-w-0">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0A0A10] border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl border border-white/[0.10] ${iconBg} flex items-center justify-center shrink-0`}
          >
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-white truncate">{title}</h2>
              {helpText && <InfoHint title={title} text={helpText} />}
            </div>
            <p className="text-slate-400 text-[11px] truncate">{subtitle}</p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
            Acumulado
          </p>
          <p className="text-xs font-mono font-bold text-white tabular-nums">
            $
            {totalPeriodo.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>

      <div className="p-5 flex-1 min-h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          {type === "line" ? (
            <LineChart data={data}>
              {sharedAxes}
              <Tooltip contentStyle={tooltipStyle} formatter={formatTooltipValue} />
              <Line
                type="monotone"
                dataKey="ventas"
                stroke={chartColor}
                strokeWidth={2.5}
                dot={{ fill: "#0E0E15", stroke: chartColor, strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, fill: chartColor, stroke: "#ffffff", strokeWidth: 2 }}
              />
            </LineChart>
          ) : (
            <BarChart data={data}>
              {sharedAxes}
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "rgba(139, 92, 246, 0.1)" }}
                formatter={formatTooltipValue}
              />
              <Bar
                dataKey="ventas"
                fill={chartColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
