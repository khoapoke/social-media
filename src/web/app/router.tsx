import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { FeedPage } from "@/features/feed/pages/FeedPage";
import { FriendsPage } from "@/features/friends/pages/FriendsPage";
import { NotificationsPage } from "@/features/notifications/pages/NotificationsPage";
import { ProfilePage } from "@/features/profile/pages/ProfilePage";
import { AuthLayout } from "@/layouts/AuthLayout";
import { UserLayout } from "@/layouts/UserLayout";
import { ROUTES } from "@/shared/config/routes";
import { FullPageLoader } from "@/shared/ui";
import { GuestOnly, RequireAdmin, RequireAuth } from "./guards/RouteGuards";

// Lazy-load toàn bộ phân khu Quản trị & Nghiên cứu để user thường không phải tải bundle của Admin/Recharts
const AdminLayout = lazy(() => import("@/layouts/AdminLayout").then((m) => ({ default: m.AdminLayout })));
const DashboardPage = lazy(() =>
  import("@/features/admin").then((m) => ({ default: m.DashboardPage }))
);
const AnomaliesPage = lazy(() =>
  import("@/features/admin").then((m) => ({ default: m.AnomaliesPage }))
);
const UsersPage = lazy(() =>
  import("@/features/admin").then((m) => ({ default: m.UsersPage }))
);
const ModerationPage = lazy(() =>
  import("@/features/admin").then((m) => ({ default: m.ModerationPage }))
);
const AuditLogsPage = lazy(() =>
  import("@/features/admin").then((m) => ({ default: m.AuditLogsPage }))
);
const ResearchPage = lazy(() =>
  import("@/features/research").then((m) => ({ default: m.ResearchPage }))
);

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Nhóm trang xác thực */}
        <Route element={<GuestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.login} element={<LoginPage />} />
            <Route path={ROUTES.register} element={<RegisterPage />} />
          </Route>
        </Route>

        {/* Nhóm trang Mạng xã hội của User (Admin vẫn có thể chuyển sang xem) */}
        <Route element={<RequireAuth />}>
          <Route element={<UserLayout />}>
            <Route path={ROUTES.feed} element={<FeedPage />} />
            <Route path={ROUTES.friends} element={<FriendsPage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path={ROUTES.notifications} element={<NotificationsPage />} />
          </Route>
        </Route>

        {/* Nhóm trang Quản trị & Nghiên cứu Big Data (chỉ ADMIN) */}
        <Route element={<RequireAdmin />}>
          <Route
            element={
              <Suspense fallback={<FullPageLoader>Đang tải Trung tâm Quản trị...</FullPageLoader>}>
                <AdminLayout />
              </Suspense>
            }
          >
            <Route path={ROUTES.admin.dashboard} element={<DashboardPage />} />
            <Route path={ROUTES.admin.anomalies} element={<AnomaliesPage />} />
            <Route path={ROUTES.admin.users} element={<UsersPage />} />
            <Route path={ROUTES.admin.moderation} element={<ModerationPage />} />
            <Route path={ROUTES.admin.auditLogs} element={<AuditLogsPage />} />
            <Route path={ROUTES.admin.research} element={<ResearchPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.feed} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
