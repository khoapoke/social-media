import { Database, RefreshCw } from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { Badge, Button, Card, CardTitle, StatCard } from "@/shared/ui";
import type { Neo4jSyncStatusResponse } from "../types";

interface Neo4jSyncCardProps {
  sync: Neo4jSyncStatusResponse;
  onRefresh: () => void;
  refreshing?: boolean;
}

/** Hiển thị trạng thái thực tế của dữ liệu ML được ghi ngược vào Neo4j (:ML_RECOMMENDED & mlAnomalyScore) */
export function Neo4jSyncCard({ sync, onRefresh, refreshing }: Neo4jSyncCardProps) {
  const { liveNeo4jState: live, lastBatchReport: batch } = sync;

  return (
    <Card padding="lg" className="space-y-4">
      <CardTitle
        icon={<Database className="w-5 h-5 text-indigo-600" />}
        actions={
          <div className="flex items-center gap-2">
            {batch?.write_back?.model_version && <Badge tone="violet">{batch.write_back.model_version}</Badge>}
            <Button
              variant="outline"
              size="xs"
              disabled={refreshing}
              onClick={onRefresh}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Làm mới Neo4j
            </Button>
          </div>
        }
      >
        <span className="text-base">Trạng thái Đồng bộ 2 chiều Neo4j ↔ PySpark (--mode neo4j-sync)</span>
      </CardTitle>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard compact tone="indigo" label="Cạnh [:ML_RECOMMENDED] trên Neo4j" value={live.mlRecommendedEdges} />
        <StatCard compact tone="emerald" label="Người dùng đã chấm điểm ML" value={live.mlScoredUsers} />
        <StatCard compact tone="rose" label="Tài khoản gắn cờ ML" value={live.mlFlaggedUsers} />
        <StatCard
          compact
          label="Batch Snapshot gần nhất"
          value={batch?.snapshot ? `${batch.snapshot.user_count ?? 0}u / ${batch.snapshot.edge_count ?? 0}e` : "—"}
          hint={live.lastScoredAt ? `Cập nhật ${formatDateTime(live.lastScoredAt)}` : "Chưa chạy neo4j-sync"}
        />
      </div>
    </Card>
  );
}
