import { ElementType } from "react";

interface StatCardProps {
  label: string;
  value: string;
  change: string;
  icon: ElementType;
  accent?: "purple" | "white" | "emerald" | "rose" | "sky" | "amber";
}

const ACCENT_STYLES: Record<
  NonNullable<StatCardProps["accent"]>,
  { iconBox: string; iconColor: string; pill: string }
> = {
  purple: {
    iconBox: "bg-violet-500/15 border-violet-500/30",
    iconColor: "text-violet-400",
    pill: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  white: {
    iconBox: "bg-white/[0.06] border-white/10",
    iconColor: "text-white",
    pill: "bg-white/[0.06] text-slate-200 border-white/10",
  },
  emerald: {
    iconBox: "bg-emerald-500/12 border-emerald-500/30",
    iconColor: "text-emerald-400",
    pill: "bg-emerald-500/12 text-emerald-300 border-emerald-500/30",
  },
  rose: {
    iconBox: "bg-rose-500/12 border-rose-500/30",
    iconColor: "text-rose-400",
    pill: "bg-rose-500/12 text-rose-300 border-rose-500/30",
  },
  sky: {
    iconBox: "bg-sky-500/12 border-sky-500/30",
    iconColor: "text-sky-400",
    pill: "bg-sky-500/12 text-sky-300 border-sky-500/30",
  },
  amber: {
    iconBox: "bg-amber-500/12 border-amber-500/30",
    iconColor: "text-amber-400",
    pill: "bg-amber-500/12 text-amber-300 border-amber-500/30",
  },
};

export function StatCard({
  label,
  value,
  change,
  icon: Icon,
  accent = "purple",
}: StatCardProps) {
  const styles = ACCENT_STYLES[accent];

  return (
    <div className="bg-[#0E0E15] hover:bg-[#14141E] border border-white/[0.08] hover:border-white/[0.14] px-4 py-3 rounded-2xl transition-all duration-200 flex items-center gap-3.5 min-w-0">
      <div
        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconBox}`}
      >
        <Icon className={`w-5 h-5 ${styles.iconColor}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-slate-400 text-[11px] font-bold truncate uppercase tracking-wider">
            {label}
          </p>
          <span
            className={`hidden sm:inline-flex shrink-0 text-[9px] px-1.5 py-px rounded border font-bold uppercase tracking-wider ${styles.pill}`}
          >
            {change}
          </span>
        </div>
        <p className="text-xl xl:text-2xl font-extrabold text-white tracking-tight tabular-nums truncate leading-tight mt-0.5">
          {value}
        </p>
      </div>
    </div>
  );
}
