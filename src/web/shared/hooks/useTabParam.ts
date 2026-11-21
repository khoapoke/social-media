import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Lưu tab đang chọn vào URL (?tab=...) để F5 không mất tab và có thể chia sẻ link.
 *
 * const [tab, setTab] = useTabParam(["posts", "security"] as const, "posts");
 */
export function useTabParam<T extends string>(
  values: readonly T[],
  defaultValue: T,
  key = "tab"
): [T, (next: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key);
  const current = values.find((v) => v === raw) ?? defaultValue;

  const setTab = useCallback(
    (next: T) => {
      setParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === defaultValue) updated.delete(key);
          else updated.set(key, next);
          return updated;
        },
        { replace: true }
      );
    },
    [setParams, defaultValue, key]
  );

  return [current, setTab];
}
