import { Eye, Lock, Search, Unlock, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/features/auth";
import { useAsync, useNotice } from "@/shared/hooks";
import { formatScore } from "@/shared/lib/format";
import type { AccountStatus, UserRole } from "@/shared/types";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingState, NoticeBanner, PageHeader, Select } from "@/shared/ui";
import { adminApi } from "../api";
import { AccountStatusBadge } from "../components/RiskBadge";
import { UserDetailModal } from "../components/UserDetailModal";

export function UsersPage() {
  const { user: currentAdmin } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState<UserRole | "">("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const { notice, clear, run } = useNotice();

  const users = useAsync(
    () =>
      adminApi.listUsers({
        q,
        role: role || undefined,
        status: status || undefined,
        limit: 50,
      }),
    [q, role, status]
  );

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (searchInput === q) void users.reload();
    else setQ(searchInput);
  };

  const handleStatusChange = async (targetUserId: string, nextStatus: AccountStatus, username: string) => {
    if (
      nextStatus === "BANNED" &&
      !window.confirm(`Khóa vĩnh viễn tài khoản @${username}? Toàn bộ phiên đăng nhập của tài khoản này sẽ bị thu hồi.`)
    ) {
      return;
    }
    const ok = await run(
      () =>
        adminApi.updateUserStatus(targetUserId, {
          status: nextStatus,
          ...(nextStatus === "SUSPENDED" ? { suspendHours: 24 } : {}),
          reason: `Cập nhật trạng thái thành ${nextStatus} từ bảng điều khiển Admin`,
        }),
      `Đã chuyển trạng thái tài khoản @${username} sang ${nextStatus}`
    );
    if (ok) await users.reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title={`Quản lý Tài khoản (${users.data?.length ?? 0})`}
        description="Tìm kiếm thành viên, theo dõi điểm Isolation Forest, khóa/mở khóa và xem nhật ký chi tiết"
      />

      <NoticeBanner notice={notice} onClose={clear} />

      <Card padding="sm">
        <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              controlSize="sm"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm tên, username hoặc email..."
              className="pl-9"
            />
          </div>
          <Select
            controlSize="sm"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole | "")}
            className="w-auto"
          >
            <option value="">Tất cả vai trò</option>
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </Select>
          <Select
            controlSize="sm"
            value={status}
            onChange={(e) => setStatus(e.target.value as AccountStatus | "")}
            className="w-auto"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
            <option value="BANNED">BANNED</option>
          </Select>
          <Button type="submit" size="sm">
            Lọc
          </Button>
        </form>
      </Card>

      {users.error && <Alert tone="error">{users.error}</Alert>}

      {users.loading && !users.data ? (
        <LoadingState>Đang tải danh sách thành viên...</LoadingState>
      ) : !users.data || users.data.length === 0 ? (
        <EmptyState>Không tìm thấy tài khoản nào phù hợp bộ lọc.</EmptyState>
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="p-3.5">Thành viên</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">Vai trò</th>
                <th className="p-3.5">Trạng thái</th>
                <th className="p-3.5">Bạn bè / Bài viết</th>
                <th className="p-3.5">ML Score</th>
                <th className="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.data.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-semibold text-slate-900">
                    {u.displayName} <span className="text-slate-500 font-normal">@{u.username}</span>
                  </td>
                  <td className="p-3.5 text-slate-600">{u.email}</td>
                  <td className="p-3.5">
                    <Badge tone={u.role === "ADMIN" ? "indigo" : "slate"}>{u.role}</Badge>
                  </td>
                  <td className="p-3.5">
                    <AccountStatusBadge status={u.status} />
                  </td>
                  <td className="p-3.5 text-slate-600">
                    {u.friendCount} bạn • {u.postCount} bài
                  </td>
                  <td className="p-3.5 font-semibold text-slate-800">{formatScore(u.mlAnomalyScore)}</td>
                  <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <Button
                      variant="outline"
                      size="xs"
                      icon={<Eye className="w-3 h-3" />}
                      onClick={() => setSelectedUserId(u.id)}
                    >
                      Chi tiết
                    </Button>
                    {u.role !== "ADMIN" && (
                      <>
                        {u.status === "ACTIVE" ? (
                          <>
                            <Button
                              variant="soft-warning"
                              size="xs"
                              icon={<Lock className="w-3 h-3" />}
                              onClick={() => void handleStatusChange(u.id, "SUSPENDED", u.username)}
                            >
                              Đình chỉ 24h
                            </Button>
                            <Button
                              variant="soft-danger"
                              size="xs"
                              onClick={() => void handleStatusChange(u.id, "BANNED", u.username)}
                            >
                              Khóa vĩnh viễn
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="soft-success"
                            size="xs"
                            icon={<Unlock className="w-3 h-3" />}
                            onClick={() => void handleStatusChange(u.id, "ACTIVE", u.username)}
                          >
                            Mở khóa
                          </Button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {selectedUserId && (
        <UserDetailModal
          userId={selectedUserId}
          currentAdminId={currentAdmin?.id}
          onClose={() => setSelectedUserId(null)}
          onChanged={() => void users.reload()}
        />
      )}
    </div>
  );
}
