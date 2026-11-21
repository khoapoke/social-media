import { FileWarning, Newspaper } from "lucide-react";
import { useState } from "react";
import { useAsync, useNotice } from "@/shared/hooks";
import type { ContentStatus } from "@/shared/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardTitle,
  EmptyState,
  LoadingState,
  NoticeBanner,
  PageHeader,
  Select,
} from "@/shared/ui";
import { adminApi } from "../api";
import type { ReportStatus } from "../types";

export function ModerationPage() {
  const [reportFilter, setReportFilter] = useState<ReportStatus | "">("");
  const [onlyReported, setOnlyReported] = useState(false);
  const { notice, clear, run } = useNotice();

  const data = useAsync(
    async () => {
      const [posts, reports] = await Promise.all([
        adminApi.listPosts({ onlyReported, limit: 40 }),
        adminApi.listReports({ status: reportFilter || undefined, limit: 40 }),
      ]);
      return { posts, reports };
    },
    [reportFilter, onlyReported]
  );

  const handlePostStatus = async (postId: string, nextStatus: ContentStatus) => {
    const ok = await run(
      () => adminApi.updatePostStatus(postId, { status: nextStatus, reason: `Kiểm duyệt bài viết -> ${nextStatus}` }),
      `Đã cập nhật trạng thái bài viết -> ${nextStatus}`
    );
    if (ok) await data.reload();
  };

  const handleResolveReport = async (reportId: string, status: "RESOLVED" | "DISMISSED", hideTargetPost: boolean) => {
    const ok = await run(
      () =>
        adminApi.resolveReport(reportId, {
          status,
          resolutionNote: "Đã xử lý trên trang Quản trị",
          hideTargetPost,
        }),
      status === "RESOLVED" ? "Đã duyệt báo cáo vi phạm!" : "Đã bỏ qua báo cáo."
    );
    if (ok) await data.reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FileWarning className="w-5 h-5" />}
        title="Kiểm duyệt Bài viết & Báo cáo Vi phạm"
        description="Xử lý hàng đợi báo cáo từ người dùng và kiểm soát trạng thái bài đăng toàn hệ thống"
      />

      <NoticeBanner notice={notice} onClose={clear} />

      {data.error && <Alert tone="error">{data.error}</Alert>}

      {data.loading && !data.data ? (
        <LoadingState>Đang tải danh sách báo cáo và bài viết...</LoadingState>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <CardTitle
              icon={<FileWarning className="w-4 h-4 text-amber-600" />}
              actions={
                <Select
                  controlSize="sm"
                  value={reportFilter}
                  onChange={(e) => setReportFilter(e.target.value as ReportStatus | "")}
                  className="w-auto"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="PENDING">PENDING</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </Select>
              }
            >
              Hàng đợi Báo cáo Vi phạm ({data.data?.reports.length ?? 0})
            </CardTitle>

            {!data.data || data.data.reports.length === 0 ? (
              <EmptyState bare>Chưa có báo cáo nào.</EmptyState>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto">
                {data.data.reports.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        [{r.targetType}] Lý do: {r.reason}
                      </span>
                      <Badge
                        size="xs"
                        tone={r.status === "PENDING" ? "amber" : r.status === "RESOLVED" ? "emerald" : "slate"}
                      >
                        {r.status}
                      </Badge>
                    </div>
                    {r.description && <p className="text-slate-700">"{r.description}"</p>}
                    {r.targetPreview && "content" in r.targetPreview && (
                      <p className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200 line-clamp-2">
                        Nội dung bị báo cáo: {r.targetPreview.content}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-500">Báo cáo bởi @{r.reporter.username}</div>
                    {r.status === "PENDING" && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {r.targetType === "POST" && (
                          <Button
                            variant="danger"
                            size="xs"
                            onClick={() => void handleResolveReport(r.id, "RESOLVED", true)}
                          >
                            Duyệt & Ẩn bài viết
                          </Button>
                        )}
                        <Button
                          variant="soft-warning"
                          size="xs"
                          onClick={() => void handleResolveReport(r.id, "RESOLVED", false)}
                        >
                          Duyệt báo cáo
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => void handleResolveReport(r.id, "DISMISSED", false)}
                        >
                          Bỏ qua
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <CardTitle
              icon={<Newspaper className="w-4 h-4 text-indigo-600" />}
              actions={
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyReported}
                    onChange={(e) => setOnlyReported(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Chỉ bài bị báo cáo</span>
                </label>
              }
            >
              Quản lý Bài đăng Hệ thống ({data.data?.posts.length ?? 0})
            </CardTitle>

            {!data.data || data.data.posts.length === 0 ? (
              <EmptyState bare>Không có bài viết nào phù hợp.</EmptyState>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto">
                {data.data.posts.map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {p.author.displayName} (@{p.author.username})
                      </span>
                      <Badge tone={p.status === "ACTIVE" ? "emerald" : "rose"} size="xs">
                        {p.status}
                      </Badge>
                    </div>
                    <p className="text-slate-700 line-clamp-2">{p.content}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        {p.likeCount} thích • {p.commentCount} bình luận • {p.pendingReportCount} báo cáo
                      </span>
                      <div className="space-x-1.5">
                        {p.status === "ACTIVE" ? (
                          <Button variant="soft-warning" size="xs" onClick={() => void handlePostStatus(p.id, "HIDDEN")}>
                            Ẩn bài
                          </Button>
                        ) : (
                          <Button variant="soft-success" size="xs" onClick={() => void handlePostStatus(p.id, "ACTIVE")}>
                            Khôi phục
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
