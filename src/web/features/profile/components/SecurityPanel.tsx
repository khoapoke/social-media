import { Ban, KeyRound, Laptop } from "lucide-react";
import { useAsync, useNotice } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { Alert, Badge, Button, Card, CardTitle, EmptyState, LoadingState, NoticeBanner } from "@/shared/ui";
import { profileApi } from "../api";

/** Phiên đăng nhập đang hoạt động, nhật ký :AuthEvent và danh sách đã chặn của chính mình */
export function SecurityPanel() {
  const { notice, clear, run } = useNotice();
  const data = useAsync(async () => {
    const [security, sessions, blocked] = await Promise.all([
      profileApi.getSecurityLogs(),
      profileApi.listSessions(),
      profileApi.listBlocked(),
    ]);
    return { security, sessions, blocked };
  }, []);

  const revokeSession = async (sessionId: string) => {
    if (await run(() => profileApi.revokeSession(sessionId), "Đã thu hồi phiên đăng nhập.")) {
      await data.reload();
    }
  };

  const unblock = async (userId: string, username: string) => {
    if (await run(() => profileApi.unblockUser(userId), `Đã bỏ chặn @${username}.`)) {
      await data.reload();
    }
  };

  if (data.error) return <Alert tone="error">{data.error}</Alert>;
  if (!data.data) return <LoadingState>Đang tải nhật ký bảo mật...</LoadingState>;

  const { security, sessions, blocked } = data.data;

  return (
    <div className="space-y-5">
      <NoticeBanner notice={notice} onClose={clear} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <CardTitle icon={<Laptop className="w-4 h-4 text-indigo-600" />}>
            Phiên đăng nhập đang hoạt động ({sessions.length})
          </CardTitle>

          {sessions.length === 0 ? (
            <EmptyState bare>Không có phiên đăng nhập nào.</EmptyState>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 flex items-center gap-2 flex-wrap">
                      <span className="truncate">{s.userAgent?.slice(0, 48) ?? "Thiết bị trình duyệt"}</span>
                      {s.isCurrent && (
                        <Badge tone="emerald" size="xs">
                          Phiên hiện tại
                        </Badge>
                      )}
                    </div>
                    <div className="text-slate-500 text-[11px] mt-0.5">
                      IP: {s.ipAddress ?? "local"} • Tạo lúc {formatDateTime(s.createdAt)}
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <Button variant="outline-danger" size="xs" onClick={() => void revokeSession(s.id)}>
                      Thu hồi
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <CardTitle icon={<KeyRound className="w-4 h-4 text-indigo-600" />}>
            Nhật ký sự kiện xác thực (:AuthEvent)
          </CardTitle>
          {security.warning && <Alert tone="error">{security.warning}</Alert>}
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {security.logs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
              >
                <span className={cn("font-bold", log.eventType === "LOGIN_FAILED" ? "text-rose-600" : "text-emerald-700")}>
                  {log.eventType}
                </span>
                <span className="text-slate-500 text-[11px]">{formatDateTime(log.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {blocked.length > 0 && (
        <Card className="space-y-3">
          <CardTitle icon={<Ban className="w-4 h-4 text-rose-600" />}>
            Danh sách người dùng đã chặn ({blocked.length})
          </CardTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {blocked.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{b.displayName}</div>
                  <div className="text-slate-500 truncate">@{b.username}</div>
                </div>
                <Button variant="outline" size="xs" onClick={() => void unblock(b.id, b.username)}>
                  Bỏ chặn
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
