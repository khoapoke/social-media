import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { notificationsApi } from "../api";

/** Chuông thông báo trên header, tự cập nhật số chưa đọc khi chuyển trang */
export function NotificationBell() {
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .unreadCount()
      .then((count) => !cancelled && setUnread(count))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return (
    <NavLink
      to={ROUTES.notifications}
      title="Thông báo"
      className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
    >
      <Bell className="w-5 h-5" />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </NavLink>
  );
}
