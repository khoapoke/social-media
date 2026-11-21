import { ArrowRight, Database, Network, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDateTime, formatPercent, formatScore } from "@/shared/lib/format";
import { Badge, Button, Card, CardTitle, EmptyState, Select, StatCard } from "@/shared/ui";
import type { Neo4jSyncStatusResponse } from "../types";
import { MedallionEtlSection } from "./MedallionEtlSection";

interface Neo4jAppliedTabProps {
  sync: Neo4jSyncStatusResponse;
  onRefresh: () => void;
  refreshing?: boolean;
}

/** Tab 2: Kết quả áp dụng mô hình đã học từ Facebook SNAP lên cơ sở dữ liệu Neo4j thực tế của ứng dụng */
export function Neo4jAppliedTab({ sync, onRefresh, refreshing }: Neo4jAppliedTabProps) {
  const { liveNeo4jState: live, lastBatchReport: batch, liveRecommendations, liveUserScores } = sync;
  const [selectedUserId, setSelectedUserId] = useState<string>("ALL");

  const sourceUsers = useMemo(() => {
    const map = new Map<string, { id: string; username: string; displayName: string }>();
    for (const r of liveRecommendations) {
      if (!map.has(r.source.id)) map.set(r.source.id, r.source);
    }
    return Array.from(map.values()).sort((a, b) => a.displayName.localeCompare(b.displayName, "vi"));
  }, [liveRecommendations]);

  const filteredRecs = useMemo(
    () =>
      selectedUserId === "ALL"
        ? liveRecommendations
        : liveRecommendations.filter((r) => r.source.id === selectedUserId),
    [liveRecommendations, selectedUserId]
  );

  const lpSummary = batch?.link_prediction_summary;
  const testMetrics = lpSummary?.test_metrics;
  const toPct = (v: number | undefined) => Number(((v ?? 0) * 100).toFixed(1));

  const neo4jChartData = testMetrics
    ? [
        {
          metric: "Precision@5",
          CommonNeighbors: toPct(testMetrics.baseline_common_neighbors.precision_at_5),
          FacebookApplied: toPct(testMetrics.logistic_regression.precision_at_5),
        },
        {
          metric: "Recall@5",
          CommonNeighbors: toPct(testMetrics.baseline_common_neighbors.recall_at_5),
          FacebookApplied: toPct(testMetrics.logistic_regression.recall_at_5),
        },
        {
          metric: "Recall@10",
          CommonNeighbors: toPct(testMetrics.baseline_common_neighbors.recall_at_10),
          FacebookApplied: toPct(testMetrics.logistic_regression.recall_at_10),
        },
        {
          metric: "ROC-AUC",
          CommonNeighbors: toPct(testMetrics.baseline_common_neighbors.roc_auc),
          FacebookApplied: toPct(testMetrics.logistic_regression.roc_auc),
        },
        {
          metric: "Avg Precision",
          CommonNeighbors: toPct(testMetrics.baseline_common_neighbors.average_precision),
          FacebookApplied: toPct(testMetrics.logistic_regression.average_precision),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Banner thông tin Transfer / Đồng bộ Neo4j */}
      <Card padding="lg" className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-0 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <Database className="w-4 h-4" />
              <span>Đồng bộ 2 chiều Neo4j ↔ PySpark (--mode neo4j-sync)</span>
            </div>
            <h2 className="text-lg font-bold">
              Áp dụng Mô hình từ Dataset Facebook lên Đồ thị Người dùng Thực tế
            </h2>
            <p className="text-xs text-slate-300">
              {lpSummary?.inference_mode === "pretrained_transfer"
                ? `Nạp bộ trọng số ${lpSummary.model_version ?? ""} (huấn luyện trên ${lpSummary.trained_nodes?.toLocaleString("vi-VN") ?? 4039} đỉnh / ${lpSummary.trained_edges?.toLocaleString("vi-VN") ?? 88234} cạnh Facebook SNAP) để suy luận gợi ý [:ML_RECOMMENDED] cho tài khoản trên Neo4j.`
                : "Đang sử dụng kết quả đồng bộ gần nhất từ PySpark sang Neo4j."}
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={onRefresh}
            className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Làm mới từ Neo4j
          </Button>
        </div>
      </Card>

      {/* 4 KPI thực tế trên Neo4j */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          tone="indigo"
          label="Cạnh [:ML_RECOMMENDED] trên Neo4j"
          value={live.mlRecommendedEdges}
          hint={batch?.write_back?.model_version ?? "Chưa đồng bộ"}
        />
        <StatCard
          tone="emerald"
          label="Tài khoản ứng dụng đã chấm điểm ML"
          value={live.mlScoredUsers}
          hint={live.lastScoredAt ? formatDateTime(live.lastScoredAt) : "Chưa chạy neo4j-sync"}
        />
        <StatCard
          tone={live.mlFlaggedUsers > 0 ? "rose" : "default"}
          label="Tài khoản bị Isolation Forest gắn cờ"
          value={live.mlFlaggedUsers}
          hint="Kết hợp cùng điểm thời gian thực 1h/24h"
        />
        <StatCard
          label="Snapshot đồ thị Neo4j gần nhất"
          value={
            batch?.snapshot
              ? `${batch.snapshot.user_count ?? 0} user • ${batch.snapshot.edge_count ?? 0} bạn bè`
              : "—"
          }
          hint={batch?.snapshot ? `${batch.snapshot.event_count ?? 0} sự kiện 24h` : "Chạy npm run analytics:sync"}
        />
      </div>

      {/* Medallion ETL trên đồ thị Neo4j */}
      {batch?.medallion_etl && (
        <MedallionEtlSection
          etl={batch.medallion_etl}
          title="1. PySpark Medallion ETL trên Snapshot Đồ thị Neo4j Thực tế"
        />
      )}

      {/* Biểu đồ kiểm chứng mô hình Facebook áp dụng lên Neo4j */}
      {neo4jChartData.length > 0 && (
        <Card padding="lg" className="space-y-4">
          <CardTitle
            icon={<Network className="w-5 h-5 text-indigo-600" />}
            actions={
              <Badge tone="violet">
                {lpSummary?.inference_mode === "pretrained_transfer"
                  ? "Transfer từ Facebook SNAP"
                  : "Huấn luyện cục bộ"}
              </Badge>
            }
          >
            <span className="text-base">
              2. Đánh giá Hiệu năng Áp dụng Mô hình trên Đồ thị Neo4j Thực tế (70/30 Holdout)
            </span>
          </CardTitle>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={neo4jChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                <YAxis unit="%" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="CommonNeighbors" name="Baseline Common Neighbors (%)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="FacebookApplied"
                  name="Mô hình Logistic Regression (Từ Facebook) (%)"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Bảng gợi ý ML thực tế đang lưu trên Neo4j + Điểm bất thường thực tế */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  3. Gợi ý Kết bạn ML thực tế trên Neo4j (Top-5 mỗi tài khoản)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Dữ liệu cạnh [:ML_RECOMMENDED] đang được trộn trực tiếp vào trang Bạn bè & Gợi ý
                </p>
              </div>
            </div>

            <Select
              controlSize="sm"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-auto font-semibold"
            >
              <option value="ALL">Tất cả tài khoản ({sourceUsers.length})</option>
              {sourceUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} (@{u.username})
                </option>
              ))}
            </Select>
          </div>

          {filteredRecs.length === 0 ? (
            <EmptyState bare>
              Chưa có cạnh [:ML_RECOMMENDED] trên Neo4j. Hãy chạy <code>npm run analytics:all</code>.
            </EmptyState>
          ) : (
            <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-2.5">Tài khoản nguồn</th>
                    <th className="p-2.5">Ứng viên gợi ý</th>
                    <th className="p-2.5">Hạng</th>
                    <th className="p-2.5">Bạn chung</th>
                    <th className="p-2.5">Xác suất ML</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecs.map((item) => (
                    <tr key={`${item.source.id}-${item.target.id}`} className="hover:bg-slate-50">
                      <td className="p-2.5 font-semibold text-slate-900">
                        {item.source.displayName}{" "}
                        <span className="text-slate-400 font-normal">@{item.source.username}</span>
                      </td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700">
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          {item.target.displayName}
                          <span className="text-slate-400 font-normal">@{item.target.username}</span>
                        </span>
                      </td>
                      <td className="p-2.5 font-bold text-slate-600">#{item.rank}</td>
                      <td className="p-2.5">{item.mutualFriendCount}</td>
                      <td className="p-2.5 font-bold text-emerald-700">{formatPercent(item.score)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                4. Điểm Bất thường ML trên Tài khoản Ứng dụng ({liveUserScores.length})
              </h3>
              <p className="text-[11px] text-slate-500">Thuộc tính mlAnomalyScore & mlAnomalyFlag lưu trên :User</p>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="p-2.5">Thành viên</th>
                  <th className="p-2.5">Bạn / Gợi ý</th>
                  <th className="p-2.5">ML Score</th>
                  <th className="p-2.5">Cờ ML</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {liveUserScores.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-900">{u.displayName}</div>
                      <div className="text-[11px] text-slate-500">@{u.username}</div>
                    </td>
                    <td className="p-2.5 text-slate-600">
                      {u.friendCount} bạn • {u.mlRecCount} ML
                    </td>
                    <td className="p-2.5 font-bold text-slate-900">{formatScore(u.mlAnomalyScore)}</td>
                    <td className="p-2.5">
                      {u.mlAnomalyFlag === null ? (
                        <Badge size="xs">Chưa chấm</Badge>
                      ) : u.mlAnomalyFlag ? (
                        <Badge tone="rose" size="xs">
                          FLAGGED
                        </Badge>
                      ) : (
                        <Badge tone="emerald" size="xs">
                          NORMAL
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
