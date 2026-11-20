/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng không dấu, chữ thường, gọn khoảng trắng
 * để phục vụ tìm kiếm người dùng nhanh trên chỉ mục Neo4j (searchNormalized).
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function buildUserSearchText(displayName: string, username: string): string {
  return normalizeVietnamese(`${displayName} ${username}`);
}
