import {
  Flag,
  Globe,
  Heart,
  Lock,
  MessageCircle,
  Send,
  Trash2,
} from "lucide-react";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { apiRequest } from "../../shared/apiClient";
import type { CommentItem, PostItem } from "../../shared/types";

interface PostCardProps {
  post: PostItem;
  onUpdated: () => void;
  onSelectHashtag?: (tag: string) => void;
}

export function PostCard({ post, onUpdated, onSelectHashtag }: PostCardProps) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(post.isLikedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDesc, setReportDesc] = useState("");
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const toggleLike = async () => {
    try {
      const res = await apiRequest<{ liked: boolean; likeCount: number }>(
        `/api/v1/likes/posts/${post.id}`,
        { method: liked ? "DELETE" : "POST" }
      );
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    } catch {
      // ignore
    }
  };

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      const list = await apiRequest<CommentItem[]>(`/api/v1/comments/post/${post.id}`);
      setComments(list);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleToggleComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) void loadComments();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      const created = await apiRequest<CommentItem>(`/api/v1/comments/post/${post.id}`, {
        method: "POST",
        body: JSON.stringify({ content: newComment.trim() }),
      });
      setComments((prev) => [...prev, created]);
      setCommentCount((c) => c + 1);
      setNewComment("");
    } catch {
      // ignore
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await apiRequest(`/api/v1/comments/${commentId}`, { method: "DELETE" });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm("Bạn chắc chắn muốn xóa bài viết này?")) return;
    try {
      await apiRequest(`/api/v1/posts/${post.id}`, { method: "DELETE" });
      onUpdated();
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "POST",
          targetId: post.id,
          reason: reportReason,
          description: reportDesc,
        }),
      });
      setReportMsg("Đã gửi báo cáo tới quản trị viên!");
      setTimeout(() => {
        setShowReport(false);
        setReportMsg(null);
      }, 1500);
    } catch (err) {
      setReportMsg(err instanceof Error ? err.message : "Không thể gửi báo cáo");
    }
  };

  const canDelete = user?.id === post.author.id || user?.role === "ADMIN";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/profile/${post.author.id}`} className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center">
            {post.author.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors">
              {post.author.displayName}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>@{post.author.username}</span>
              <span>•</span>
              <span>{new Date(post.createdAt).toLocaleString("vi-VN")}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                {post.visibility === "PUBLIC" ? (
                  <>
                    <Globe className="w-3 h-3" /> Công khai
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" /> Bạn bè
                  </>
                )}
              </span>
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-1">
          {user?.id !== post.author.id && (
            <button
              onClick={() => setShowReport(!showReport)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors cursor-pointer"
              title="Báo cáo bài viết"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
          {canDelete && (
            <button
              onClick={handleDeletePost}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
              title="Xóa bài viết"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{post.content}</p>

      {post.hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectHashtag?.(tag)}
              className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {showReport && (
        <form
          onSubmit={handleSubmitReport}
          className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5"
        >
          <div className="text-xs font-semibold text-amber-900">Báo cáo bài viết vi phạm</div>
          <div className="flex flex-wrap gap-2">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
            >
              <option value="SPAM">Spam / Quảng cáo rác</option>
              <option value="HARASSMENT">Quấy rối / Công kích</option>
              <option value="FAKE_ACCOUNT">Giả mạo</option>
              <option value="INAPPROPRIATE">Nội dung không phù hợp</option>
              <option value="OTHER">Khác</option>
            </select>
            <input
              type="text"
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="Mô tả thêm (tùy chọn)..."
              className="flex-1 min-w-44 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              Gửi báo cáo
            </button>
          </div>
          {reportMsg && <div className="text-xs font-medium text-amber-800">{reportMsg}</div>}
        </form>
      )}

      <div className="pt-2 border-t border-slate-100 flex items-center gap-4">
        <button
          onClick={toggleLike}
          className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
            liked
              ? "bg-rose-50 text-rose-600"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-rose-600" : ""}`} />
          <span>{likeCount} Thích</span>
        </button>

        <button
          onClick={handleToggleComments}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{commentCount} Bình luận</span>
        </button>
      </div>

      {showComments && (
        <div className="pt-3 border-t border-slate-100 space-y-3">
          {loadingComments ? (
            <div className="text-xs text-slate-400">Đang tải bình luận...</div>
          ) : comments.length === 0 ? (
            <div className="text-xs text-slate-400">Chưa có bình luận nào.</div>
          ) : (
            <div className="space-y-2">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs"
                >
                  <div>
                    <Link
                      to={`/profile/${c.author.id}`}
                      className="font-semibold text-slate-900 hover:text-indigo-600 mr-1.5"
                    >
                      {c.author.displayName}
                    </Link>
                    <span className="text-slate-500 text-[11px]">@{c.author.username}</span>
                    <p className="text-slate-700 mt-0.5">{c.content}</p>
                  </div>
                  {(user?.id === c.author.id ||
                    user?.id === post.author.id ||
                    user?.role === "ADMIN") && (
                    <button
                      onClick={() => handleDeleteComment(c.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Xóa bình luận"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Viết bình luận..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Gửi</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
