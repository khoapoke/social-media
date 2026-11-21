import { Send, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { getErrorMessage } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { useAsync } from "@/shared/hooks";
import { Alert, Button, Input } from "@/shared/ui";
import { feedApi } from "../api";

interface CommentSectionProps {
  postId: string;
  postAuthorId: string;
  onCountDelta: (delta: number) => void;
}

export function CommentSection({ postId, postAuthorId, onCountDelta }: CommentSectionProps) {
  const { user, isAdmin } = useAuth();
  const comments = useAsync(() => feedApi.listComments(postId), [postId]);
  const [newComment, setNewComment] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const created = await feedApi.addComment(postId, trimmed);
      comments.setData((prev) => [...(prev ?? []), created]);
      onCountDelta(1);
      setNewComment("");
    } catch (err) {
      setActionError(getErrorMessage(err, "Không thể gửi bình luận"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setActionError(null);
    try {
      await feedApi.deleteComment(commentId);
      comments.setData((prev) => prev?.filter((c) => c.id !== commentId));
      onCountDelta(-1);
    } catch (err) {
      setActionError(getErrorMessage(err, "Không thể xóa bình luận"));
    }
  };

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      {(comments.error || actionError) && (
        <Alert tone="error" onClose={() => setActionError(null)}>
          {actionError ?? comments.error}
        </Alert>
      )}

      {comments.loading && !comments.data ? (
        <div className="text-xs text-slate-400">Đang tải bình luận...</div>
      ) : !comments.data || comments.data.length === 0 ? (
        <div className="text-xs text-slate-400">Chưa có bình luận nào.</div>
      ) : (
        <div className="space-y-2">
          {comments.data.map((c) => {
            const canRemove = user?.id === c.author.id || user?.id === postAuthorId || isAdmin;
            return (
              <div key={c.id} className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs">
                <div className="min-w-0">
                  <Link
                    to={ROUTES.profile(c.author.id)}
                    className="font-semibold text-slate-900 hover:text-indigo-600 mr-1.5"
                  >
                    {c.author.displayName}
                  </Link>
                  <span className="text-slate-500 text-[11px]">@{c.author.username}</span>
                  <p className="text-slate-700 mt-0.5 break-words">{c.content}</p>
                </div>
                {canRemove && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.id)}
                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                    title="Xóa bình luận"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <Input
          controlSize="sm"
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Viết bình luận..."
          className="border-slate-200 flex-1"
        />
        <Button type="submit" size="md" disabled={submitting || !newComment.trim()} icon={<Send className="w-3.5 h-3.5" />}>
          Gửi
        </Button>
      </form>
    </div>
  );
}
