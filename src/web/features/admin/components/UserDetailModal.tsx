import { LogOut, Shield, X } from "lucide-react";
import { useAsync, useNotice } from "@/shared/hooks";
import { formatDateTime, formatScore } from "@/shared/lib/format";
import type { UserRole } from "@/shared/types";
import { Alert, Badge, Button, LoadingState, NoticeBanner } from "@/shared/ui";
import { adminApi } from "../api";
import { AccountStatusBadge } from "./RiskBadge";

interface UserDetailModalProps {
  userId: string;
  currentAdminId?: string;
  onClose: () => void;
  onChanged: () => void;
}

/** Modal xem hồ sơ quản trị chi tiết của 1 user + Force Logout + đổi Role */
export function UserDetailModal({ userId, currentAdminId, onClose, onChanged }: UserDetailModalProps) {
  const detail = useAsync(() => adminApi.getUserDetail(userId), [userId]);
  const { notice, clear, run } = useNotice();

  const handleForceLogout = async () => {
    const ok = await run(
      () => adminApi.forceLogoutUser(userId),
      "Đã thu hồi toàn bộ phiên đăng nhập của người dùng!"
    );
    if (ok) await detail.reload();
  };

  const handleToggleRole = async (nextRole: UserRole) => {
    const ok = await run(
      () =>
        adminApi.updateUserRole(userId, {
          role: nextRole,
          reason: `Chuyển vai trò thành ${nextRole} từ trang Quản lý Tài khoản`,
        }),
      `Đã cập nhật vai trò thành ${nextRole}`
    );
    if (ok) {
      await detail.reload();
      onChanged();
    }
  };

  const u = detail.data;
  const isSelf = currentAdminId === userId;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base text-slate-900">
              Hồ sơ Quản trị {u ? `— ${u.displayName} (@${u.username})` : ""}
            </h2>
            <p className="text-xs text-slate-500">ID: {userId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <NoticeBanner notice={notice} onClose={clear} />

          {detail.error && <Alert tone="error">{detail.error}</Alert>}

          {!u ? (
            <LoadingState>Đang tải chi tiết tài khoản từ Neo4j...</LoadingState>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Trạng thái & Vai trò</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <AccountStatusBadge status={u.status} />
                    <Badge>{u.role}</Badge>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Phiên đang hoạt động</div>
                  <div className="text-base font-bold text-slate-900 mt-1">{u.activeSessionCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Điểm Isolation Forest</div>
                  <div className="text-base font-bold text-indigo-700 mt-1">
                    {formatScore(u.mlAnomalyScore)}{" "}
                    {u.mlAnomalyFlag && <span className="text-xs text-rose-600">(Flagged)</span>}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Bạn bè / Bài viết</div>
                  <div className="text-base font-bold text-slate-900 mt-1">
                    {u.friendCount} / {u.postCount}
                  </div>
                </div>
              </div>

              {!isSelf && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline-danger"
                    size="sm"
                    icon={<LogOut className="w-3.5 h-3.5" />}
                    onClick={() => void handleForceLogout()}
                  >
                    Ép đăng xuất toàn bộ phiên
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Shield className="w-3.5 h-3.5" />}
                    onClick={() => void handleToggleRole(u.role === "ADMIN" ? "USER" : "ADMIN")}
                  >
                    {u.role === "ADMIN" ? "Hạ xuống USER" : "Nâng lên ADMIN"}
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="font-bold text-xs text-slate-700 uppercase">
                    Sự kiện Xác thực gần đây ({u.recentAuthEvents.length})
                  </h3>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {u.recentAuthEvents.length === 0 ? (
                      <p className="text-xs text-slate-400">Chưa có sự kiện nào.</p>
                    ) : (
                      u.recentAuthEvents.map((ae) => (
                        <div
                          key={ae.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-slate-800">
                            {ae.eventType}
                            {ae.isSimulated && <span className="ml-1.5 text-[10px] text-amber-600">(SIM)</span>}
                          </span>
                          <span className="text-[11px] text-slate-500">{formatDateTime(ae.createdAt)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-bold text-xs text-slate-700 uppercase">
                    Hoạt động gần đây ({u.recentActivityEvents.length})
                  </h3>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {u.recentActivityEvents.length === 0 ? (
                      <p className="text-xs text-slate-400">Chưa có hoạt động nào.</p>
                    ) : (
                      u.recentActivityEvents.map((act) => (
                        <div
                          key={act.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-slate-800">
                            {act.eventType}
                            {act.isSimulated && <span className="ml-1.5 text-[10px] text-amber-600">(SIM)</span>}
                          </span>
                          <span className="text-[11px] text-slate-500">{formatDateTime(act.createdAt)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
