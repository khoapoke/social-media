import { Network } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAsync } from "@/shared/hooks";
import { formatPercent, formatScore } from "@/shared/lib/format";
import { Card, CardTitle, Select } from "@/shared/ui";
import { researchApi } from "../api";
import type { ResearchSummaryResponse } from "../types";

interface LinkPredictionSectionProps {
  linkPrediction: ResearchSummaryResponse["linkPrediction"];
  selectedNode: number;
  onSelectNode: (node: number) => void;
}

export function LinkPredictionSection({
  linkPrediction,
  selectedNode,
  onSelectNode,
}: LinkPredictionSectionProps) {
  const nodeRecs = useAsync(() => researchApi.getNodeRecommendations(selectedNode), [selectedNode]);

  const cn = linkPrediction.testMetrics.baseline_common_neighbors;
  const lr = linkPrediction.testMetrics.logistic_regression;

  const toPct = (v: number | undefined) => Number(((v ?? 0) * 100).toFixed(1));

  const chartData = [
    { metric: "Precision@5", CommonNeighbors: toPct(cn.precision_at_5), LogisticRegression: toPct(lr.precision_at_5) },
    { metric: "Recall@5", CommonNeighbors: toPct(cn.recall_at_5), LogisticRegression: toPct(lr.recall_at_5) },
    { metric: "Recall@10", CommonNeighbors: toPct(cn.recall_at_10), LogisticRegression: toPct(lr.recall_at_10) },
    { metric: "ROC-AUC", CommonNeighbors: toPct(cn.roc_auc), LogisticRegression: toPct(lr.roc_auc) },
    { metric: "Avg Precision", CommonNeighbors: toPct(cn.average_precision), LogisticRegression: toPct(lr.average_precision) },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card padding="lg" className="lg:col-span-7 space-y-4">
        <CardTitle icon={<Network className="w-5 h-5 text-indigo-600" />}>
          <span className="text-base">
            2. Dự đoán Liên kết: Logistic Regression (C={linkPrediction.selectedC}) vs Common Neighbors
          </span>
        </CardTitle>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
              <YAxis unit="%" tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="CommonNeighbors" name="Baseline Common Neighbors (%)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar
                dataKey="LogisticRegression"
                name="Logistic Regression 6 Đặc trưng (%)"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
          {Object.entries(linkPrediction.featureWeights).map(([fname, w]) => (
            <div key={fname} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] text-slate-500 truncate">{fname}</div>
              <div className="text-xs font-bold text-indigo-700 mt-0.5">{w}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card padding="lg" className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900">Tra cứu Top-10 Ứng viên theo Nút nguồn</h3>
          <Select
            controlSize="sm"
            value={selectedNode}
            onChange={(e) => onSelectNode(Number(e.target.value))}
            className="w-auto font-semibold"
          >
            {linkPrediction.serving.availableNodes.map((n) => (
              <option key={n} value={n}>
                Nút đồ thị #{n}
              </option>
            ))}
          </Select>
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
              {(nodeRecs.data?.recommendations ?? []).map((r) => (
                <tr key={r.candidate_node} className="hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700">#{r.rank}</td>
                  <td className="p-2.5 font-semibold text-indigo-700">Node {r.candidate_node}</td>
                  <td className="p-2.5 font-bold text-emerald-700">{formatPercent(r.score)}</td>
                  <td className="p-2.5">{r.common_neighbors}</td>
                  <td className="p-2.5">{formatScore(r.adamic_adar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
