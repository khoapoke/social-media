import {
  Ban,
  Edit3,
  KeyRound,
  Laptop,
  Shield,
  UserCheck,
  UserPlus,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { apiRequest } from "../../shared/apiClient";
import type { PostItem, RelationshipStatus } from "../../shared/types";
import { PostCard } from "../feed/PostCard";

interface UserProfileView {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  role: string;
  status: string;
  friendCount: number;
  postCount: number;
  mutualFriendCount: number;
  relationshipStatus: RelationshipStatus;
  createdAt: string;
}

interface SecurityLogResponse {
  logs: Array<{
    id: string;
    eventType: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
  }>;
  failedLoginsLast24h: number;
  warning: string | null;
}

interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function ProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser, refreshUser } = useAuth();
  const targetId = userId || currentUser?.id || "";
  const isMe = currentUser?.id === targetId;

  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [activeTab, setActiveTab] = useState<"posts" | "security">("posts");
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [interestsInput, setInterestsInput] = useState("");
  const [securityData, setSecurityData] = useState<SecurityLogResponse | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!targetId) return;
    const [p, userPosts] = await Promise.all([
      apiRequest<UserProfileView>(`/api/v1/users/${targetId}`),
      apiRequest<PostItem[]>(`/api/v1/posts/user/${targetId}`),
    ]);
    setProfile(p);
    setPosts(userPosts);
    setDisplayName(p.displayName);
    setBio(p.bio);
    setInterestsInput(p.interests.join(", "));
  }, [targetId]);

  const loadSecurity = useCallback(async () => {
    if (!isMe) return;
    const [sec, sess] = await Promise.all([
      apiRequest<SecurityLogResponse>("/api/v1/users/me/security-logs"),
      apiRequest<SessionItem[]>("/api/v1/auth/sessions"),
    ]);
    setSecurityData(sec);
    setSessions(sess);
  }, [isMe]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (isMe && activeTab === "security") {
      void loadSecurity();
    }
  }, [isMe, activeTab, loadSecurity]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const interests = interestsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await apiRequest("/api/v1/users/me/profile", {
      method: "PATCH",
      body: JSON.stringify({ displayName, bio, interests }),
    });
    setEditing(false);
    setMsg("Đã cập nhật hồ sơ!");
    await Promise.all([loadProfile(), refreshUser()]);
  };

  const handleFriendAction = async () => {
    if (!profile) return;
    if (profile.relationshipStatus === "NONE") {
      await apiRequest(`/api/v1/friendships/requests/${profile.id}`, { method: "POST" });
    } else if (profile.relationshipStatus === "PENDING_RECEIVED") {
      await apiRequest(`/api/v1/friendships/requests/${profile.id}/accept`, { method: "POST" });
    }
    await loadProfile();
  };

  const handleBlock = async () => {
    if (!profile || !window.confirm(`Chặn người dùng @${profile.username}?`)) return;
    await apiRequest(`/api/v1/users/${profile.id}/block`, { method: "POST" });
    setMsg(`Đã chặn @${profile.username}`);
    await loadProfile();
  };

  const handleRevokeSession = async (sessionId: string) => {
    await apiRequest(`/api/v1/auth/sessions/${sessionId}`, { method: "DELETE" });
    await loadSecurity();
  };

  if (!profile) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Đang tải thông tin hồ sơ...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-2xl font-bold flex items-center justify-center shadow-sm">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{profile.displayName}</h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {profile.role}
                </span>
              </div>
              <p className="text-xs text-slate-500">@{profile.username}</p>
              {profile.bio && <p className="text-sm text-slate-700 mt-2">{profile.bio}</p>}
              {profile.interests.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {profile.interests.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isMe ? (
              <button
                onClick={() => setEditing(!editing)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Chỉnh sửa hồ sơ</span>
              </button>
            ) : (
              <>
                {profile.relationshipStatus === "FRIENDS" ? (
                  <span className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" /> Bạn bè
                  </span>
                ) : profile.relationshipStatus === "NONE" ||
                  profile.relationshipStatus === "PENDING_RECEIVED" ? (
                  <button
                    onClick={handleFriendAction}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {profile.relationshipStatus === "PENDING_RECEIVED"
                        ? "Chấp nhận kết bạn"
                        : "Kết bạn"}
                    </span>
                  </button>
                ) : (
                  <span className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-700 text-xs font-semibold">
                    Đã gửi lời mời
                  </span>
                )}

                <button
                  onClick={handleBlock}
                  className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Chặn người dùng"
                >
                  <Ban className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-slate-100 text-center">
          <div>
            <div className="text-lg font-bold text-slate-900">{profile.friendCount}</div>
            <div className="text-xs text-slate-500">Bạn bè</div>
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900">{profile.postCount}</div>
            <div className="text-xs text-slate-500">Bài viết</div>
          </div>
          <div>
            <div className="text-lg font-bold text-indigo-600">{profile.mutualFriendCount}</div>
            <div className="text-xs text-slate-500">Bạn chung</div>
          </div>
        </div>

        {editing && isMe && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 pt-5 border-t border-slate-200 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sở thích (phân cách bằng dấu phẩy — hỗ trợ gợi ý Cold-Start)
                </label>
                <input
                  type="text"
                  value={interestsInput}
                  onChange={(e) => setInterestsInput(e.target.value)}
                  placeholder="neo4j, pyspark, bigdata"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tiểu sử</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              Lưu thay đổi
            </button>
          </form>
        )}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {msg}
        </div>
      )}

      {isMe && (
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab("posts")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === "posts"
                ? "bg-indigo-600 text-white"
                : "bg-white border border-slate-200 text-slate-600"
            }`}
          >
            Bài viết của tôi ({posts.length})
          </button>
          <button
            onClick={() => setActiveTab("security")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              activeTab === "security"
                ? "bg-indigo-600 text-white"
                : "bg-white border border-slate-200 text-slate-600"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Phiên đăng nhập & Nhật ký bảo mật</span>
          </button>
        </div>
      )}

      {activeTab === "posts" ? (
        <div className="space-y-4">
          {posts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Chưa có bài viết nào để hiển thị.
            </div>
          ) : (
            posts.map((p) => <PostCard key={p.id} post={p} onUpdated={loadProfile} />)
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Laptop className="w-4 h-4 text-indigo-600" />
              <span>Phiên đăng nhập đang hoạt động ({sessions.length})</span>
            </h2>
            {sessions.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800">
                    {s.userAgent?.slice(0, 48) ?? "Thiết bị trình duyệt"}
                    {s.isCurrent && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                        Phiên hiện tại
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    IP: {s.ipAddress ?? "local"} • Tạo lúc{" "}
                    {new Date(s.createdAt).toLocaleString("vi-VN")}
                  </div>
                </div>
                {!s.isCurrent && (
                  <button
                    onClick={() => handleRevokeSession(s.id)}
                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                  >
                    Thu hồi
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>Nhật ký sự kiện xác thực (:AuthEvent)</span>
            </h2>
            {securityData?.warning && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {securityData.warning}
              </div>
            )}
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {securityData?.logs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <span
                    className={`font-bold ${
                      log.eventType === "LOGIN_FAILED"
                        ? "text-rose-600"
                        : "text-emerald-700"
                    }`}
                  >
                    {log.eventType}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    {new Date(log.createdAt).toLocaleString("vi-VN")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
