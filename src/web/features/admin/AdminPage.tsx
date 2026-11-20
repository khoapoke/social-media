import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  Flame,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../shared/apiClient";

interface AnomalyItem {
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    role: string;
    status: string;
    suspendedUntil: string | null;
  };
  metrics: {
    failedLogins1h: number;
    failedLogins24h: number;
    friendRequests1h: number;
    friendRequests24h: number;
    distinctFriendTargets1h: number;
    posts1h: number;
    posts24h: number;
    comments1h: number;
    comments24h: number;
    distinctCommentTargets1h: number;
    likes1h: number;
    likes24h: number;
    pendingReportsCount: number;
    mlAnomalyScore: number | null;
    mlAnomalyFlag: boolean | null;
  };
  evaluation: {
    realtimeScore: number;
    mlAnomalyScore: number | null;
    mlAnomalyFlag: boolean | null;
    finalScore: number;
    riskLevel: "NORMAL" | "SUSPICIOUS" | "HIGH_RISK";
    riskLabelVi: string;
    totalEvents1h: number;
    totalEvents24h: number;
    burstRatio: number;
    reasons: string[];
  };
  latestReview: {
    id: string;
    verdict: string;
    note: string;
    action: string;
    createdAt: string;
    reviewerUsername: string | null;
  } | null;
}

interface AdminUserItem {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: string;
  status: string;
  friendCount: number;
  postCount: number;
  pendingReportCount: number;
}

interface AdminPostItem {
  id: string;
  content: string;
  visibility: string;
  status: string;
  likeCount: number;
  commentCount: number;
  pendingReportCount: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
  };
}

interface AdminReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  description: string;
  status: string;
  createdAt: string;
  reporter: { username: string; displayName: string };
}

interface AuditLogItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAt: string;
  admin: { username: string; displayName: string };
}

