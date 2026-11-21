import { Globe, Lock, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { getErrorMessage } from "@/shared/api";
import { Alert, Button, Card } from "@/shared/ui";
import { feedApi } from "../api";
import type { PostVisibility } from "../types";

interface PostComposerProps {
  onCreated: () => Promise<void> | void;
}

export function PostComposer({ onCreated }: PostComposerProps) {
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setPosting(true);
    setError(null);
    try {
      await feedApi.createPost({ content: trimmed, visibility });
      setContent("");
      await onCreated();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể đăng bài viết"));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Card className="shadow-xs">
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Bạn đang nghĩ gì? Thêm #hashtag như #neo4j #bigdata #pyspark..."
          className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
        />

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 font-medium"
            onClick={() => setVisibility((v) => (v === "PUBLIC" ? "FRIENDS_ONLY" : "PUBLIC"))}
            icon={
              visibility === "PUBLIC" ? (
                <Globe className="w-3.5 h-3.5 text-indigo-600" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-600" />
              )
            }
          >
            {visibility === "PUBLIC" ? "Công khai" : "Chỉ bạn bè"}
          </Button>

          <Button
            type="submit"
            size="md"
            disabled={posting || !content.trim()}
            icon={<Send className="w-3.5 h-3.5" />}
          >
            {posting ? "Đang đăng..." : "Đăng bài"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
