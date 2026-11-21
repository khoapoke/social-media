import { Flag, Globe, Heart, Lock, MessageCircle, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { Avatar, Card } from "@/shared/ui";
import { feedApi } from "../api";
import type { PostItem } from "../types";
import { CommentSection } from "./CommentSection";
import { ReportForm } from "./ReportForm";

interface PostCardProps {
  post: PostItem;
  onUpdated: () => Promise<void> | void;
  onSelectHashtag?: (tag: string) => void;
}

export function PostCard({ post, onUpdated, onSelectHashtag }: PostCardProps) {
  const { user, isAdmin } = useAuth();
  const [liked, setLiked] = useState(post.isLikedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [showComments, setShowComments] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // Đồng bộ lại khi bài viết được refetch từ server
  useEffect(() => {
    setLiked(post.isLikedByMe);
    setLikeCount(post.likeCount);
    setCommentCount(post.commentCount);
  }, [post.id, post.isLikedByMe, post.likeCount, post.commentCount]);

  const toggleLike = async () => {
    try {
      const res = liked ? await feedApi.unlikePost(post.id) : await feedApi.likePost(post.id);
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    } catch {
      // Giữ nguyên trạng thái hiện tại nếu lỗi mạng
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm("Bạn chắc chắn muốn xóa bài viết này?")) return;
    await feedApi.deletePost(post.id);
    await onUpdated();
  };

  const isAuthor = user?.id === post.author.id;
  const canDelete = isAuthor || isAdmin;

  return (
    <Card className="shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <Link to={ROUTES.profile(post.author.id)} className="flex items-center gap-3 group min-w-0">
          <Avatar name={post.author.displayName} />
          <div className="min-w-0">
            <div className="font-semibold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
              {post.author.displayName}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>@{post.author.username}</span>
              <span>•</span>
              <span>{formatDateTime(post.createdAt)}</span>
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

        <div className="flex items-center gap-1 shrink-0">
          {!isAuthor && (
            <button
              type="button"
              onClick={() => setShowReport((v) => !v)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors cursor-pointer"
              title="Báo cáo bài viết"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => void handleDeletePost()}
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

      {showReport && <ReportForm postId={post.id} onSubmitted={() => setShowReport(false)} />}

      <div className="pt-2 border-t border-slate-100 flex items-center gap-4">
        <button
          type="button"
          onClick={() => void toggleLike()}
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors cursor-pointer",
            liked ? "bg-rose-50 text-rose-600" : "text-slate-600 hover:bg-slate-100"
          )}
        >
          <Heart className={cn("w-4 h-4", liked && "fill-rose-600")} />
          <span>{likeCount} Thích</span>
        </button>

        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{commentCount} Bình luận</span>
        </button>
      </div>

      {showComments && (
        <CommentSection
          postId={post.id}
          postAuthorId={post.author.id}
          onCountDelta={(delta) => setCommentCount((c) => Math.max(0, c + delta))}
        />
      )}
    </Card>
  );
}