export function AdminPage() {
  const [tab, setTab] = useState<"anomalies" | "users" | "moderation" | "audit">("anomalies");
  const [filter, setFilter] = useState<"all" | "flagged" | "high_risk">("all");
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([]);
  const [summary, setSummary] = useState({
    scannedAccounts: 0,
    highRiskCount: 0,
    suspiciousCount: 0,
    normalCount: 0,
  });
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [posts, setPosts] = useState<AdminPostItem[]>([]);
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Simulator controls
  const [simUserId, setSimUserId] = useState("00000000-0000-4000-8000-000000000007");
  const [simScenario, setSimScenario] = useState<
    "BRUTE_FORCE" | "FRIEND_SPAM" | "CONTENT_SPAM" | "BURST_INTERACTION"
  >("BRUTE_FORCE");
  const [simIntensity, setSimIntensity] = useState(14);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const loadAnomalies = useCallback(async () => {
    const res = await apiRequest<{
      summary: typeof summary;
      items: AnomalyItem[];
    }>(`/api/v1/admin/anomalies?filter=${filter}&limit=50`);
    setSummary(res.summary);
    setAnomalies(res.items);
  }, [filter]);

  const loadUsers = useCallback(async () => {
    const res = await apiRequest<AdminUserItem[]>("/api/v1/admin/users?limit=50");
    setUsers(res);
  }, []);

  const loadModeration = useCallback(async () => {
    const [p, r] = await Promise.all([
      apiRequest<AdminPostItem[]>("/api/v1/admin/posts?limit=30"),
      apiRequest<AdminReportItem[]>("/api/v1/admin/reports?limit=30"),
    ]);
    setPosts(p);
    setReports(r);
  }, []);

  const loadAudit = useCallback(async () => {
    const res = await apiRequest<AuditLogItem[]>("/api/v1/admin/audit-logs?limit=40");
    setAuditLogs(res);
  }, []);

  useEffect(() => {
    void loadAnomalies();
    void loadUsers();
  }, [loadAnomalies, loadUsers]);

  useEffect(() => {
    if (tab === "moderation") void loadModeration();
    if (tab === "audit") void loadAudit();
  }, [tab, loadModeration, loadAudit]);

  const handleSimulate = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ injectedEvents: number }>("/api/v1/admin/simulate-attack", {
        method: "POST",
        body: JSON.stringify({
          userId: simUserId,
          scenario: simScenario,
          intensity: simIntensity,
        }),
      });
      setBanner(
        `Đã bơm ${res.injectedEvents} sự kiện mô phỏng (${simScenario}). Bộ quét đã cập nhật điểm bất thường tức thì!`
      );
      await loadAnomalies();
    } finally {
      setBusy(false);
    }
  };

  const handleResetSimulation = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ deletedEvents: number }>("/api/v1/admin/simulate-attack", {
        method: "DELETE",
      });
      setBanner(`Đã dọn sạch ${res.deletedEvents} sự kiện mô phỏng.`);
      await loadAnomalies();
    } finally {
      setBusy(false);
    }
  };

  const handleReviewAnomaly = async (
    targetUserId: string,
    verdict: "CONFIRMED_ANOMALY" | "FALSE_POSITIVE",
    action: "NONE" | "SUSPEND_24H" | "BAN"
  ) => {
    await apiRequest(`/api/v1/admin/anomalies/${targetUserId}/review`, {
      method: "POST",
      body: JSON.stringify({
        verdict,
        action,
        note:
          verdict === "CONFIRMED_ANOMALY"
            ? `Quản trị viên xác nhận hành vi bất thường (${action})`
            : "Quản trị viên đánh dấu báo động giả (False Positive)",
      }),
    });
    setBanner("Đã lưu thẩm định cảnh báo vào Neo4j (:AnomalyReview)!");
    await Promise.all([loadAnomalies(), loadUsers()]);
  };

  const handleUserStatus = async (
    targetUserId: string,
    status: "ACTIVE" | "SUSPENDED" | "BANNED"
  ) => {
    await apiRequest(`/api/v1/admin/users/${targetUserId}/status`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        suspendHours: 24,
        reason: `Cập nhật trạng thái thành ${status} từ bảng điều khiển Admin`,
      }),
    });
    setBanner(`Đã chuyển trạng thái tài khoản sang ${status}`);
    await Promise.all([loadUsers(), loadAnomalies()]);
  };

  const handlePostStatus = async (
    postId: string,
    status: "ACTIVE" | "HIDDEN" | "DELETED"
  ) => {
    await apiRequest(`/api/v1/admin/posts/${postId}/status`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        reason: `Kiểm duyệt bài viết -> ${status}`,
      }),
    });
    await loadModeration();
  };

  const handleResolveReport = async (
    reportId: string,
    status: "RESOLVED" | "DISMISSED",
    hideTargetPost: boolean
  ) => {
    await apiRequest(`/api/v1/admin/reports/${reportId}`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        resolutionNote: "Đã xử lý trên trang Quản trị",
        hideTargetPost,
      }),
    });
    await loadModeration();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Trung tâm Quản trị & Giám sát Bất thường
            </h1>
            <p className="text-xs text-slate-500">
              Phát hiện hành vi bất thường theo cửa sổ trượt 1h/24h kết hợp Isolation Forest & Vòng phản hồi quản trị
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setTab("anomalies")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === "anomalies" ? "bg-white text-rose-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Giám sát Bất thường & Simulator
          </button>
          <button
            onClick={() => setTab("users")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === "users" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Quản lý Tài khoản ({users.length})
          </button>
          <button
            onClick={() => setTab("moderation")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === "moderation" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Bài viết & Báo cáo
          </button>
          <button
            onClick={() => setTab("audit")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === "audit" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Nhật ký Kiểm toán
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold flex items-center justify-between">
          <span>{banner}</span>
          <button
            onClick={() => setBanner(null)}
            className="text-indigo-600 hover:underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {tab === "anomalies" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <div className="text-xs text-slate-500">Tổng tài khoản đã quét</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {summary.scannedAccounts}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-rose-200 bg-rose-50/40">
              <div className="text-xs text-rose-700 font-medium">Cảnh báo cao (&gt;= 0.70)</div>
              <div className="text-2xl font-bold text-rose-600 mt-1">{summary.highRiskCount}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-200 bg-amber-50/40">
              <div className="text-xs text-amber-700 font-medium">Nghi ngờ (&gt;= 0.45)</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">
                {summary.suspiciousCount}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40">
              <div className="text-xs text-emerald-700 font-medium">Bình thường (&lt; 0.45)</div>
              <div className="text-2xl font-bold text-emerald-600 mt-1">
                {summary.normalCount}
              </div>
            </div>
          </div>

          {/* Demo Simulator */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 space-y-3 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <h2 className="font-bold text-sm">
                  Bộ Mô phỏng Kịch bản Tấn công (Demo Simulator — Bảo vệ Đồ án)
                </h2>
              </div>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-indigo-200">
                Bơm sự kiện thời gian thực vào Neo4j
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Tài khoản mục tiêu</label>
                <select
                  value={simUserId}
                  onChange={(e) => setSimUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white"
                >
                  {users
                    .filter((u) => u.role !== "ADMIN")
                    .map((u) => (
                      <option key={u.id} value={u.id} className="text-slate-900">
                        {u.displayName} (@{u.username})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Kịch bản bất thường</label>
                <select
                  value={simScenario}
                  onChange={(e) =>
                    setSimScenario(e.target.value as typeof simScenario)
                  }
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
                <label className="block text-[11px] text-slate-300 mb-1">
                  Cường độ ({simIntensity} sự kiện/1h)
                </label>
                <input
                  type="range"
                  min={8}
                  max={35}
                  value={simIntensity}
                  onChange={(e) => setSimIntensity(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  onClick={handleSimulate}
                  disabled={busy}
                  className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Mô phỏng tấn công</span>
                </button>
                <button
                  onClick={handleResetSimulation}
                  disabled={busy}
                  className="py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  title="Xóa toàn bộ sự kiện mô phỏng"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filter & Rescan toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  filter === "all" ? "bg-indigo-600 text-white" : "text-slate-600"
                }`}
              >
                Tất cả thành viên
              </button>
              <button
                onClick={() => setFilter("flagged")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  filter === "flagged" ? "bg-rose-600 text-white" : "text-slate-600"
                }`}
              >
                Tài khoản nghi ngờ ({summary.highRiskCount + summary.suspiciousCount})
              </button>
              <button
                onClick={() => setFilter("high_risk")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  filter === "high_risk" ? "bg-rose-600 text-white" : "text-slate-600"
                }`}
              >
                Chỉ Cảnh báo cao ({summary.highRiskCount})
              </button>
            </div>

            <button
              onClick={loadAnomalies}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Quét lại tức thì</span>
            </button>
          </div>

          {/* Anomaly accounts list */}
          <div className="space-y-3">
            {anomalies.map((item) => {
              const ev = item.evaluation;
              const isHigh = ev.riskLevel === "HIGH_RISK";
              const isSusp = ev.riskLevel === "SUSPICIOUS";

              return (
                <div
                  key={item.user.id}
                  className={`bg-white rounded-2xl border p-5 space-y-3 ${
                    isHigh
                      ? "border-rose-300 ring-1 ring-rose-200"
                      : isSusp
                        ? "border-amber-300"
                        : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {item.user.displayName}
                        </span>
                        <span className="text-xs text-slate-500">@{item.user.username}</span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            item.user.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {item.user.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.user.email}</div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Điểm rủi ro tổng hợp</div>
                        <div className="text-lg font-extrabold text-slate-900">
                          {ev.finalScore.toFixed(2)}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            (RT: {ev.realtimeScore.toFixed(2)} | ML:{" "}
                            {ev.mlAnomalyScore !== null ? ev.mlAnomalyScore.toFixed(2) : "—"})
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                          isHigh
                            ? "bg-rose-600 text-white"
                            : isSusp
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {isHigh ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : isSusp ? (
                          <Activity className="w-4 h-4" />
                        ) : (
                          <ShieldCheck className="w-4 h-4" />
                        )}
                        <span>{ev.riskLabelVi}</span>
                      </span>
                    </div>
                  </div>

                  {/* 1h / 24h Sliding Window Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Login sai (1h/24h)</span>
                      <b className="text-slate-900">
                        {item.metrics.failedLogins1h} / {item.metrics.failedLogins24h}
                      </b>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Kết bạn (1h/24h)</span>
                      <b className="text-slate-900">
                        {item.metrics.friendRequests1h} / {item.metrics.friendRequests24h}
                      </b>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Đăng bài (1h/24h)</span>
                      <b className="text-slate-900">
                        {item.metrics.posts1h} / {item.metrics.posts24h}
                      </b>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Bình luận (1h/24h)</span>
                      <b className="text-slate-900">
                        {item.metrics.comments1h} / {item.metrics.comments24h}
                      </b>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Tổng sự kiện 1h</span>
                      <b className="text-slate-900">{ev.totalEvents1h}</b>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Burst Ratio</span>
                      <b className="text-indigo-700">{ev.burstRatio}x</b>
                    </div>
                  </div>

                  {ev.reasons.length > 0 && (
                    <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
                      <div className="text-xs font-bold text-rose-900">
                        Lý do giải thích tường minh:
                      </div>
                      <ul className="list-disc list-inside text-xs text-rose-800 space-y-0.5">
                        {ev.reasons.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.latestReview && (
                    <div className="text-xs text-slate-600 bg-slate-100 px-3 py-2 rounded-xl">
                      <b>Thẩm định gần nhất:</b> {item.latestReview.verdict} (
                      {item.latestReview.action}) — "{item.latestReview.note}" bởi @
                      {item.latestReview.reviewerUsername ?? "admin"}
                    </div>
                  )}

                  {ev.riskLevel !== "NORMAL" && item.user.role !== "ADMIN" && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() =>
                          handleReviewAnomaly(item.user.id, "CONFIRMED_ANOMALY", "SUSPEND_24H")
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Xác nhận vi phạm & Đình chỉ 24h
                      </button>
                      <button
                        onClick={() =>
                          handleReviewAnomaly(item.user.id, "CONFIRMED_ANOMALY", "NONE")
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Xác nhận cảnh báo (Giữ hoạt động)
                      </button>
                      <button
                        onClick={() =>
                          handleReviewAnomaly(item.user.id, "FALSE_POSITIVE", "NONE")
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Đánh dấu Báo động giả (False Positive)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="p-3.5">Thành viên</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">Vai trò</th>
                <th className="p-3.5">Trạng thái</th>
                <th className="p-3.5">Bạn bè / Bài viết</th>
                <th className="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-semibold text-slate-900">
                    {u.displayName}{" "}
                    <span className="text-slate-500 font-normal">@{u.username}</span>
                  </td>
                  <td className="p-3.5 text-slate-600">{u.email}</td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold ${
                        u.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-slate-600">
                    {u.friendCount} bạn • {u.postCount} bài
                  </td>
                  <td className="p-3.5 text-right space-x-1.5">
                    {u.role !== "ADMIN" && (
                      <>
                        {u.status === "ACTIVE" ? (
                          <>
                            <button
                              onClick={() => handleUserStatus(u.id, "SUSPENDED")}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" /> Đình chỉ 24h
                            </button>
                            <button
                              onClick={() => handleUserStatus(u.id, "BANNED")}
                              className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 font-semibold cursor-pointer"
                            >
                              Khóa vĩnh viễn
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleUserStatus(u.id, "ACTIVE")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Unlock className="w-3 h-3" /> Mở khóa
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "moderation" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-600" />
              <span>Hàng đợi Báo cáo Vi phạm ({reports.length})</span>
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có báo cáo nào.</p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      [{r.targetType}] Lý do: {r.reason}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                      {r.status}
                    </span>
                  </div>
                  {r.description && <p className="text-slate-700">"{r.description}"</p>}
                  <div className="text-[11px] text-slate-500">
                    Báo cáo bởi @{r.reporter.username}
                  </div>
                  {r.status === "PENDING" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleResolveReport(r.id, "RESOLVED", true)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                      >
                        Duyệt & Ẩn bài viết
                      </button>
                      <button
                        onClick={() => handleResolveReport(r.id, "DISMISSED", false)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 cursor-pointer"
                      >
                        Bỏ qua
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Quản lý Bài đăng Hệ thống ({posts.length})</span>
            </h2>
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {posts.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {p.author.displayName} (@{p.author.username})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        p.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="text-slate-700 line-clamp-2">{p.content}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-500">
                      {p.likeCount} thích • {p.commentCount} bình luận • {p.pendingReportCount} báo cáo
                    </span>
                    <div className="space-x-1.5">
                      {p.status === "ACTIVE" ? (
                        <button
                          onClick={() => handlePostStatus(p.id, "HIDDEN")}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-semibold cursor-pointer"
                        >
                          Ẩn bài
                        </button>
                      ) : (
                        <button
                          onClick={() => handlePostStatus(p.id, "ACTIVE")}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 font-semibold cursor-pointer"
                        >
                          Khôi phục
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
            <span>Nhật ký Kiểm toán Quản trị (:AuditLog)</span>
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có bản ghi kiểm toán nào.</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-indigo-700 mr-2">{log.action}</span>
                    <span className="text-slate-700">{log.reason}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    @{log.admin.username} • {new Date(log.createdAt).toLocaleString("vi-VN")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
