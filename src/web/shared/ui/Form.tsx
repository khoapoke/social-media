import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/shared/lib/cn";

const CONTROL_BASE =
  "w-full rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

const CONTROL_SIZES = {
  sm: "px-3 py-2 text-xs",
  md: "px-3.5 py-2.5 text-sm",
} as const;

type ControlSize = keyof typeof CONTROL_SIZES;

export function Input({
  controlSize = "md",
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { controlSize?: ControlSize }) {
  return <input className={cn(CONTROL_BASE, CONTROL_SIZES[controlSize], className)} {...rest} />;
}

export function Textarea({
  controlSize = "md",
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { controlSize?: ControlSize }) {
  return <textarea className={cn(CONTROL_BASE, CONTROL_SIZES[controlSize], className)} {...rest} />;
}

export function Select({
  controlSize = "md",
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { controlSize?: ControlSize }) {
  return (
    <select className={cn(CONTROL_BASE, CONTROL_SIZES[controlSize], className)} {...rest}>
      {children}
    </select>
  );
}

/** Nhãn + ô nhập liệu */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}
