import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

const VARIANTS = {
  /** Nền xám, tab đang chọn nổi trắng */
  pill: {
    container: "bg-slate-100 p-1 rounded-xl",
    item: "px-3.5 py-2 rounded-lg",
    active: "bg-white text-indigo-600 shadow-xs",
    inactive: "text-slate-600 hover:text-slate-900",
  },
  /** Nền trắng có viền, tab đang chọn tô màu indigo */
  solid: {
    container: "bg-white p-1 rounded-xl border border-slate-200",
    item: "px-3 py-1.5 rounded-lg",
    active: "bg-indigo-600 text-white",
    inactive: "text-slate-600 hover:bg-slate-100",
  },
} as const;

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: keyof typeof VARIANTS;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = "pill",
  className,
}: TabsProps<T>) {
  const style = VARIANTS[variant];
  return (
    <div role="tablist" className={cn("flex flex-wrap items-center gap-1.5", style.container, className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer",
              style.item,
              active ? style.active : style.inactive
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
