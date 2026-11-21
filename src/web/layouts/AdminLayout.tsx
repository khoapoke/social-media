import {
  BarChart3,
  ClipboardList,
  FileWarning,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { Suspense, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { Avatar, BrandLogo, LoadingState } from "@/shared/ui";

const NAV_GROUPS = [
  {
    heading: "Vận hành & An ninh",
    items: [
      { to: ROUTES.admin.dashboard, label: "Tổng quan", Icon: LayoutDashboard, end: true },
      { to: ROUTES.admin.anomalies, label: "Giám sát Bất thường", Icon: ShieldAlert, end: false },
      { to: ROUTES.admin.users, label: "Quản lý Tài khoản", Icon: Users, end: false },
      { to: ROUTES.admin.moderation, label: "Kiểm duyệt Nội dung", Icon: FileWarning, end: false },
      { to: ROUTES.admin.auditLogs, label: "Nhật ký Kiểm toán", Icon: ClipboardList, end: false },
    ],
  },
  {
    heading: "Dữ liệu lớn & Học máy",
    items: [{ to: ROUTES.admin.research, label: "Nghiên cứu PySpark & ML", Icon: BarChart3, end: false }],
  },
] as const;

/** Layout khu vực Quản trị (Sidebar bên trái cố định trên desktop, drawer trên mobile) */
export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.login);
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors",
      isActive ? "bg-indigo-600 text-white shadow-sm" : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
    );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
        <Link to={ROUTES.admin.dashboard} onClick={() => setSidebarOpen(false)}>
          <BrandLogo variant="inverse" title="T-SocialMK" subtitle="Admin Console" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          aria-label="Đóng menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1.5">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.heading}
            </div>
            <div className="space-y-1">
              {group.items.map(({ to, label, Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navClass} onClick={() => setSidebarOpen(false)}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Chuyển sang giao diện Mạng xã hội của User */}
      <div className="p-3 border-t border-slate-800 space-y-3">
        <Link
          to={ROUTES.feed}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-200 hover:text-white text-xs font-semibold transition-colors"
        >
          <Globe className="w-4 h-4" />
          <span>Xem giao diện Mạng xã hội</span>
        </Link>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-slate-900/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={user?.displayName} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.displayName}</div>
              <div className="text-[11px] text-slate-400 truncate">@{user?.username}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-100/80">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 bg-slate-950 text-slate-200 border-r border-slate-800 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Drawer Mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-slate-950 text-slate-200 h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Khu vực nội dung chính */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">Trung tâm Quản trị T-SocialMK</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                ADMIN
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={ROUTES.feed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Giao diện Mạng xã hội</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="p-2 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
          <Suspense fallback={<LoadingState>Đang tải phân khu quản trị...</LoadingState>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
