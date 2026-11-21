import { Shield } from "lucide-react";
import { useParams } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { feedApi, PostCard } from "@/features/feed";
import { friendsApi } from "@/features/friends";
import { useAsync, useNotice, useTabParam } from "@/shared/hooks";
import { Alert, EmptyState, LoadingState, NoticeBanner, Tabs } from "@/shared/ui";
import { profileApi } from "../api";
import { ProfileHeader } from "../components/ProfileHeader";
import { SecurityPanel } from "../components/SecurityPanel";
import type { UpdateProfileInput } from "../types";

const PROFILE_TABS = ["posts", "security"] as const;

export function ProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser, refreshUser } = useAuth();
  const targetId = userId || currentUser?.id || "";
  const isMe = currentUser?.id === targetId;

  const [activeTab, setActiveTab] = useTabParam(PROFILE_TABS, "posts");
  const { notice, clear, run } = useNotice();

  const bundle = useAsync(
    async () => {
      const [profile, posts] = await Promise.all([
        profileApi.getProfile(targetId),
        feedApi.listByUser(targetId),
      ]);
      return { profile, posts };
    },
    [targetId],
    { enabled: Boolean(targetId) }
  );

  const handleSaveProfile = async (input: UpdateProfileInput): Promise<boolean> => {
    const ok = await run(() => profileApi.updateMyProfile(input), "Đã cập nhật hồ sơ!");
    if (ok) await Promise.all([bundle.reload(), refreshUser()]);
    return ok;
  };

  const handleFriendAction = async () => {
    const profile = bundle.data?.profile;
    if (!profile) return;
    const ok = await run(async () => {
      if (profile.relationshipStatus === "NONE") {
        await friendsApi.sendRequest(profile.id);
      } else if (profile.relationshipStatus === "PENDING_RECEIVED") {
        await friendsApi.acceptRequest(profile.id);
      }
    });
    if (ok) await bundle.reload();
  };

  const handleBlock = async () => {
    const profile = bundle.data?.profile;
    if (!profile || !window.confirm(`Chặn người dùng @${profile.username}?`)) return;
    if (await run(() => profileApi.blockUser(profile.id), `Đã chặn @${profile.username}`)) {
      await bundle.reload();
    }
  };

  if (bundle.error) return <Alert tone="error">{bundle.error}</Alert>;
  if (!bundle.data) return <LoadingState>Đang tải thông tin hồ sơ...</LoadingState>;

  const { profile, posts } = bundle.data;

  return (
    <div className="space-y-6">
      <ProfileHeader
        profile={profile}
        isMe={isMe}
        onSaveProfile={handleSaveProfile}
        onFriendAction={() => void handleFriendAction()}
        onBlock={() => void handleBlock()}
      />

      <NoticeBanner notice={notice} onClose={clear} />

      {isMe && (
        <Tabs
          variant="solid"
          value={activeTab}
          onChange={setActiveTab}
          className="w-fit"
          items={[
            { value: "posts", label: `Bài viết của tôi (${posts.length})` },
            {
              value: "security",
              icon: <Shield className="w-3.5 h-3.5" />,
              label: "Phiên đăng nhập & Nhật ký bảo mật",
            },
          ]}
        />
      )}

      {isMe && activeTab === "security" ? (
        <SecurityPanel />
      ) : posts.length === 0 ? (
        <EmptyState>Chưa có bài viết nào để hiển thị.</EmptyState>
      ) : (
        <div className="space-y-4">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onUpdated={bundle.reload} />
          ))}
        </div>
      )}
    </div>
  );
}
