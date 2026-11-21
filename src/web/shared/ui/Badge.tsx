import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const TONES = {
  slate: "bg-slate-100 text-slate-700",
  indigo: "bg-indigo-50 text-indigo-700",
  violet: "bg-violet-100 text-violet-700",
  emerald: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  rose: "bg-rose-100 text-rose-700",
} as const;

const SIZES = {
  xs: "text-[10px] px-2 py-0.5",
  sm: "text-[11px] px-2.5 py-0.5",
  md: "text-xs px-2.5 py-1",
} as const;

export type BadgeTone = keyof typeof TONES;

interface BadgeProps {
  tone?: BadgeTone;
  size?: keyof typeof SIZES;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = "slate", size = "sm", icon, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap",
        TONES[tone],
        SIZES[size],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}
