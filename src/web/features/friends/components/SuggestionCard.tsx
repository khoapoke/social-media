import { Sparkles, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { formatPercent, formatScore } from "@/shared/lib/format";
import { Avatar, Badge, Button, Card, type BadgeTone } from "@/shared/ui";
import type { FriendSuggestionCandidate } from "../types";

const SOURCE_STYLE: Record<FriendSuggestionCandidate["source"], { tone: BadgeTone; label: string }> = {
  HYBRID_ML: { tone: "violet", label: "HYBRID_ML" },
  GRAPH_REALTIME: { tone: "indigo", label: "GRAPH_REALTIME" },
  COLD_START: { tone: "emerald", label: "COLD_START" },
};

interface SuggestionCardProps {
  candidate: FriendSuggestionCandidate;
  onAddFriend: (targetUserId: string) => void;
  onDismiss: (targetUserId: string) => void;
}

export function SuggestionCard({ candidate, onAddFriend, onDismiss }: SuggestionCardProps) {
  const sourceBadge = SOURCE_STYLE[candidate.source];

  return (
    <Card className="flex flex-col justify-between space-y-4 shadow-xs">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <Link to={ROUTES.profile(candidate.id)} className="flex items-center gap-3 group min-w-0">
            <Avatar name={candidate.displayName} size="lg" />
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 truncate">
                {candidate.displayName}
              </div>
              <div className="text-xs text-slate-500 truncate">@{candidate.username}</div>
            </div>
          </Link>

          <Badge tone={sourceBadge.tone} size="xs">
            {sourceBadge.label}
          </Badge>
        </div>

        {candidate.bio && <p className="text-xs text-slate-600 line-clamp-2">{candidate.bio}</p>}

        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5 text-xs">
          <div className="font-medium text-slate-800 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{candidate.reason}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 pt-1 text-[11px] text-slate-500">
            <div>
              AA: <b className="text-slate-800">{formatScore(candidate.adamicAdar)}</b>
            </div>
            <div>
              Jaccard: <b className="text-slate-800">{formatScore(candidate.jaccard)}</b>
            </div>
            <div>
              ML:{" "}
              <b className="text-violet-700">
                {candidate.mlScore !== null ? formatPercent(candidate.mlScore, 0) : "—"}
              </b>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2">
        <Button
          size="md"
          fullWidth
          icon={<UserPlus className="w-3.5 h-3.5" />}
          onClick={() => onAddFriend(candidate.id)}
        >
          Kết bạn
        </Button>
        <Button
          variant="outline"
          size="md"
          className="border-slate-200 text-slate-600"
          onClick={() => onDismiss(candidate.id)}
          title="Ẩn gợi ý này"
        >
          Ẩn
        </Button>
      </div>
    </Card>
  );
}
