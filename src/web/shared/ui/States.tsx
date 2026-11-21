import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Card } from "./Card";

/** Khung "chưa có dữ liệu". bare = không bọc Card (dùng bên trong Card khác) */
export function EmptyState({
  children,
  bare,
  className,
}: {
  children: ReactNode;
  bare?: boolean;
  className?: string;
}) {
  if (bare) {
    return <p className={cn("text-xs text-slate-500", className)}>{children}</p>;
  }
  return (
    <Card padding="lg" className={cn("text-center text-sm text-slate-500", className)}>
      {children}
    </Card>
  );
}

export function LoadingState({ children = "Đang tải dữ liệu..." }: { children?: ReactNode }) {
  return (
    <Card padding="lg" className="flex items-center justify-center gap-2 text-sm text-slate-500">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{children}</span>
    </Card>
  );
}

/** Dùng cho guard khi đang khôi phục phiên đăng nhập */
export function FullPageLoader({ children = "Đang khôi phục phiên đăng nhập T-SocialMK..." }: { children?: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center gap-2 bg-slate-50 text-sm text-slate-500">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{children}</span>
    </div>
  );
}
