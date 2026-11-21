const LOCALE = "vi-VN";

/** 2026-11-20T07:28:00Z -> "14:28:00 20/11/2026" */
export function formatDateTime(value: string | number | Date): string {
  return new Date(value).toLocaleString(LOCALE);
}

/** 0.8043 -> "80.4%" */
export function formatPercent(ratio: number, fractionDigits = 1): string {
  return `${(ratio * 100).toFixed(fractionDigits)}%`;
}

/** Hiển thị điểm số, null/undefined -> "—" */
export function formatScore(value: number | null | undefined, fractionDigits = 2): string {
  return value === null || value === undefined ? "—" : value.toFixed(fractionDigits);
}

/** Lấy chữ cái đầu để hiển thị avatar */
export function initialOf(name?: string | null): string {
  return name?.trim().charAt(0).toUpperCase() || "?";
}
