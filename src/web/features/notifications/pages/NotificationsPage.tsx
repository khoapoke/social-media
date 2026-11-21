import { Bell, CheckCheck } from "lucide-react";
import { useAsync, useNotice } from "@/shared/hooks";
import { formatDateTime } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { Alert, Button, Card, EmptyState, LoadingState, NoticeBanner } from "@/shared/ui";
import { notificationsApi } from "../api";

export function NotificationsPage() {
  const list = useAsync(() => notificationsApi.list(), []);
  const { notice, clear, run } = useNotice();

  const markAllRead = async () => {
    if (await run(() => notificationsApi.markAllRead())) await list.reload();
  };

  const markOneRead = async (id: string) => {
    if (await run(() => notificationsApi.markRead(id))) await list.reload();
  };

  if (!list.data) {
    return list.error ? <Alert tone="error">{list.error}</Alert> : <LoadingState>Đang tải thông báo...</LoadingState>;
  }

  const { items, unreadCount } = list.data;

  return (
    <Card padding="lg" className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-600" />
          <h1 className="text-lg font-bold text-slate-900">Thông báo hoạt động ({unreadCount} chưa đọc)</h1>
        </div>
        {unreadCount > 0 && (
          <Button variant="soft-primary" size="sm" icon={<CheckCheck className="w-4 h-4" />} onClick={markAllRead}>
            Đánh dấu tất cả đã đọc
          </Button>
        )}
      </div>

      <NoticeBanner notice={notice} onClose={clear} />

      {items.length === 0 ? (
        <EmptyState bare className="py-8 text-center text-sm">
          Chưa có thông báo nào.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                disabled={n.isRead}
                onClick={() => void markOneRead(n.id)}
                className={cn(
                  "w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors",
                  n.isRead
                    ? "bg-white border-slate-200 text-slate-600 cursor-default"
                    : "bg-indigo-50/70 border-indigo-200 text-slate-900 font-medium cursor-pointer hover:bg-indigo-50"
                )}
              >
                <div>
                  <div className="text-sm">{n.message}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{formatDateTime(n.createdAt)}</div>
                </div>
                {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
