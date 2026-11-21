import { CheckCircle2, Cpu } from "lucide-react";
import { useEffect, useState } from "react";
import { useAsync } from "@/shared/hooks";
import { formatDateTime } from "@/shared/lib/format";
import { Card, LoadingState } from "@/shared/ui";
import { researchApi } from "../api";
import { LinkPredictionSection } from "../components/LinkPredictionSection";
import { MedallionEtlSection } from "../components/MedallionEtlSection";
import { Neo4jSyncCard } from "../components/Neo4jSyncCard";
import { OfflineAnomalySection } from "../components/OfflineAnomalySection";

export function ResearchPage() {
  const bundle = useAsync(async () => {
    const [summary, syncStatus] = await Promise.all([
      researchApi.getSummary(),
      researchApi.getSyncStatus(),
    ]);
    return { summary, syncStatus };
  }, []);

  const [selectedNode, setSelectedNode] = useState(0);

  useEffect(() => {
    const first = bundle.data?.summary.linkPrediction.serving.availableNodes[0];
    if (first !== undefined) setSelectedNode(first);
  }, [bundle.data?.summary.linkPrediction.serving.availableNodes]);

  if (bundle.error) {
    return (
      <Card padding="lg" className="border-rose-200 text-center space-y-2">
        <div className="text-rose-600 font-bold text-sm">{bundle.error}</div>
        <p className="text-xs text-slate-500">
          Chạy lệnh <code>npm run analytics:synthetic</code> để khởi tạo gói kết quả PySpark.
        </p>
      </Card>
    );
  }

  if (!bundle.data) {
    return <LoadingState>Đang tải kết quả thực nghiệm PySpark Medallion ETL & Machine Learning...</LoadingState>;
  }

  const { summary, syncStatus } = bundle.data;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-violet-950 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
            <Cpu className="w-4 h-4" />
            <span>{summary.engine}</span>
          </div>
          <h1 className="text-xl font-bold">Phân khu Nghiên cứu Dữ liệu lớn & Học máy Ngoại tuyến</h1>
          <p className="text-xs text-slate-300">
            Hạt giống tái lập cố định (seed = {summary.seed}) • Cập nhật lúc {formatDateTime(summary.generatedAt)}
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>Bảo toàn Medallion ETL: {summary.medallionEtl.silver.conservation_verified ? "Hợp lệ" : "Cần kiểm tra"}</span>
        </span>
      </div>

      <Neo4jSyncCard sync={syncStatus} onRefresh={() => void bundle.reload()} refreshing={bundle.loading} />

      <MedallionEtlSection etl={summary.medallionEtl} />

      <LinkPredictionSection
        linkPrediction={summary.linkPrediction}
        selectedNode={selectedNode}
        onSelectNode={setSelectedNode}
      />

      <OfflineAnomalySection anomalyDetection={summary.anomalyDetection} />
    </div>
  );
}
