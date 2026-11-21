import { BarChart3, CheckCircle2, Database } from "lucide-react";
import { useEffect, useState } from "react";
import { useAsync, useTabParam } from "@/shared/hooks";
import { formatDateTime } from "@/shared/lib/format";
import { Card, LoadingState, PageHeader, Tabs } from "@/shared/ui";
import { researchApi } from "../api";
import { LinkPredictionSection } from "../components/LinkPredictionSection";
import { MedallionEtlSection } from "../components/MedallionEtlSection";
import { Neo4jAppliedTab } from "../components/Neo4jAppliedTab";
import { OfflineAnomalySection } from "../components/OfflineAnomalySection";

const RESEARCH_TABS = ["facebook", "neo4j"] as const;

export function ResearchPage() {
  const [tab, setTab] = useTabParam(RESEARCH_TABS, "facebook");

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
          Chạy lệnh <code>npm run analytics:all</code> (hoặc <code>npm run analytics:facebook</code>) để khởi tạo gói kết quả PySpark.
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
      <PageHeader
        icon={<BarChart3 className="w-5 h-5" />}
        iconTone="violet"
        title="Phân khu Nghiên cứu Dữ liệu lớn & Học máy PySpark"
        description="Tách biệt kết quả kiểm chứng trên bộ dữ liệu chuẩn Facebook SNAP và kết quả áp dụng thực tế lên cơ sở dữ liệu Neo4j của ứng dụng"
        actions={
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              {
                value: "facebook",
                icon: <BarChart3 className="w-3.5 h-3.5" />,
                label: `Dataset Facebook (${summary.medallionEtl.gold.node_count.toLocaleString("vi-VN")} nút)`,
              },
              {
                value: "neo4j",
                icon: <Database className="w-3.5 h-3.5" />,
                label: `Áp dụng Neo4j Thực tế (${syncStatus.liveUserScores.length} tài khoản)`,
              },
            ]}
          />
        }
      />

      {tab === "facebook" ? (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-violet-950 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
                <BarChart3 className="w-4 h-4" />
                <span>{summary.engine}</span>
              </div>
              <h2 className="text-xl font-bold">{summary.datasetLabel}</h2>
              <p className="text-xs text-slate-300">
                Hạt giống tái lập cố định (seed = {summary.seed}) • Cập nhật lúc {formatDateTime(summary.generatedAt)}
                {summary.datasetSource?.source_url ? ` • Nguồn: ${summary.datasetSource.source_url}` : ""}
              </p>
            </div>

            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Bảo toàn Medallion ETL: {summary.medallionEtl.silver.conservation_verified ? "Hợp lệ" : "Cần kiểm tra"}
              </span>
            </span>
          </div>

          <MedallionEtlSection etl={summary.medallionEtl} />

          <LinkPredictionSection
            linkPrediction={summary.linkPrediction}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
          />

          <OfflineAnomalySection anomalyDetection={summary.anomalyDetection} />
        </div>
      ) : (
        <Neo4jAppliedTab
          sync={syncStatus}
          onRefresh={() => void bundle.reload()}
          refreshing={bundle.loading}
        />
      )}
    </div>
  );
}
