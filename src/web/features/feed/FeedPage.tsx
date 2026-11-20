import {
  Globe,
  Hash,
  Lock,
  Send,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../shared/apiClient";
import type { FriendSuggestionCandidate, PostItem } from "../../shared/types";
import { PostCard } from "./PostCard";

export function FeedPage() {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [suggestions, setSuggestions] = useState<FriendSuggestionCandidate[]>([]);
  const [scope, setScope] = useState<"all" | "friends">("all");
  const [hashtag, setHashtag] = useState<string>("");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "FRIENDS_ONLY">("PUBLIC");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ scope, limit: "25" });
      if (hashtag) q.set("hashtag", hashtag);
      const data = await apiRequest<PostItem[]>(`/api/v1/posts/feed?${q.toString()}`);
      setPosts(data);
    } finally {
      setLoading(false);
    }
  }, [scope, hashtag]);

  const loadMiniSuggestions = useCallback(async () => {
    try {
      const data = await apiRequest<FriendSuggestionCandidate[]>(
        "/api/v1/recommendations/friends?limit=4"
      );
      setSuggestions(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    void loadMiniSuggestions();
  }, [loadMiniSuggestions]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      await apiRequest("/api/v1/posts", {
        method: "POST",
        body: JSON.stringify({ content: content.trim(), visibility }),
      });
      setContent("");
      await loadFeed();
    } finally {
      setPosting(false);
    }
  };

  const handleQuickAddFriend = async (targetId: string) => {
    try {
      await apiRequest(`/api/v1/friendships/requests/${targetId}`, { method: "POST" });
      setSuggestions((prev) => prev.filter((s) => s.id !== targetId));
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-5">
        <form
          onSubmit={handleCreatePost}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3"
        >
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Bạn đang nghĩ gì? Thêm #hashtag như #neo4j #bigdata #pyspark..."
            className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setVisibility(visibility === "PUBLIC" ? "FRIENDS_ONLY" : "PUBLIC")
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {visibility === "PUBLIC" ? (
                  <>
                    <Globe className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Công khai</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Chỉ bạn bè</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={posting || !content.trim()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{posting ? "Đang đăng..." : "Đăng bài"}</span>
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setScope("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === "all"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Khám phá & Bạn bè
            </button>
            <button
              onClick={() => setScope("friends")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === "friends"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Chỉ Bạn bè
            </button>
          </div>

          {hashtag && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
              <Hash className="w-3.5 h-3.5" />
              <span>{hashtag}</span>
              <button
                onClick={() => setHashtag("")}
                className="ml-1 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Đang tải bảng tin từ đồ thị Neo4j...
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Chưa có bài viết nào phù hợp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onUpdated={loadFeed}
                onSelectHashtag={(tag) => setHashtag(tag)}
              />
            ))}
          </div>
        )}
      </div>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-sm text-slate-900">Gợi ý kết bạn đồ thị</h2>
            </div>
            <Link
              to="/friends"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Xem tất cả
            </Link>
          </div>

          {suggestions.length === 0 ? (
            <p className="text-xs text-slate-500">Hiện chưa có gợi ý mới.</p>
          ) : (
            <div className="space-y-3">
              {suggestions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/profile/${s.id}`} className="group">
                      <div className="text-xs font-bold text-slate-900 group-hover:text-indigo-600">
                        {s.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500">@{s.username}</div>
                    </Link>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.source === "HYBRID_ML"
                          ? "bg-violet-100 text-violet-700"
                          : s.source === "GRAPH_REALTIME"
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {s.source === "HYBRID_ML"
                        ? "Graph + ML"
                        : s.source === "GRAPH_REALTIME"
                          ? `AA ${s.adamicAdar.toFixed(2)}`
                          : "Cold-Start"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{s.reason}</p>
                  <button
                    onClick={() => handleQuickAddFriend(s.id)}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Kết bạn</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
