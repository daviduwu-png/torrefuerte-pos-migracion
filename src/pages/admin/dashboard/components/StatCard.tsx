import { ElementType } from "react";
import { InfoHint } from "../../../../components/ui/InfoHint";

interface StatCardProps {
  label: string;
  value: string;
  change: string;
  icon: ElementType;
  accent?: "purple" | "white" | "emerald" | "rose" | "sky" | "amber";
  helpText?: string;
}

const ACCENT_STYLES: Record<
  NonNullable<StatCardProps["accent"]>,
  { iconBox: string; iconColor: string; pill: string }
> = {
  purple: {
    iconBox: "bg-violet-500/12 border-violet-500/25",
    iconColor: "text-violet-300",
    pill: "text-violet-300",
  },
  white: {
    iconBox: "bg-white/[0.05] border-white/10",
    iconColor: "text-white",
    pill: "text-slate-400",
  },
  emerald: {
    iconBox: "bg-emerald-500/12 border-emerald-500/25",
    iconColor: "text-emerald-300",
    pill: "text-emerald-300",
  },
  rose: {
    iconBox: "bg-rose-500/12 border-rose-500/25",
    iconColor: "text-rose-300",
    pill: "text-rose-300",
  },
  sky: {
    iconBox: "bg-sky-500/12 border-sky-500/25",
    iconColor: "text-sky-300",
    pill: "text-sky-300",
  },
  amber: {
    iconBox: "bg-amber-500/12 border-amber-500/25",
    iconColor: "text-amber-300",
    pill: "text-amber-300",
  },
};

export function StatCard({
  label,
  value,
  change,
  icon: Icon,
  accent = "purple",
  helpText,
}: StatCardProps) {
  const styles = ACCENT_STYLES[accent];

  return (
    <div className="bg-[#0E0E15] hover:bg-[#14141E] border border-white/[0.08] hover:border-white/[0.14] p-4 rounded-2xl transition-colors flex flex-col justify-between gap-2.5 min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <p className="text-slate-400 text-xs font-semibold tracking-wide truncate">
            {label}
          </p>
          {helpText && <InfoHint title={label} text={helpText} />}
        </div>
        <div
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${styles.iconBox}`}
        >
          <Icon className={`w-4 h-4 ${styles.iconColor}`} />
        </div>
      </div>

      <div className="min-w-0">
        <p
          title={value}
          className="text-xl 2xl:text-2xl font-extrabold font-mono text-white tracking-tight tabular-nums truncate leading-tight"
        >
          {value}
        </p>
        <p className={`text-[11px] font-medium truncate mt-1 tabular-nums ${styles.pill}`}>
          {change}
        </p>
      </div>
    </div>
  );
}
