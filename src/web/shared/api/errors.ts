export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

/** Chuẩn hóa mọi lỗi (ApiClientError, Error, unknown) thành chuỗi hiển thị cho người dùng */
export function getErrorMessage(err: unknown, fallback = "Đã có lỗi xảy ra, vui lòng thử lại"): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
