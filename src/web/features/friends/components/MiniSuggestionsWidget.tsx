import { Sparkles, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { useAsync, useNotice } from "@/shared/hooks";
import { formatScore } from "@/shared/lib/format";
import { Badge, Button, Card, EmptyState, NoticeBanner } from "@/shared/ui";
import { friendsApi } from "../api";
import type { FriendSuggestionCandidate } from "../types";

function badgeLabel(candidate: FriendSuggestionCandidate): { tone: "violet" | "indigo" | "emerald"; text: string } {
  if (candidate.source === "HYBRID_ML") return { tone: "violet", text: "Graph + ML" };
  if (candidate.source === "GRAPH_REALTIME") {
    return { tone: "indigo", text: `AA ${formatScore(candidate.adamicAdar)}` };
  }
  return { tone: "emerald", text: "Cold-Start" };
}

/** Widget gợi ý kết bạn thu gọn trên cột phải của Bảng tin */
export function MiniSuggestionsWidget() {
  const { data: suggestions, loading, setData } = useAsync(
    () => friendsApi.getSuggestions(4).then((res) => res.data),
    []
  );
  const { notice, clear, run } = useNotice();

  const handleQuickAdd = async (targetId: string) => {
    const ok = await run(() => friendsApi.sendRequest(targetId));
    if (ok) setData((prev) => prev?.filter((s) => s.id !== targetId));
  };

  return (
    <Card className="shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <h2 className="font-bold text-sm text-slate-900">Gợi ý kết bạn đồ thị</h2>
        </div>
        <Link to={ROUTES.friends} className="text-xs font-semibold text-indigo-600 hover:underline">
          Xem tất cả
        </Link>
      </div>

      <NoticeBanner notice={notice} onClose={clear} />

      {loading && !suggestions ? (
        <EmptyState bare>Đang tính gợi ý đồ thị...</EmptyState>
      ) : !suggestions || suggestions.length === 0 ? (
        <EmptyState bare>Hiện chưa có gợi ý mới.</EmptyState>
      ) : (
        <div className="space-y-3">
          {suggestions.map((s) => {
            const badge = badgeLabel(s);
            return (
              <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Link to={ROUTES.profile(s.id)} className="group min-w-0">
                    <div className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 truncate">
                      {s.displayName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">@{s.username}</div>
                  </Link>
                  <Badge tone={badge.tone} size="xs">
                    {badge.text}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">{s.reason}</p>
                <Button
                  size="sm"
                  fullWidth
                  icon={<UserPlus className="w-3.5 h-3.5" />}
                  onClick={() => void handleQuickAdd(s.id)}
                >
                  Kết bạn
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
