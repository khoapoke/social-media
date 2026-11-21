import { ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAsync } from "@/shared/hooks";
import { formatPercent, formatScore } from "@/shared/lib/format";
import { Badge, Button, Card, CardTitle, StatCard } from "@/shared/ui";
import { researchApi } from "../api";
import type { ResearchSummaryResponse } from "../types";

export function OfflineAnomalySection({
  anomalyDetection,
}: {
  anomalyDetection: ResearchSummaryResponse["anomalyDetection"];
}) {
  const [page, setPage] = useState(1);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const anomalies = useAsync(
    () => researchApi.getOfflineAnomalies({ page, limit: 10, onlyFlagged }),
    [page, onlyFlagged]
  );

  const adTest = anomalyDetection.testMetrics;
  const scenarioChartData = Object.entries(anomalyDetection.scenarioBreakdown).map(([name, val]) => ({
    scenario: name,
    TongMau: val.total,
    PhatHien: val.flagged,
  }));

  const pagination = anomalies.data?.pagination;

  return (
    <Card padding="lg" className="space-y-5">
      <CardTitle
        icon={<ShieldAlert className="w-5 h-5 text-rose-600" />}
        actions={
          <Badge tone="rose" size="md">
            Ngưỡng tối ưu τ = {anomalyDetection.selectedThreshold} • {anomalyDetection.totalEventsProcessed} sự kiện
          </Badge>
        }
      >
        <span className="text-base">
          3. Phát hiện Bất thường Ngoại tuyến: PySpark 13 Đặc trưng Cửa sổ trượt + {anomalyDetection.model}
        </span>
      </CardTitle>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard tone="indigo" label="F1-Score (Tập kiểm thử)" value={formatPercent(adTest.f1_score, 2)} />
        <StatCard tone="emerald" label="Độ phủ phát hiện (Recall)" value={formatPercent(adTest.recall, 2)} />
        <StatCard label="Độ chính xác (Precision)" value={formatPercent(adTest.precision, 2)} />
        <StatCard
          label="Ma trận nhầm lẫn (TP / FP / TN / FN)"
          value={`${adTest.tp} / ${adTest.fp} / ${adTest.tn} / ${adTest.fn}`}
        />
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={scenarioChartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="TongMau" name="Tổng số tác nhân trong tập Test" fill="#94a3b8" radius={[6, 6, 0, 0]} />
            <Bar dataKey="PhatHien" name="Số tác nhân bị gắn cờ cảnh báo" fill="#e11d48" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Bảng chi tiết 64 tác nhân kiểm thử của Isolation Forest */}
      <div className="pt-2 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900">
            Chi tiết kết quả dự đoán trên tập Test ({pagination?.total ?? adTest.total} tác nhân)
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyFlagged}
              onChange={(e) => {
                setOnlyFlagged(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Chỉ xem tác nhân bị gắn cờ cảnh báo</span>
          </label>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-2.5">Actor ID</th>
                <th className="p-2.5">Kịch bản</th>
                <th className="p-2.5">Burst</th>
                <th className="p-2.5">1h (Login / FR / Post / Cmt)</th>
                <th className="p-2.5">Anomaly Score</th>
                <th className="p-2.5">Dự đoán / Nhãn thật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(anomalies.data?.items ?? []).map((item) => (
                <tr key={item.actor_id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-mono font-semibold text-slate-800">{item.actor_id}</td>
                  <td className="p-2.5">
                    <Badge tone={item.scenario === "NORMAL" ? "slate" : "amber"} size="xs">
                      {item.scenario}
                    </Badge>
                  </td>
                  <td className="p-2.5 font-semibold text-indigo-700">{formatScore(item.burst_ratio, 1)}x</td>
                  <td className="p-2.5 text-slate-600">
                    {item.login_failed_1h} / {item.friend_req_1h} / {item.post_created_1h} / {item.comment_created_1h}
                  </td>
                  <td className="p-2.5 font-bold text-slate-900">{formatScore(item.anomaly_score)}</td>
                  <td className="p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={item.predicted_anomaly ? "rose" : "emerald"} size="xs">
                        {item.predicted_anomaly ? "FLAGGED" : "NORMAL"}
                      </Badge>
                      <span className="text-[11px] text-slate-500">
                        (thật: {item.true_label === 1 ? "Bất thường" : "Bình thường"})
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Trang {pagination.page} / {pagination.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                icon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                icon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
