import { UserMinus } from "lucide-react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Avatar, Button, Card, EmptyState } from "@/shared/ui";
import type { FriendItem } from "../types";

interface FriendsListTabProps {
  friends: FriendItem[];
  onUnfriend: (friendId: string) => void;
}

export function FriendsListTab({ friends, onUnfriend }: FriendsListTabProps) {
  if (friends.length === 0) {
    return <EmptyState>Bạn chưa có người bạn nào. Hãy khám phá tab Gợi ý kết bạn!</EmptyState>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {friends.map((f) => (
        <Card key={f.id} className="flex items-center justify-between gap-3">
          <Link to={ROUTES.profile(f.id)} className="flex items-center gap-3 group min-w-0">
            <Avatar name={f.displayName} />
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 truncate">
                {f.displayName}
              </div>
              <div className="text-xs text-slate-500">
                @{f.username} • {f.mutualFriendCount} bạn chung
              </div>
            </div>
          </Link>
          <Button
            variant="ghost-danger"
            size="icon"
            title="Hủy kết bạn"
            onClick={() => onUnfriend(f.id)}
            icon={<UserMinus className="w-4 h-4" />}
          />
        </Card>
      ))}
    </div>
  );
}
