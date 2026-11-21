import { CheckCircle2, RefreshCw } from "lucide-react";
import { useAsync } from "@/shared/hooks";
import { formatDateTime } from "@/shared/lib/format";
import { Alert, Badge, Button, Card, EmptyState, LoadingState, PageHeader } from "@/shared/ui";
import { adminApi } from "../api";

export function AuditLogsPage() {
  const logs = useAsync(() => adminApi.listAuditLogs(50), []);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<CheckCircle2 className="w-5 h-5" />}
        title="Nhật ký Kiểm toán Quản trị (:AuditLog)"
        description="Theo dõi đầy đủ mọi thao tác thay đổi trạng thái tài khoản, kiểm duyệt bài viết, thẩm định cảnh báo & mô phỏng"
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={() => void logs.reload()}
          >
            Làm mới
          </Button>
        }
      />

      {logs.error && <Alert tone="error">{logs.error}</Alert>}

      {logs.loading && !logs.data ? (
        <LoadingState>Đang tải nhật ký kiểm toán...</LoadingState>
      ) : !logs.data || logs.data.length === 0 ? (
        <EmptyState>Chưa có bản ghi kiểm toán nào.</EmptyState>
      ) : (
        <Card className="space-y-2.5">
          {logs.data.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <Badge tone="indigo">{log.action}</Badge>
                <span className="text-[11px] text-slate-500 font-mono">[{log.targetType}]</span>
                <span className="text-slate-700">{log.reason}</span>
              </div>
              <div className="text-[11px] text-slate-500">
                @{log.admin.username} • {formatDateTime(log.createdAt)}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
