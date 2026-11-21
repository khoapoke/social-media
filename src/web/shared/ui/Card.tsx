import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const PADDING = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
} as const;

const TONES = {
  default: "border-slate-200",
  warning: "border-amber-300",
  danger: "border-rose-300 ring-1 ring-rose-200",
} as const;

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: keyof typeof PADDING;
  tone?: keyof typeof TONES;
}

export function Card({ padding = "md", tone = "default", className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn("bg-white rounded-2xl border", TONES[tone], PADDING[padding], className)}
      {...rest}
    >
      {children}
    </div>
  );
}

interface CardTitleProps {
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function CardTitle({ icon, actions, className, children }: CardTitleProps) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
        {icon}
        <span>{children}</span>
      </h2>
      {actions}
    </div>
  );
}
