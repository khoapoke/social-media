import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Database,
  FileText,
  FileWarning,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ROUTES } from "@/shared/config/routes";
import { useAsync } from "@/shared/hooks";
import { formatDateTime, formatScore } from "@/shared/lib/format";
import { Alert, Button, Card, CardTitle, EmptyState, LoadingState, PageHeader, StatCard } from "@/shared/ui";
import { adminApi } from "../api";
import { RiskBadge } from "../components/RiskBadge";

export function DashboardPage() {
  const overview = useAsync(() => adminApi.getOverview(), []);

  if (overview.error) return <Alert tone="error">{overview.error}</Alert>;
  if (!overview.data) return <LoadingState>Đang tổng hợp số liệu hệ thống từ Neo4j...</LoadingState>;

  const { counters, anomalySummary, scannedAt } = overview.data;

  const riskChartData = [
    { group: "Bình thường", count: anomalySummary.normalCount },
    { group: "Nghi ngờ", count: anomalySummary.suspiciousCount },
    { group: "Cảnh báo cao", count: anomalySummary.highRiskCount },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ShieldAlert className="w-5 h-5" />}
        iconTone="rose"
        title="Tổng quan Hệ thống & An ninh Mạng xã hội"
        description={`Cập nhật lần cuối: ${formatDateTime(scannedAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to={ROUTES.admin.anomalies}>
              <Button variant="danger" size="sm" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                Quét bất thường & Simulator
              </Button>
            </Link>
            <Link to={ROUTES.admin.research}>
              <Button variant="outline" size="sm" icon={<Database className="w-3.5 h-3.5" />}>
                Nghiên cứu PySpark & ML
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI chính */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="w-4 h-4" />}
          label="Thành viên hệ thống"
          value={counters.totalUsers}
          hint={`${counters.activeUsers} hoạt động • ${counters.suspendedUsers} đình chỉ • ${counters.bannedUsers} khóa`}
        />
        <StatCard
          icon={<FileText className="w-4 h-4" />}
          tone="indigo"
          label="Bài viết đang hiển thị"
          value={counters.activePosts}
          hint={`${counters.hiddenPosts} bài viết đã ẩn`}
        />
        <StatCard
          icon={<FileWarning className="w-4 h-4" />}
          tone={counters.pendingReports > 0 ? "amber" : "default"}
          label="Báo cáo chờ kiểm duyệt"
          value={counters.pendingReports}
          hint="Nhấn Kiểm duyệt Nội dung để xử lý"
        />
        <StatCard
          icon={<Activity className="w-4 h-4" />}
          tone={counters.failedLogins24h >= 5 ? "rose" : "emerald"}
          label="Hoạt động 24h qua"
          value={counters.activityEvents24h}
          hint={`${counters.failedLogins24h} lần đăng nhập thất bại`}
        />
      </div>

      {/* Phân bố rủi ro + Danh sách tài khoản nổi bật */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <CardTitle
            icon={<ShieldAlert className="w-4 h-4 text-rose-600" />}
            actions={<span className="text-xs text-slate-500">Đã quét {anomalySummary.scannedAccounts} tài khoản</span>}
          >
            Phân bố Mức độ Rủi ro (1h / 24h + ML)
          </CardTitle>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="group" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Số tài khoản" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <CardTitle
            icon={<AlertTriangle className="w-4 h-4 text-rose-600" />}
            actions={
              <Link
                to={ROUTES.admin.anomalies}
                className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          >
            Tài khoản Cần chú ý (Top Flagged)
          </CardTitle>

          {anomalySummary.topFlagged.length === 0 ? (
            <EmptyState bare className="py-10 text-center">
              Hiện chưa có tài khoản nào vượt ngưỡng nghi ngờ (tất cả đều bình thường). Bạn có thể chạy Demo Simulator ở mục{" "}
              <Link to={ROUTES.admin.anomalies} className="text-indigo-600 font-semibold hover:underline">
                Giám sát Bất thường
              </Link>
              .
            </EmptyState>
          ) : (
            <div className="space-y-2.5">
              {anomalySummary.topFlagged.map((item) => (
                <div
                  key={item.user.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {item.user.displayName}{" "}
                      <span className="font-normal text-slate-500">@{item.user.username}</span>
                    </div>
                    {item.evaluation.reasons[0] && (
                      <div className="text-rose-700 mt-0.5">{item.evaluation.reasons[0]}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-extrabold text-sm text-slate-900">
                      {formatScore(item.evaluation.finalScore)}
                    </span>
                    <RiskBadge level={item.evaluation.riskLevel} label={item.evaluation.riskLabelVi} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
