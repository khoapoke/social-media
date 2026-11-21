import { Hash, X } from "lucide-react";
import { useState } from "react";
import { MiniSuggestionsWidget } from "@/features/friends";
import { useAsync } from "@/shared/hooks";
import { Alert, EmptyState, LoadingState, Tabs } from "@/shared/ui";
import { feedApi } from "../api";
import { PostCard } from "../components/PostCard";
import { PostComposer } from "../components/PostComposer";

export function FeedPage() {
  const [scope, setScope] = useState<"all" | "friends">("all");
  const [hashtag, setHashtag] = useState("");
  const feed = useAsync(() => feedApi.getFeed({ scope, hashtag }), [scope, hashtag]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-5">
        <PostComposer onCreated={feed.reload} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            variant="solid"
            value={scope}
            onChange={setScope}
            items={[
              { value: "all", label: "Khám phá & Bạn bè" },
              { value: "friends", label: "Chỉ Bạn bè" },
            ]}
          />

          {hashtag && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
              <Hash className="w-3.5 h-3.5" />
              <span>{hashtag}</span>
              <button
                type="button"
                onClick={() => setHashtag("")}
                className="ml-1 hover:text-rose-600 cursor-pointer"
                aria-label="Xóa lọc hashtag"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {feed.error && <Alert tone="error">{feed.error}</Alert>}

        {feed.loading && !feed.data ? (
          <LoadingState>Đang tải bảng tin từ đồ thị Neo4j...</LoadingState>
        ) : !feed.data || feed.data.length === 0 ? (
          <EmptyState>Chưa có bài viết nào phù hợp bộ lọc hiện tại.</EmptyState>
        ) : (
          <div className="space-y-4">
            {feed.data.map((post) => (
              <PostCard key={post.id} post={post} onUpdated={feed.reload} onSelectHashtag={setHashtag} />
            ))}
          </div>
        )}
      </div>

      <aside className="lg:col-span-4 space-y-5">
        <MiniSuggestionsWidget />
      </aside>
    </div>
  );
}
