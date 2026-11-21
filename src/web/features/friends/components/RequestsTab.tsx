import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Button, Card, EmptyState } from "@/shared/ui";
import type { FriendRequestItem } from "../types";

interface RequestsTabProps {
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
  onAccept: (requesterId: string) => void;
  onReject: (requesterId: string) => void;
  onCancel: (targetUserId: string) => void;
}

export function RequestsTab({ incoming, outgoing, onAccept, onReject, onCancel }: RequestsTabProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="space-y-3">
        <h2 className="font-bold text-sm text-slate-900">Lời mời kết bạn đến ({incoming.length})</h2>
        {incoming.length === 0 ? (
          <EmptyState bare>Không có lời mời nào đang chờ.</EmptyState>
        ) : (
          <div className="space-y-2.5">
            {incoming.map((req) => (
              <div
                key={req.pairKey}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <Link
                    to={ROUTES.profile(req.user.id)}
                    className="text-sm font-bold text-slate-900 hover:text-indigo-600 truncate block"
                  >
                    {req.user.displayName}
                  </Link>
                  <div className="text-xs text-slate-500">
                    @{req.user.username} • {req.mutualFriendCount} bạn chung
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button size="xs" icon={<Check className="w-3.5 h-3.5" />} onClick={() => onAccept(req.user.id)}>
                    Chấp nhận
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => onReject(req.user.id)}>
                    Từ chối
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-sm text-slate-900">Lời mời đã gửi đi ({outgoing.length})</h2>
        {outgoing.length === 0 ? (
          <EmptyState bare>Bạn chưa gửi lời mời nào đang chờ.</EmptyState>
        ) : (
          <div className="space-y-2.5">
            {outgoing.map((req) => (
              <div
                key={req.pairKey}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <Link
                    to={ROUTES.profile(req.user.id)}
                    className="text-sm font-bold text-slate-900 hover:text-indigo-600 truncate block"
                  >
                    {req.user.displayName}
                  </Link>
                  <div className="text-xs text-slate-500">
                    @{req.user.username} • {req.mutualFriendCount} bạn chung
                  </div>
                </div>
                <Button variant="outline-danger" size="xs" onClick={() => onCancel(req.user.id)}>
                  Hủy lời mời
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
