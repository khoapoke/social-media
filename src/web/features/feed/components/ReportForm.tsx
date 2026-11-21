import { useState, type FormEvent } from "react";
import { getErrorMessage } from "@/shared/api";
import { Button, Input, Select } from "@/shared/ui";
import { feedApi } from "../api";
import type { ReportReason } from "../types";

interface ReportFormProps {
  postId: string;
  onSubmitted: () => void;
}

export function ReportForm({ postId, onSubmitted }: ReportFormProps) {
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [description, setDescription] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      await feedApi.reportContent({
        targetType: "POST",
        targetId: postId,
        reason,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      setStatusMsg("Đã gửi báo cáo tới quản trị viên!");
      setTimeout(onSubmitted, 1200);
    } catch (err) {
      setStatusMsg(getErrorMessage(err, "Không thể gửi báo cáo"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
      <div className="text-xs font-semibold text-amber-900">Báo cáo bài viết vi phạm</div>
      <div className="flex flex-wrap gap-2">
        <Select
          controlSize="sm"
          value={reason}
          onChange={(e) => setReason(e.target.value as ReportReason)}
          className="w-auto border-amber-300"
        >
          <option value="SPAM">Spam / Quảng cáo rác</option>
          <option value="HARASSMENT">Quấy rối / Công kích</option>
          <option value="FAKE_ACCOUNT">Giả mạo</option>
          <option value="INAPPROPRIATE">Nội dung không phù hợp</option>
          <option value="OTHER">Khác</option>
        </Select>
        <Input
          controlSize="sm"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả thêm (tùy chọn)..."
          className="flex-1 min-w-44 border-amber-300"
        />
        <Button type="submit" variant="warning" size="sm" disabled={submitting}>
          Gửi báo cáo
        </Button>
      </div>
      {statusMsg && <div className="text-xs font-medium text-amber-800">{statusMsg}</div>}
    </form>
  );
}
