import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DependencyList,
  type Dispatch,
  type SetStateAction,
} from "react";
import { getErrorMessage } from "@/shared/api";

export interface AsyncState<T> {
  data: T | undefined;
  /** true trong lúc đang gọi (kể cả khi reload) */
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  /** Cập nhật dữ liệu tại chỗ (optimistic update) không cần gọi lại API */
  setData: Dispatch<SetStateAction<T | undefined>>;
}

/**
 * Gọi 1 hàm async khi mount / khi deps thay đổi và quản lý data - loading - error.
 * Bỏ qua kết quả của các lần gọi cũ (tránh race condition khi đổi bộ lọc nhanh).
 *
 * Ví dụ: const feed = useAsync(() => feedApi.list({ scope }), [scope]);
 */
export function useAsync<T>(
  fn: () => Promise<T>,
  deps: DependencyList,
  options: { enabled?: boolean } = {}
): AsyncState<T> {
  const enabled = options.enabled ?? true;
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const latestCall = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const task = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const callId = ++latestCall.current;
    setLoading(true);
    setError(null);
    try {
      const result = await task();
      if (callId === latestCall.current) setData(result);
    } catch (err) {
      if (callId === latestCall.current) setError(getErrorMessage(err));
    } finally {
      if (callId === latestCall.current) setLoading(false);
    }
  }, [task]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { data, loading, error, reload, setData };
}
