import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const BASE =
  "inline-flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

const VARIANTS = {
  primary: "bg-indigo-600 hover:bg-indigo-700 text-white",
  danger: "bg-rose-600 hover:bg-rose-700 text-white",
  warning: "bg-amber-600 hover:bg-amber-700 text-white",
  outline: "bg-white border border-slate-300 hover:bg-slate-100 text-slate-700",
  "outline-danger": "bg-white border border-rose-200 hover:bg-rose-50 text-rose-600",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  "ghost-danger": "text-slate-400 hover:bg-rose-50 hover:text-rose-600",
  "soft-primary": "bg-indigo-50 hover:bg-indigo-100 text-indigo-700",
  "soft-success": "bg-emerald-100 hover:bg-emerald-200 text-emerald-700",
  "soft-warning": "bg-amber-100 hover:bg-amber-200 text-amber-800",
  "soft-danger": "bg-rose-100 hover:bg-rose-200 text-rose-700",
} as const;

const SIZES = {
  xs: "px-2.5 py-1 rounded-lg text-xs",
  sm: "px-3 py-1.5 rounded-xl text-xs",
  md: "px-4 py-2 rounded-xl text-xs",
  lg: "px-4 py-2.5 rounded-xl text-sm",
  icon: "p-2 rounded-xl",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  fullWidth?: boolean;
}

/** Lưu ý: mặc định type="button", form submit cần truyền type="submit" */
export function Button({
  variant = "primary",
  size = "md",
  icon,
  fullWidth,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && "w-full", className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
