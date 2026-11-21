import { Flame, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import type { AdminUserItem, SimulationScenario } from "../types";

interface AttackSimulatorPanelProps {
  users: AdminUserItem[];
  busy: boolean;
  onSimulate: (input: { userId: string; scenario: SimulationScenario; intensity: number }) => void;
  onReset: () => void;
}

const DEFAULT_TARGET_ID = "00000000-0000-4000-8000-000000000007";

export function AttackSimulatorPanel({ users, busy, onSimulate, onReset }: AttackSimulatorPanelProps) {
  const selectableUsers = users.filter((u) => u.role !== "ADMIN");
  const [userId, setUserId] = useState(DEFAULT_TARGET_ID);
  const [scenario, setScenario] = useState<SimulationScenario>("BRUTE_FORCE");
  const [intensity, setIntensity] = useState(14);

  // Bảo đảm luôn chọn 1 user hợp lệ khi danh sách thay đổi
  useEffect(() => {
    if (selectableUsers.length > 0 && !selectableUsers.some((u) => u.id === userId)) {
      setUserId(selectableUsers[0]!.id);
    }
  }, [selectableUsers, userId]);

  return (
    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 space-y-3 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-400" />
          <h2 className="font-bold text-sm">Bộ Mô phỏng Kịch bản Tấn công (Demo Simulator — Bảo vệ Đồ án)</h2>
        </div>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-indigo-200">
          Bơm sự kiện thời gian thực vào Neo4j
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Tài khoản mục tiêu</label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white"
          >
            {selectableUsers.map((u) => (
              <option key={u.id} value={u.id} className="text-slate-900">
                {u.displayName} (@{u.username})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Kịch bản bất thường</label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as SimulationScenario)}
            className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white"
          >
            <option value="BRUTE_FORCE" className="text-slate-900">
              BRUTE_FORCE (Dò mật khẩu thất bại liên tiếp)
            </option>
            <option value="FRIEND_SPAM" className="text-slate-900">
              FRIEND_SPAM (Gửi kết bạn ồ ạt nhiều người)
            </option>
            <option value="CONTENT_SPAM" className="text-slate-900">
              CONTENT_SPAM (Spam bài viết & bình luận)
            </option>
            <option value="BURST_INTERACTION" className="text-slate-900">
              BURST_INTERACTION (Đột biến cường độ tương tác)
            </option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Cường độ ({intensity} sự kiện/1h)</label>
          <input
            type="range"
            min={8}
            max={35}
            value={intensity}
            onChange={(e) => setIntensity(Number(e.target.value))}
            className="w-full mt-2"
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            disabled={busy || selectableUsers.length === 0}
            onClick={() => onSimulate({ userId, scenario, intensity })}
            className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Mô phỏng tấn công</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onReset}
            title="Xóa toàn bộ sự kiện mô phỏng"
            className="py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
