import {
  Bell,
  Database,
  Home,
  LogOut,
  Network,
  ShieldAlert,
  User as UserIcon,
  Users,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../app/AuthContext";
import { apiRequest } from "./apiClient";

export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ unreadCount: number }>("/api/v1/notifications?limit=1")
      .then((res) => setUnreadCount(res.unreadCount ?? 0))
      .catch(() => {});
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
      isActive
        ? "bg-indigo-600 text-white shadow-sm"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">Weylume</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Neo4j + PySpark
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
            <NavLink to="/" end className={navLinkClass}>
              <Home className="w-4 h-4" />
              <span>Bảng tin</span>
            </NavLink>
            <NavLink to="/friends" className={navLinkClass}>
              <Users className="w-4 h-4" />
              <span>Bạn bè & Gợi ý</span>
            </NavLink>
            <NavLink to="/research" className={navLinkClass}>
              <Database className="w-4 h-4" />
              <span>Nghiên cứu Big Data</span>
            </NavLink>
            {user?.role === "ADMIN" && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldAlert className="w-4 h-4" />
                <span>Quản trị & Bất thường</span>
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <NavLink
              to="/notifications"
              onClick={() => setUnreadCount(0)}
              className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              title="Thông báo"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to={`/profile/${user?.id ?? ""}`}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm flex items-center justify-center">
                {user?.displayName?.charAt(0)?.toUpperCase() ?? <UserIcon className="w-4 h-4" />}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-slate-900 leading-tight">
                  {user?.displayName}
                </div>
                <div className="text-[11px] text-slate-500">
                  @{user?.username}{" "}
                  {user?.role === "ADMIN" && (
                    <span className="text-rose-600 font-semibold">(ADMIN)</span>
                  )}
                </div>
              </div>
            </NavLink>

            <button
              onClick={handleLogout}
              className="p-2 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
