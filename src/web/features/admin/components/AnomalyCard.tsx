import { formatScore } from "@/shared/lib/format";
import { Button, Card } from "@/shared/ui";
import type { AnomalyItem } from "../types";
import { AccountStatusBadge, RiskBadge } from "./RiskBadge";

interface AnomalyCardProps {
  item: AnomalyItem;
  onReview: (
    userId: string,
    verdict: "CONFIRMED_ANOMALY" | "FALSE_POSITIVE",
    action: "NONE" | "SUSPEND_24H" | "BAN"
  ) => void;
}

export function AnomalyCard({ item, onReview }: AnomalyCardProps) {
  const ev = item.evaluation;
  const tone = ev.riskLevel === "HIGH_RISK" ? "danger" : ev.riskLevel === "SUSPICIOUS" ? "warning" : "default";

  return (
    <Card tone={tone} className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-slate-900">{item.user.displayName}</span>
            <span className="text-xs text-slate-500">@{item.user.username}</span>
            <AccountStatusBadge status={item.user.status} />
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{item.user.email}</div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[11px] text-slate-500">Điểm rủi ro tổng hợp</div>
            <div className="text-lg font-extrabold text-slate-900">
              {formatScore(ev.finalScore)}{" "}
              <span className="text-xs font-normal text-slate-500">
                (RT: {formatScore(ev.realtimeScore)} | ML: {formatScore(ev.mlAnomalyScore)})
              </span>
            </div>
          </div>
          <RiskBadge level={ev.riskLevel} label={ev.riskLabelVi} />
        </div>
      </div>

      {/* Cửa sổ trượt 1h / 24h */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
        <div>
          <span className="text-slate-500 block text-[11px]">Login sai (1h/24h)</span>
          <b className="text-slate-900">
            {item.metrics.failedLogins1h} / {item.metrics.failedLogins24h}
          </b>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Kết bạn (1h/24h)</span>
          <b className="text-slate-900">
            {item.metrics.friendRequests1h} / {item.metrics.friendRequests24h}
          </b>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Đăng bài (1h/24h)</span>
          <b className="text-slate-900">
            {item.metrics.posts1h} / {item.metrics.posts24h}
          </b>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Bình luận (1h/24h)</span>
          <b className="text-slate-900">
            {item.metrics.comments1h} / {item.metrics.comments24h}
          </b>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Tổng sự kiện 1h</span>
          <b className="text-slate-900">{ev.totalEvents1h}</b>
        </div>
        <div>
          <span className="text-slate-500 block text-[11px]">Burst Ratio</span>
          <b className="text-indigo-700">{ev.burstRatio}x</b>
        </div>
      </div>

      {ev.reasons.length > 0 && (
        <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
          <div className="text-xs font-bold text-rose-900">Lý do giải thích tường minh:</div>
          <ul className="list-disc list-inside text-xs text-rose-800 space-y-0.5">
            {ev.reasons.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {item.latestReview && (
        <div className="text-xs text-slate-600 bg-slate-100 px-3 py-2 rounded-xl">
          <b>Thẩm định gần nhất:</b> {item.latestReview.verdict} ({item.latestReview.action}) — "
          {item.latestReview.note}" bởi @{item.latestReview.reviewerUsername ?? "admin"}
        </div>
      )}

      {ev.riskLevel !== "NORMAL" && item.user.role !== "ADMIN" && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            variant="danger"
            size="sm"
            onClick={() => onReview(item.user.id, "CONFIRMED_ANOMALY", "SUSPEND_24H")}
          >
            Xác nhận vi phạm & Đình chỉ 24h
          </Button>
          <Button
            variant="warning"
            size="sm"
            onClick={() => onReview(item.user.id, "CONFIRMED_ANOMALY", "NONE")}
          >
            Xác nhận cảnh báo (Giữ hoạt động)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onReview(item.user.id, "FALSE_POSITIVE", "NONE")}
          >
            Đánh dấu Báo động giả (False Positive)
          </Button>
        </div>
      )}
    </Card>
  );
}
