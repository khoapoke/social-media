import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { homePathFor, ROUTES } from "@/shared/config/routes";
import { FullPageLoader } from "@/shared/ui";

/** Chỉ cho phép người dùng đã đăng nhập (USER hoặc ADMIN) */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to={ROUTES.login} state={{ from: location.pathname }} replace />;
  return <Outlet />;
}

/** Chỉ cho phép tài khoản có vai trò ADMIN */
export function RequireAdmin() {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to={ROUTES.login} state={{ from: location.pathname }} replace />;
  if (!isAdmin) return <Navigate to={ROUTES.feed} replace />;
  return <Outlet />;
}

/** Chỉ dành cho khách chưa đăng nhập (nếu đã login tự điều hướng về trang chủ theo vai trò) */
export function GuestOnly() {
  const { user, loading } = useAuth();

  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}
