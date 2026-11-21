import { initialOf } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";

const SIZES = {
  sm: "w-8 h-8 text-sm",
  md: "w-10 h-10 text-sm",
  lg: "w-11 h-11 text-base",
  xl: "w-16 h-16 text-2xl",
} as const;

const VARIANTS = {
  soft: "bg-indigo-100 text-indigo-700",
  gradient: "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm",
} as const;

interface AvatarProps {
  name?: string | null;
  size?: keyof typeof SIZES;
  variant?: keyof typeof VARIANTS;
  shape?: "circle" | "rounded";
  className?: string;
}

export function Avatar({
  name,
  size = "md",
  variant = "soft",
  shape = "circle",
  className,
}: AvatarProps) {
  return (
    <div
      className={cn(
        "font-bold flex items-center justify-center shrink-0",
        SIZES[size],
        VARIANTS[variant],
        shape === "circle" ? "rounded-full" : "rounded-2xl",
        className
      )}
      aria-hidden
    >
      {initialOf(name)}
    </div>
  );
}
