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

export const tooltipStyle = {
  backgroundColor: "#0A0A10",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "12px",
  color: "#ffffff",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums" as const,
  boxShadow: "0 12px 28px -6px rgba(0, 0, 0, 0.75)",
};

interface ChartCardProps {
  title: string;
  subtitle: string;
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
  icon: Icon,
  iconColor,
  iconBg,
  data,
  type,
  chartColor,
  xAxisAngle = 0,
}: ChartCardProps) {
  return (
    <div className="bg-[#0E0E15] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col min-w-0">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0A0A10] border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl border border-white/[0.10] ${iconBg} flex items-center justify-center shrink-0`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">{title}</h2>
            <p className="text-slate-400 text-[11px] truncate">{subtitle}</p>
          </div>
        </div>
      </div>

      <div className="p-5 flex-1 min-h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          {type === "line" ? (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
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
                tickFormatter={(val) => `$${val.toLocaleString("en-US")}`}
                width={66}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(val: number | undefined) => [
                  `$${(val ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  "Ventas",
                ]}
              />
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
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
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
                tickFormatter={(val) => `$${val.toLocaleString("en-US")}`}
                width={66}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "rgba(139, 92, 246, 0.1)" }}
                formatter={(val: number | undefined) => [
                  `$${(val ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  "Ventas",
                ]}
              />
              <Bar dataKey="ventas" fill={chartColor} radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
