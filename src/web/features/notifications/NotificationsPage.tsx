import { Bell, CheckCheck } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../shared/apiClient";

interface NotificationItem {
  id: string;
  type: string;
  actorId: string | null;
  targetId: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    const res = await apiRequest<{ items: NotificationItem[]; unreadCount: number }>(
      "/api/v1/notifications?limit=40"
    );
    setItems(res.items);
    setUnreadCount(res.unreadCount);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    await apiRequest("/api/v1/notifications/read-all", { method: "PATCH" });
    await load();
  };

  const markOneRead = async (id: string) => {
    await apiRequest(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
    await load();
  };

  return (
    <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-600" />
          <h1 className="text-lg font-bold text-slate-900">
            Thông báo hoạt động ({unreadCount} chưa đọc)
          </h1>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Đánh dấu tất cả đã đọc</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">Chưa có thông báo nào.</p>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && void markOneRead(n.id)}
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                n.isRead
                  ? "bg-white border-slate-200 text-slate-600"
                  : "bg-indigo-50/70 border-indigo-200 text-slate-900 font-medium cursor-pointer"
              }`}
            >
              <div>
                <div className="text-sm">{n.message}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {new Date(n.createdAt).toLocaleString("vi-VN")}
                </div>
              </div>
              {!n.isRead && (
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
