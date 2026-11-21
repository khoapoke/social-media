import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const TONES = {
  info: "bg-indigo-50 border-indigo-200 text-indigo-900",
  success: "bg-emerald-50 border-emerald-200 text-emerald-800",
  warning: "bg-amber-50 border-amber-200 text-amber-800",
  error: "bg-rose-50 border-rose-200 text-rose-700",
} as const;

export type AlertTone = keyof typeof TONES;

export interface Notice {
  tone: AlertTone;
  text: string;
}

interface AlertProps {
  tone?: AlertTone;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}

export function Alert({ tone = "info", onClose, className, children }: AlertProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "p-3 rounded-xl border text-xs font-medium flex items-start justify-between gap-3",
        TONES[tone],
        className
      )}
    >
      <div className="min-w-0">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/** Hiển thị notice từ hook useNotice() */
export function NoticeBanner({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (!notice) return null;
  return (
    <Alert tone={notice.tone} onClose={onClose}>
      {notice.text}
    </Alert>
  );
}
