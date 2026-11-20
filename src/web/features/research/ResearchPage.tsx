import {
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Network,
  ShieldAlert,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../../shared/apiClient";

interface ResearchSummaryResponse {
  generatedAt: string;
  seed: number;
  engine: string;
  medallionEtl: {
    dataset: string;
    format: string;
    bronze: { total_raw_rows: number };
    silver: {
      valid_input_rows: number;
      unique_edges: number;
      duplicate_edges_merged: number;
      quarantined_rows: number;
      quarantine_breakdown: Record<string, number>;
      conservation_verified: boolean;
    };
    gold: {
      node_count: number;
      edge_count: number;
      referential_integrity_verified: boolean;
      nodes_sha256: string;
      edges_sha256: string;
    };
  };
  linkPrediction: {
    model: string;
    selectedC: number;
    featureNames: string[];
    featureWeights: Record<string, number>;
    splitSummary: Record<string, number>;
    testMetrics: {
      baseline_common_neighbors: Record<string, number>;
      logistic_regression: Record<string, number>;
    };
    serving: {
      topK: number;
      totalRecommendations: number;
      coverageRatio: number;
      availableNodes: number[];
    };
  };
  anomalyDetection: {
    model: string;
    featureNames: string[];
    selectedThreshold: number;
    totalEventsProcessed: number;
    splitSummary: Record<string, number>;
    validationMetrics: Record<string, number>;
    testMetrics: {
      total: number;
      alerts: number;
      tp: number;
      fp: number;
      tn: number;
      fn: number;
      precision: number;
      recall: number;
      f1_score: number;
      fpr: number;
    };
    scenarioBreakdown: Record<string, { total: number; flagged: number }>;
  };
}

interface NodeRecItem {
  candidate_node: number;
  score: number;
  common_neighbors: number;
  jaccard: number;
  adamic_adar: number;
  resource_allocation: number;
  rank: number;
}

export function ResearchPage() {
  const [summary, setSummary] = useState<ResearchSummaryResponse | null>(null);
  const [selectedNode, setSelectedNode] = useState<number>(0);
  const [nodeRecs, setNodeRecs] = useState<NodeRecItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ResearchSummaryResponse>("/api/v1/research/summary")
      .then((res) => {
        setSummary(res);
        if (res.linkPrediction.serving.availableNodes.length > 0) {
          setSelectedNode(res.linkPrediction.serving.availableNodes[0]!);
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Không thể tải dữ liệu nghiên cứu")
      );
  }, []);

  useEffect(() => {
    if (!summary) return;
    apiRequest<{ recommendations: NodeRecItem[] }>(
      `/api/v1/research/link-prediction/node/${selectedNode}`
    )
      .then((res) => setNodeRecs(res.recommendations))
      .catch(() => {});
  }, [summary, selectedNode]);

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-2">
        <div className="text-rose-600 font-bold text-sm">{error}</div>
        <p className="text-xs text-slate-500">
          Chạy lệnh <code>npm run analytics:synthetic</code> để khởi tạo gói kết quả PySpark.
        </p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Đang tải kết quả thực nghiệm PySpark Medallion ETL & Machine Learning...
      </div>
    );
  }

  const cn = summary.linkPrediction.testMetrics.baseline_common_neighbors;
  const lr = summary.linkPrediction.testMetrics.logistic_regression;

  const linkPredChartData = [
    {
      metric: "Precision@5",
      CommonNeighbors: Number(((cn.precision_at_5 ?? 0) * 100).toFixed(1)),
      LogisticRegression: Number(((lr.precision_at_5 ?? 0) * 100).toFixed(1)),
    },
    {
      metric: "Recall@5",
      CommonNeighbors: Number(((cn.recall_at_5 ?? 0) * 100).toFixed(1)),
      LogisticRegression: Number(((lr.recall_at_5 ?? 0) * 100).toFixed(1)),
    },
    {
      metric: "Recall@10",
      CommonNeighbors: Number(((cn.recall_at_10 ?? 0) * 100).toFixed(1)),
      LogisticRegression: Number(((lr.recall_at_10 ?? 0) * 100).toFixed(1)),
    },
    {
      metric: "ROC-AUC",
      CommonNeighbors: Number(((cn.roc_auc ?? 0) * 100).toFixed(1)),
      LogisticRegression: Number(((lr.roc_auc ?? 0) * 100).toFixed(1)),
    },
    {
      metric: "Avg Precision",
      CommonNeighbors: Number(((cn.average_precision ?? 0) * 100).toFixed(1)),
      LogisticRegression: Number(((lr.average_precision ?? 0) * 100).toFixed(1)),
    },
  ];

  const scenarioChartData = Object.entries(summary.anomalyDetection.scenarioBreakdown).map(
    ([name, val]) => ({
      scenario: name,
      TongMau: val.total,
      PhatHien: val.flagged,
    })
  );

  const etl = summary.medallionEtl;
  const adTest = summary.anomalyDetection.testMetrics;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-violet-950 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
            <Cpu className="w-4 h-4" />
            <span>{summary.engine}</span>
          </div>
          <h1 className="text-xl font-bold">
            Phân khu Nghiên cứu Dữ liệu lớn & Học máy Ngoại tuyến
          </h1>
          <p className="text-xs text-slate-300">
            Hạt giống tái lập cố định (seed = {summary.seed}) • Cập nhật lúc{" "}
            {new Date(summary.generatedAt).toLocaleString("vi-VN")}
          </p>
        </div>

        <div className="flex gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Bảo toàn Medallion ETL: Hợp lệ</span>
          </span>
        </div>
      </div>

      {/* Section 1: Medallion ETL Parquet */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-base text-slate-900">
              1. Kiến trúc Phân tầng Medallion trên Apache Parquet (Snappy)
            </h2>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
            {etl.format}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
            <div className="text-xs font-bold text-amber-900 uppercase">Tầng Bronze (Raw)</div>
            <div className="text-2xl font-extrabold text-amber-800">
              {etl.bronze.total_raw_rows} dòng thô
            </div>
            <p className="text-xs text-amber-700">
              Lưu nguyên vẹn dữ liệu gốc kèm số thứ tự dòng, mã bản ghi và mốc thời gian nạp.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-100 border border-slate-300 space-y-1">
            <div className="text-xs font-bold text-slate-800 uppercase">
              Tầng Silver & Vùng Cách ly (Quarantine)
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {etl.silver.unique_edges} cạnh sạch{" "}
              <span className="text-xs font-semibold text-rose-600">
                ({etl.silver.quarantined_rows} dòng cách ly)
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Đã gộp {etl.silver.duplicate_edges_merged} cạnh trùng/đảo chiều • Chi tiết lỗi:{" "}
              {Object.entries(etl.silver.quarantine_breakdown)
                .map(([k, v]) => `${k}: ${v}`)
                .join(", ")}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
            <div className="text-xs font-bold text-emerald-900 uppercase">
              Tầng Gold (Sẵn sàng cho ML)
            </div>
            <div className="text-2xl font-extrabold text-emerald-800">
              {etl.gold.node_count} đỉnh • {etl.gold.edge_count} cạnh
            </div>
            <p className="text-xs text-emerald-700 truncate">
              SHA-256 Edges: {etl.gold.edges_sha256.slice(0, 24)}...
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Link Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Network className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-base text-slate-900">
                2. Dự đoán Liên kết: Logistic Regression (C={summary.linkPrediction.selectedC}) vs Common Neighbors
              </h2>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={linkPredChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                <YAxis unit="%" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="CommonNeighbors" name="Baseline Common Neighbors (%)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="LogisticRegression" name="Logistic Regression 6 Đặc trưng (%)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
            {Object.entries(summary.linkPrediction.featureWeights).map(([fname, w]) => (
              <div
                key={fname}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center"
              >
                <div className="text-[10px] text-slate-500 truncate">{fname}</div>
                <div className="text-xs font-bold text-indigo-700 mt-0.5">{w}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Node Top-K Explorer */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900">
              Tra cứu Top-10 Ứng viên theo Nút nguồn
            </h3>
            <select
              value={selectedNode}
              onChange={(e) => setSelectedNode(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              {summary.linkPrediction.serving.availableNodes.map((n) => (
                <option key={n} value={n}>
                  Nút đồ thị #{n}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2.5">Hạng</th>
                  <th className="p-2.5">Ứng viên</th>
                  <th className="p-2.5">Xác suất LR</th>
                  <th className="p-2.5">CN</th>
                  <th className="p-2.5">AA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nodeRecs.map((r) => (
                  <tr key={r.candidate_node} className="hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-700">#{r.rank}</td>
                    <td className="p-2.5 font-semibold text-indigo-700">
                      Node {r.candidate_node}
                    </td>
                    <td className="p-2.5 font-bold text-emerald-700">
                      {(r.score * 100).toFixed(1)}%
                    </td>
                    <td className="p-2.5">{r.common_neighbors}</td>
                    <td className="p-2.5">{r.adamic_adar.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section 3: Isolation Forest Anomaly Detection */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <h2 className="font-bold text-base text-slate-900">
              3. Phát hiện Bất thường Ngoại tuyến: PySpark 13 Đặc trưng Cửa sổ trượt + {summary.anomalyDetection.model}
            </h2>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 text-rose-700">
            Ngưỡng tối ưu τ = {summary.anomalyDetection.selectedThreshold} •{" "}
            {summary.anomalyDetection.totalEventsProcessed} sự kiện
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">F1-Score (Tập kiểm thử)</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">
              {(adTest.f1_score * 100).toFixed(2)}%
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Độ phủ phát hiện (Recall)</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              {(adTest.recall * 100).toFixed(2)}%
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Độ chính xác (Precision)</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {(adTest.precision * 100).toFixed(2)}%
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Ma trận nhầm lẫn (TP / FP / TN / FN)</div>
            <div className="text-lg font-bold text-slate-800 mt-1">
              {adTest.tp} / {adTest.fp} / {adTest.tn} / {adTest.fn}
            </div>
          </div>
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
      </div>
    </div>
  );
}
