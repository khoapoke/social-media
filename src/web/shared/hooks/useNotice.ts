import { useCallback, useState } from "react";
import { getErrorMessage } from "@/shared/api";
import type { AlertTone, Notice } from "@/shared/ui/Alert";

/**
 * Quản lý thông báo kết quả thao tác (thành công / lỗi) trên 1 trang.
 *
 * const { notice, clear, run } = useNotice();
 * await run(() => friendsApi.accept(id), "Đã chấp nhận lời mời!");
 * <NoticeBanner notice={notice} onClose={clear} />
 */
export function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);

  const notify = useCallback((tone: AlertTone, text: string) => setNotice({ tone, text }), []);

  const fail = useCallback(
    (err: unknown, fallback?: string) =>
      setNotice({ tone: "error", text: getErrorMessage(err, fallback) }),
    []
  );

  const clear = useCallback(() => setNotice(null), []);

  /** Chạy 1 thao tác, tự hiển thị lỗi nếu thất bại. Trả về true nếu thành công. */
  const run = useCallback(
    async (action: () => Promise<unknown>, successText?: string): Promise<boolean> => {
      try {
        await action();
        if (successText) setNotice({ tone: "success", text: successText });
        return true;
      } catch (err) {
        setNotice({ tone: "error", text: getErrorMessage(err) });
        return false;
      }
    },
    []
  );

  return { notice, notify, fail, clear, run };
}
