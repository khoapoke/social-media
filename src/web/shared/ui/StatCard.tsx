import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const TONES = {
  default: { box: "border-slate-200", label: "text-slate-500", value: "text-slate-900" },
  indigo: { box: "border-indigo-200 bg-indigo-50/40", label: "text-indigo-700", value: "text-indigo-600" },
  violet: { box: "border-violet-200 bg-violet-50/40", label: "text-violet-700", value: "text-violet-600" },
  emerald: { box: "border-emerald-200 bg-emerald-50/40", label: "text-emerald-700", value: "text-emerald-600" },
  amber: { box: "border-amber-200 bg-amber-50/40", label: "text-amber-700", value: "text-amber-600" },
  rose: { box: "border-rose-200 bg-rose-50/40", label: "text-rose-700", value: "text-rose-600" },
} as const;

export type StatTone = keyof typeof TONES;

interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  tone?: StatTone;
  hint?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}

/** Ô số liệu KPI */
export function StatCard({ label, value, tone = "default", hint, icon, compact }: StatCardProps) {
  const style = TONES[tone];
  return (
    <div className={cn("bg-white rounded-2xl border", style.box, compact ? "p-3.5" : "p-4")}>
      <div className={cn("flex items-center gap-1.5 font-medium", style.label, compact ? "text-[11px]" : "text-xs")}>
        {icon}
        <span>{label}</span>
      </div>
      <div className={cn("font-bold mt-1", style.value, compact ? "text-lg" : "text-2xl")}>{value}</div>
      {hint && <div className="text-[11px] text-slate-500 mt-0.5">{hint}</div>}
    </div>
  );
}
