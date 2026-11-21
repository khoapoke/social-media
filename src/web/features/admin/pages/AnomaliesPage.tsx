import { RefreshCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useAsync, useNotice } from "@/shared/hooks";
import { Alert, Button, EmptyState, LoadingState, NoticeBanner, PageHeader, StatCard, Tabs } from "@/shared/ui";
import { adminApi } from "../api";
import { AnomalyCard } from "../components/AnomalyCard";
import { AttackSimulatorPanel } from "../components/AttackSimulatorPanel";
import type { AnomalyFilter, SimulationScenario } from "../types";

export function AnomaliesPage() {
  const [filter, setFilter] = useState<AnomalyFilter>("all");
  const [simBusy, setSimBusy] = useState(false);
  const { notice, clear, notify, run } = useNotice();

  const scan = useAsync(() => adminApi.scanAnomalies(filter, 50), [filter]);
  const users = useAsync(() => adminApi.listUsers({ limit: 50 }), []);

  const handleSimulate = async (input: { userId: string; scenario: SimulationScenario; intensity: number }) => {
    setSimBusy(true);
    try {
      const res = await adminApi.simulateAttack(input);
      notify(
        "info",
        `Đã bơm ${res.injectedEvents} sự kiện mô phỏng (${input.scenario}). Bộ quét đã cập nhật điểm bất thường tức thì!`
      );
      await scan.reload();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Mô phỏng thất bại");
    } finally {
      setSimBusy(false);
    }
  };

  const handleResetSimulation = async () => {
    setSimBusy(true);
    try {
      const res = await adminApi.resetSimulation();
      notify("success", `Đã dọn sạch ${res.deletedEvents} sự kiện mô phỏng.`);
      await scan.reload();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Không thể dọn sự kiện mô phỏng");
    } finally {
      setSimBusy(false);
    }
  };

  const handleReview = async (
    targetUserId: string,
    verdict: "CONFIRMED_ANOMALY" | "FALSE_POSITIVE",
    action: "NONE" | "SUSPEND_24H" | "BAN"
  ) => {
    const note =
      verdict === "CONFIRMED_ANOMALY"
        ? `Quản trị viên xác nhận hành vi bất thường (${action})`
        : "Quản trị viên đánh dấu báo động giả (False Positive)";
    const ok = await run(
      () => adminApi.reviewAnomaly(targetUserId, { verdict, action, note }),
      "Đã lưu thẩm định cảnh báo vào Neo4j (:AnomalyReview)!"
    );
    if (ok) await Promise.all([scan.reload(), users.reload()]);
  };

  const summary = scan.data?.summary ?? {
    scannedAccounts: 0,
    highRiskCount: 0,
    suspiciousCount: 0,
    normalCount: 0,
  };
  const items = scan.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ShieldAlert className="w-5 h-5" />}
        iconTone="rose"
        title="Giám sát Bất thường & Demo Simulator"
        description="Phát hiện hành vi bất thường theo cửa sổ trượt 1h/24h kết hợp Isolation Forest & Vòng phản hồi quản trị"
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={() => void scan.reload()}
          >
            Quét lại tức thì
          </Button>
        }
      />

      <NoticeBanner notice={notice} onClose={clear} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Tổng tài khoản đã quét" value={summary.scannedAccounts} />
        <StatCard tone="rose" label="Cảnh báo cao (>= 0.70)" value={summary.highRiskCount} />
        <StatCard tone="amber" label="Nghi ngờ (>= 0.45)" value={summary.suspiciousCount} />
        <StatCard tone="emerald" label="Bình thường (< 0.45)" value={summary.normalCount} />
      </div>

      <AttackSimulatorPanel
        users={users.data ?? []}
        busy={simBusy}
        onSimulate={(input) => void handleSimulate(input)}
        onReset={() => void handleResetSimulation()}
      />

      <Tabs
        variant="solid"
        value={filter}
        onChange={setFilter}
        className="w-fit"
        items={[
          { value: "all", label: "Tất cả thành viên" },
          {
            value: "flagged",
            label: `Tài khoản nghi ngờ (${summary.highRiskCount + summary.suspiciousCount})`,
          },
          { value: "high_risk", label: `Chỉ Cảnh báo cao (${summary.highRiskCount})` },
        ]}
      />

      {scan.error && <Alert tone="error">{scan.error}</Alert>}

      {scan.loading && !scan.data ? (
        <LoadingState>Đang quét hành vi bất thường trên Neo4j...</LoadingState>
      ) : items.length === 0 ? (
        <EmptyState>Không có tài khoản nào khớp bộ lọc hiện tại.</EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <AnomalyCard
              key={item.user.id}
              item={item}
              onReview={(id, verdict, action) => void handleReview(id, verdict, action)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
