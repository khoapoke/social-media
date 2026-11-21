import { Search, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { useAsync } from "@/shared/hooks";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingState } from "@/shared/ui";
import { friendsApi } from "../api";

interface UserSearchTabProps {
  onAddFriend: (targetUserId: string) => Promise<void>;
}

export function UserSearchTab({ onAddFriend }: UserSearchTabProps) {
  const [input, setInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const search = useAsync(() => friendsApi.searchUsers(submittedQuery), [submittedQuery]);

  // Reload khi nhấn gửi lời mời để đồng bộ relationshipStatus
  const handleAdd = async (userId: string) => {
    await onAddFriend(userId);
    await search.reload();
  };

  useEffect(() => {
    setSubmittedQuery(input);
    // Chỉ debounce nhẹ khi gõ? Giữ submit form tường minh + load lần đầu như bản cũ để đỡ spam Neo4j
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (input === submittedQuery) void search.reload();
    else setSubmittedQuery(input);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <Input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập tên tiếng Việt có dấu hoặc không dấu (vd: nguyen minh, thao vy, hoang nam)..."
            className="pl-10 border-slate-200"
          />
        </div>
        <Button type="submit" size="lg">
          Tìm kiếm
        </Button>
      </form>

      {search.error && <Alert tone="error">{search.error}</Alert>}

      {search.loading && !search.data ? (
        <LoadingState>Đang tìm kiếm trên Neo4j...</LoadingState>
      ) : !search.data || search.data.length === 0 ? (
        <EmptyState>Không tìm thấy thành viên nào phù hợp.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {search.data.map((u) => (
            <Card key={u.id} padding="sm" className="flex items-center justify-between gap-3">
              <Link to={ROUTES.profile(u.id)} className="group min-w-0">
                <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 truncate">
                  {u.displayName}
                </div>
                <div className="text-xs text-slate-500">
                  @{u.username} • {u.mutualFriendCount} bạn chung
                </div>
              </Link>

              {u.relationshipStatus === "FRIENDS" ? (
                <Badge tone="emerald" icon={<Users className="w-3.5 h-3.5" />}>
                  Bạn bè
                </Badge>
              ) : u.relationshipStatus === "PENDING_SENT" ? (
                <Badge tone="amber">Đã gửi lời mời</Badge>
              ) : u.relationshipStatus === "PENDING_RECEIVED" ? (
                <Badge tone="indigo">Đang chờ bạn duyệt</Badge>
              ) : (
                <Button size="sm" icon={<UserPlus className="w-3.5 h-3.5" />} onClick={() => void handleAdd(u.id)}>
                  Kết bạn
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
