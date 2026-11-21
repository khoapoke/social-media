import { useAsync, useNotice, useTabParam } from "@/shared/hooks";
import { Alert, EmptyState, LoadingState, NoticeBanner, PageHeader, StatCard, Tabs } from "@/shared/ui";
import { friendsApi } from "../api";
import { FriendsListTab } from "../components/FriendsListTab";
import { RequestsTab } from "../components/RequestsTab";
import { SuggestionCard } from "../components/SuggestionCard";
import { UserSearchTab } from "../components/UserSearchTab";

const FRIEND_TABS = ["suggestions", "requests", "friends", "search"] as const;

export function FriendsPage() {
  const [tab, setTab] = useTabParam(FRIEND_TABS, "suggestions");
  const { notice, clear, run } = useNotice();

  const bundle = useAsync(async () => {
    const [recRes, incoming, outgoing, friends] = await Promise.all([
      friendsApi.getSuggestions(12),
      friendsApi.listIncomingRequests(),
      friendsApi.listOutgoingRequests(),
      friendsApi.listFriends(),
    ]);
    return {
      suggestions: recRes.data,
      recMeta: recRes.meta ?? null,
      incoming,
      outgoing,
      friends,
    };
  }, []);

  const sendRequest = async (targetUserId: string) => {
    if (await run(() => friendsApi.sendRequest(targetUserId), "Đã gửi lời mời kết bạn!")) {
      await bundle.reload();
    }
  };

  const dismissSuggestion = async (targetUserId: string) => {
    const ok = await run(() => friendsApi.dismissSuggestion(targetUserId));
    if (ok) {
      bundle.setData((prev) =>
        prev ? { ...prev, suggestions: prev.suggestions.filter((s) => s.id !== targetUserId) } : prev
      );
    }
  };

  const acceptRequest = async (requesterId: string) => {
    if (await run(() => friendsApi.acceptRequest(requesterId), "Đã chấp nhận lời mời kết bạn!")) {
      await bundle.reload();
    }
  };

  const rejectRequest = async (requesterId: string) => {
    if (await run(() => friendsApi.rejectRequest(requesterId))) await bundle.reload();
  };

  const cancelRequest = async (targetUserId: string) => {
    if (await run(() => friendsApi.cancelRequest(targetUserId))) await bundle.reload();
  };

  const unfriend = async (friendId: string) => {
    if (!window.confirm("Bạn chắc chắn muốn hủy kết bạn?")) return;
    if (await run(() => friendsApi.unfriend(friendId), "Đã hủy kết bạn.")) await bundle.reload();
  };

  const suggestions = bundle.data?.suggestions ?? [];
  const recMeta = bundle.data?.recMeta ?? null;
  const incoming = bundle.data?.incoming ?? [];
  const outgoing = bundle.data?.outgoing ?? [];
  const friends = bundle.data?.friends ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mạng lưới Bạn bè & Gợi ý Đồ thị"
        description="Duyệt đồ thị Neo4j bậc 2 (Common Neighbors, Jaccard, Adamic–Adar) kết hợp điểm Logistic Regression từ PySpark"
        actions={
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "suggestions", label: `Gợi ý kết bạn (${suggestions.length})` },
              { value: "requests", label: `Lời mời (${incoming.length} đến / ${outgoing.length} đi)` },
              { value: "friends", label: `Bạn bè (${friends.length})` },
              { value: "search", label: "Tìm kiếm không dấu" },
            ]}
          />
        }
      />

      <NoticeBanner notice={notice} onClose={clear} />

      {bundle.error && <Alert tone="error">{bundle.error}</Alert>}

      {bundle.loading && !bundle.data ? (
        <LoadingState>Đang tải mạng lưới bạn bè từ Neo4j...</LoadingState>
      ) : (
        <>
          {tab === "suggestions" && (
            <div className="space-y-4">
              {recMeta && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard compact label="Tổng ứng viên đề xuất" value={recMeta.total} />
                  <StatCard compact tone="indigo" label="Đồ thị bậc 2 (Bạn chung)" value={recMeta.graphBasedCount} />
                  <StatCard compact tone="violet" label="Kết hợp ML (Logistic Reg)" value={recMeta.mlEnhancedCount} />
                  <StatCard compact tone="emerald" label="Dự phòng Cold-Start" value={recMeta.coldStartCount} />
                </div>
              )}

              {suggestions.length === 0 ? (
                <EmptyState>Hiện chưa có ứng viên gợi ý nào mới.</EmptyState>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {suggestions.map((s) => (
                    <SuggestionCard
                      key={s.id}
                      candidate={s}
                      onAddFriend={(id) => void sendRequest(id)}
                      onDismiss={(id) => void dismissSuggestion(id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "requests" && (
            <RequestsTab
              incoming={incoming}
              outgoing={outgoing}
              onAccept={(id) => void acceptRequest(id)}
              onReject={(id) => void rejectRequest(id)}
              onCancel={(id) => void cancelRequest(id)}
            />
          )}

          {tab === "friends" && <FriendsListTab friends={friends} onUnfriend={(id) => void unfriend(id)} />}

          {tab === "search" && <UserSearchTab onAddFriend={sendRequest} />}
        </>
      )}
    </div>
  );
}
