import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Card } from "./Card";

const ICON_TONES = {
  indigo: "bg-indigo-600",
  rose: "bg-rose-600",
  violet: "bg-violet-600",
} as const;

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  iconTone?: keyof typeof ICON_TONES;
  actions?: ReactNode;
}

/** Tiêu đề đầu trang thống nhất cho mọi page */
export function PageHeader({ title, description, icon, iconTone = "indigo", actions }: PageHeaderProps) {
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <div
            className={cn(
              "w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0",
              ICON_TONES[iconTone]
            )}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
      </div>
      {actions}
    </Card>
  );
}
