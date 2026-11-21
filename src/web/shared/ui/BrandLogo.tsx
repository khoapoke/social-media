import { Network } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface BrandLogoProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  size?: "md" | "lg";
  /** inverse = dùng trên nền tối (sidebar admin) */
  variant?: "default" | "inverse";
}

export function BrandLogo({ title = "T-SocialMK", subtitle, size = "md", variant = "default" }: BrandLogoProps) {
  const large = size === "lg";
  const inverse = variant === "inverse";
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={cn(
          "rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm shrink-0",
          large ? "w-11 h-11" : "w-9 h-9"
        )}
      >
        <Network className={large ? "w-6 h-6" : "w-5 h-5"} />
      </div>
      <div className="min-w-0">
        <div
          className={cn(
            "font-bold tracking-tight leading-tight",
            large ? "text-2xl" : "text-lg",
            inverse ? "text-white" : "text-slate-900"
          )}
        >
          {title}
        </div>
        {subtitle && (
          <div className={cn("text-xs truncate", inverse ? "text-slate-400" : "text-slate-500")}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
