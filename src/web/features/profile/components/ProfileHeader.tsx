import { Ban, Edit3, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Avatar, Badge, Button, Card, Field, Input, Textarea } from "@/shared/ui";
import type { UpdateProfileInput, UserProfileView } from "../types";

interface ProfileHeaderProps {
  profile: UserProfileView;
  isMe: boolean;
  onSaveProfile: (input: UpdateProfileInput) => Promise<boolean>;
  onFriendAction: () => void;
  onBlock: () => void;
}

export function ProfileHeader({ profile, isMe, onSaveProfile, onFriendAction, onBlock }: ProfileHeaderProps) {
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [interestsInput, setInterestsInput] = useState(profile.interests.join(", "));
  const [saving, setSaving] = useState(false);

  // Đồng bộ form mỗi khi xem hồ sơ khác hoặc reload sau khi lưu
  useEffect(() => {
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setInterestsInput(profile.interests.join(", "));
    setEditing(false);
  }, [profile.id, profile.displayName, profile.bio, profile.interests]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const interests = interestsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setSaving(true);
    try {
      const ok = await onSaveProfile({ displayName: displayName.trim(), bio: bio.trim(), interests });
      if (ok) setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padding="lg" className="shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar name={profile.displayName} size="xl" variant="gradient" shape="rounded" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900">{profile.displayName}</h1>
              <Badge>{profile.role}</Badge>
            </div>
            <p className="text-xs text-slate-500">@{profile.username}</p>
            {profile.bio && <p className="text-sm text-slate-700 mt-2">{profile.bio}</p>}
            {profile.interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {profile.interests.map((tag) => (
                  <Badge key={tag} tone="indigo">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isMe ? (
            <Button
              variant="outline"
              size="md"
              icon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Đóng chỉnh sửa" : "Chỉnh sửa hồ sơ"}
            </Button>
          ) : (
            <>
              {profile.relationshipStatus === "FRIENDS" ? (
                <Badge tone="emerald" size="md" icon={<UserCheck className="w-4 h-4" />}>
                  Bạn bè
                </Badge>
              ) : profile.relationshipStatus === "NONE" || profile.relationshipStatus === "PENDING_RECEIVED" ? (
                <Button size="md" icon={<UserPlus className="w-4 h-4" />} onClick={onFriendAction}>
                  {profile.relationshipStatus === "PENDING_RECEIVED" ? "Chấp nhận kết bạn" : "Kết bạn"}
                </Button>
              ) : profile.relationshipStatus === "BLOCKED_BY_ME" ? (
                <Badge tone="rose" size="md">
                  Đã chặn
                </Badge>
              ) : (
                <Badge tone="amber" size="md">
                  Đã gửi lời mời
                </Badge>
              )}

              {profile.relationshipStatus !== "BLOCKED_BY_ME" && (
                <Button
                  variant="outline-danger"
                  size="icon"
                  className="border-slate-200 text-slate-400"
                  title="Chặn người dùng"
                  onClick={onBlock}
                  icon={<Ban className="w-4 h-4" />}
                />
              )}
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
        <form onSubmit={handleSave} className="mt-5 pt-5 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Tên hiển thị">
              <Input
                controlSize="sm"
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </Field>
            <Field label="Sở thích (phân cách bằng dấu phẩy — hỗ trợ gợi ý Cold-Start)">
              <Input
                controlSize="sm"
                type="text"
                value={interestsInput}
                onChange={(e) => setInterestsInput(e.target.value)}
                placeholder="neo4j, pyspark, bigdata"
              />
            </Field>
          </div>
          <Field label="Tiểu sử">
            <Textarea controlSize="sm" rows={2} value={bio} onChange={(e) => setBio(e.target.value)} />
          </Field>
          <Button type="submit" size="md" disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
        </form>
      )}
    </Card>
  );
}
