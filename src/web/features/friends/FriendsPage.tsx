import {
  Check,
  Search,
  Sparkles,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, apiRequestFull } from "../../shared/apiClient";
import type { FriendSuggestionCandidate, RelationshipStatus } from "../../shared/types";

interface FriendItem {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  interests: string[];
  mutualFriendCount: number;
  since: string;
}

interface FriendRequestItem {
  pairKey: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
  };
  mutualFriendCount: number;
  createdAt: string;
}

interface UserSearchItem {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  interests: string[];
  mutualFriendCount: number;
  relationshipStatus: RelationshipStatus;
}

export function FriendsPage() {
  const [tab, setTab] = useState<"suggestions" | "requests" | "friends" | "search">(
    "suggestions"
  );
  const [suggestions, setSuggestions] = useState<FriendSuggestionCandidate[]>([]);
  const [recMeta, setRecMeta] = useState<{
    total: number;
    graphBasedCount: number;
    coldStartCount: number;
    mlEnhancedCount: number;
  } | null>(null);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserSearchItem[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [recRes, inc, out, fr] = await Promise.all([
      apiRequestFull<
        FriendSuggestionCandidate[],
        {
          total: number;
          graphBasedCount: number;
          coldStartCount: number;
          mlEnhancedCount: number;
        }
      >("/api/v1/recommendations/friends?limit=12"),
      apiRequest<FriendRequestItem[]>("/api/v1/friendships/requests/incoming"),
      apiRequest<FriendRequestItem[]>("/api/v1/friendships/requests/outgoing"),
      apiRequest<FriendItem[]>("/api/v1/friendships"),
    ]);
    setSuggestions(recRes.data);
    if (recRes.meta) setRecMeta(recRes.meta);
    setIncoming(inc);
    setOutgoing(out);
    setFriends(fr);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const res = await apiRequest<UserSearchItem[]>(
      `/api/v1/users?q=${encodeURIComponent(searchQuery)}`
    );
    setSearchResults(res);
  };

  useEffect(() => {
    if (tab === "search") void handleSearch();
  }, [tab]);

  const sendRequest = async (targetUserId: string) => {
    try {
      await apiRequest(`/api/v1/friendships/requests/${targetUserId}`, { method: "POST" });
      setMsg("Đã gửi lời mời kết bạn!");
      await loadAll();
      if (tab === "search") await handleSearch();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Lỗi gửi lời mời");
    }
  };

  const dismissSuggestion = async (targetUserId: string) => {
    await apiRequest(`/api/v1/recommendations/friends/${targetUserId}/dismiss`, {
      method: "POST",
    });
    setSuggestions((prev) => prev.filter((s) => s.id !== targetUserId));
  };

  const acceptRequest = async (requesterId: string) => {
    await apiRequest(`/api/v1/friendships/requests/${requesterId}/accept`, {
      method: "POST",
    });
    setMsg("Đã chấp nhận lời mời kết bạn!");
    await loadAll();
  };

  const rejectRequest = async (requesterId: string) => {
    await apiRequest(`/api/v1/friendships/requests/${requesterId}/reject`, {
      method: "POST",
    });
    await loadAll();
  };

  const cancelRequest = async (targetUserId: string) => {
    await apiRequest(`/api/v1/friendships/requests/${targetUserId}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  const unfriend = async (friendId: string) => {
    if (!window.confirm("Bạn chắc chắn muốn hủy kết bạn?")) return;
    await apiRequest(`/api/v1/friendships/${friendId}`, { method: "DELETE" });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Mạng lưới Bạn bè & Gợi ý Đồ thị</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Duyệt đồ thị Neo4j bậc 2 (Common Neighbors, Jaccard, Adamic–Adar) kết hợp điểm Logistic Regression từ PySpark
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setTab("suggestions")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "suggestions" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Gợi ý kết bạn ({suggestions.length})
          </button>
          <button
            onClick={() => setTab("requests")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "requests" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Lời mời ({incoming.length} đến / {outgoing.length} đi)
          </button>
          <button
            onClick={() => setTab("friends")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "friends" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Bạn bè ({friends.length})
          </button>
          <button
            onClick={() => setTab("search")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "search" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600"
            }`}
          >
            Tìm kiếm không dấu
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium flex items-center justify-between">
          <span>{msg}</span>
          <button onClick={() => setMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {tab === "suggestions" && (
        <div className="space-y-4">
          {recMeta && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-[11px] text-slate-500">Tổng ứng viên đề xuất</div>
                <div className="text-lg font-bold text-slate-900">{recMeta.total}</div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-[11px] text-slate-500">Đồ thị bậc 2 (Bạn chung)</div>
                <div className="text-lg font-bold text-indigo-600">{recMeta.graphBasedCount}</div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-[11px] text-slate-500">Kết hợp ML (Logistic Reg)</div>
                <div className="text-lg font-bold text-violet-600">{recMeta.mlEnhancedCount}</div>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="text-[11px] text-slate-500">Dự phòng Cold-Start</div>
                <div className="text-lg font-bold text-emerald-600">{recMeta.coldStartCount}</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/profile/${s.id}`} className="flex items-center gap-3 group">
                      <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center">
                        {s.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600">
                          {s.displayName}
                        </div>
                        <div className="text-xs text-slate-500">@{s.username}</div>
                      </div>
                    </Link>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        s.source === "HYBRID_ML"
                          ? "bg-violet-100 text-violet-700"
                          : s.source === "GRAPH_REALTIME"
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {s.source}
                    </span>
                  </div>

                  {s.bio && <p className="text-xs text-slate-600 line-clamp-2">{s.bio}</p>}

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5 text-xs">
                    <div className="font-medium text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>{s.reason}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 pt-1 text-[11px] text-slate-500">
                      <div>
                        AA: <b className="text-slate-800">{s.adamicAdar.toFixed(2)}</b>
                      </div>
                      <div>
                        Jaccard: <b className="text-slate-800">{s.jaccard.toFixed(2)}</b>
                      </div>
                      <div>
                        ML:{" "}
                        <b className="text-violet-700">
                          {s.mlScore !== null ? `${(s.mlScore * 100).toFixed(0)}%` : "—"}
                        </b>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => sendRequest(s.id)}
                    className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Kết bạn</span>
                  </button>
                  <button
                    onClick={() => dismissSuggestion(s.id)}
                    className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-medium cursor-pointer"
                    title="Ẩn gợi ý này"
                  >
                    Ẩn
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900">
              Lời mời kết bạn đến ({incoming.length})
            </h2>
            {incoming.length === 0 ? (
              <p className="text-xs text-slate-500">Không có lời mời nào đang chờ.</p>
            ) : (
              incoming.map((req) => (
                <div
                  key={req.pairKey}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/profile/${req.user.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {req.user.displayName}
                    </Link>
                    <div className="text-xs text-slate-500">
                      @{req.user.username} • {req.mutualFriendCount} bạn chung
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => acceptRequest(req.user.id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Chấp nhận
                    </button>
                    <button
                      onClick={() => rejectRequest(req.user.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900">
              Lời mời đã gửi đi ({outgoing.length})
            </h2>
            {outgoing.length === 0 ? (
              <p className="text-xs text-slate-500">Bạn chưa gửi lời mời nào đang chờ.</p>
            ) : (
              outgoing.map((req) => (
                <div
                  key={req.pairKey}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/profile/${req.user.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {req.user.displayName}
                    </Link>
                    <div className="text-xs text-slate-500">
                      @{req.user.username} • {req.mutualFriendCount} bạn chung
                    </div>
                  </div>
                  <button
                    onClick={() => cancelRequest(req.user.id)}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                  >
                    Hủy lời mời
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "friends" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {friends.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Bạn chưa có người bạn nào. Hãy khám phá tab Gợi ý kết bạn!
            </div>
          ) : (
            friends.map((f) => (
              <div
                key={f.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-3"
              >
                <Link to={`/profile/${f.id}`} className="flex items-center gap-3 group">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center">
                    {f.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600">
                      {f.displayName}
                    </div>
                    <div className="text-xs text-slate-500">
                      @{f.username} • {f.mutualFriendCount} bạn chung
                    </div>
                  </div>
                </Link>
                <button
                  onClick={() => unfriend(f.id)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Hủy kết bạn"
                >
                  <UserMinus className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "search" && (
        <div className="space-y-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nhập tên tiếng Việt có dấu hoặc không dấu (vd: nguyen minh, thao vy, hoang nam)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              Tìm kiếm
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {searchResults.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
              >
                <Link to={`/profile/${u.id}`} className="group">
                  <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600">
                    {u.displayName}
                  </div>
                  <div className="text-xs text-slate-500">
                    @{u.username} • {u.mutualFriendCount} bạn chung
                  </div>
                </Link>

                {u.relationshipStatus === "FRIENDS" ? (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Bạn bè
                  </span>
                ) : u.relationshipStatus === "PENDING_SENT" ? (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700">
                    Đã gửi lời mời
                  </span>
                ) : (
                  <button
                    onClick={() => sendRequest(u.id)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Kết bạn
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
