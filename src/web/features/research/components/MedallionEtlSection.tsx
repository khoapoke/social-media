import { Layers } from "lucide-react";
import { Badge, Card, CardTitle } from "@/shared/ui";
import type { MedallionEtlReport } from "../types";

export function MedallionEtlSection({
  etl,
  title = "1. Kiến trúc Phân tầng Medallion trên Apache Parquet (Snappy)",
}: {
  etl: MedallionEtlReport;
  title?: string;
}) {
  const quarantineEntries = Object.entries(etl.silver.quarantine_breakdown ?? {});

  return (
    <Card padding="lg" className="space-y-4">
      <CardTitle
        icon={<Layers className="w-5 h-5 text-indigo-600" />}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="slate">{etl.dataset}</Badge>
            <Badge tone="indigo">{etl.format}</Badge>
          </div>
        }
      >
        <span className="text-base">{title}</span>
      </CardTitle>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
          <div className="text-xs font-bold text-amber-900 uppercase">Tầng Bronze (Raw)</div>
          <div className="text-2xl font-extrabold text-amber-800">
            {etl.bronze.total_raw_rows.toLocaleString("vi-VN")} dòng thô
          </div>
          <p className="text-xs text-amber-700">
            Lưu nguyên vẹn dữ liệu gốc kèm số thứ tự dòng, mã bản ghi và mốc thời gian nạp.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-100 border border-slate-300 space-y-1">
          <div className="text-xs font-bold text-slate-800 uppercase">Tầng Silver & Vùng Cách ly (Quarantine)</div>
          <div className="text-2xl font-extrabold text-slate-900">
            {etl.silver.unique_edges.toLocaleString("vi-VN")} cạnh sạch{" "}
            <span className="text-xs font-semibold text-rose-600">
              ({etl.silver.quarantined_rows} dòng cách ly)
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Đã gộp {etl.silver.duplicate_edges_merged} cạnh trùng/đảo chiều
            {quarantineEntries.length > 0
              ? ` • Chi tiết lỗi: ${quarantineEntries.map(([k, v]) => `${k}: ${v}`).join(", ")}`
              : " • Không phát sinh dòng sai định dạng"}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
          <div className="text-xs font-bold text-emerald-900 uppercase">Tầng Gold (Sẵn sàng cho ML)</div>
          <div className="text-2xl font-extrabold text-emerald-800">
            {etl.gold.node_count.toLocaleString("vi-VN")} đỉnh • {etl.gold.edge_count.toLocaleString("vi-VN")} cạnh
          </div>
          <p className="text-xs text-emerald-700 truncate">
            SHA-256 Edges: {etl.gold.edges_sha256.slice(0, 24)}...
          </p>
        </div>
      </div>
    </Card>
  );
}
