import { Home, LogOut, ShieldAlert, User as UserIcon, Users } from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { NotificationBell } from "@/features/notifications";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { Avatar, BrandLogo } from "@/shared/ui";

/** Layout khu vực Mạng xã hội cho người dùng (cũng cho phép Admin chuyển sang xem) */
export function UserLayout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.login);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap",
      isActive ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to={ROUTES.feed} className="flex items-center gap-2.5 shrink-0">
            <BrandLogo />
            <span className="hidden sm:inline-block text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Neo4j Social
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
            <NavLink to={ROUTES.feed} end className={navLinkClass}>
              <Home className="w-4 h-4" />
              <span>Bảng tin</span>
            </NavLink>
            <NavLink to={ROUTES.friends} className={navLinkClass}>
              <Users className="w-4 h-4" />
              <span>Bạn bè & Gợi ý</span>
            </NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <Link
                to={ROUTES.admin.dashboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                title="Quay lại Bảng điều khiển Quản trị"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Về trang Quản trị</span>
              </Link>
            )}

            <NotificationBell />

            <NavLink
              to={ROUTES.profile(user?.id ?? "")}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
            >
              {user?.displayName ? (
                <Avatar name={user.displayName} size="sm" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-slate-900 leading-tight">{user?.displayName}</div>
                <div className="text-[11px] text-slate-500">
                  @{user?.username}
                  {isAdmin && <span className="ml-1 text-rose-600 font-semibold">(ADMIN)</span>}
                </div>
              </div>
            </NavLink>

            <button
              type="button"
              onClick={() => void handleLogout()}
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
