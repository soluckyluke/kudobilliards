// Nhãn trạng thái giải hiển thị cho người dùng. Lưu ý: status 'draft' = "Đang ghi danh"
// (giải đã công khai, đang nhận cơ thủ) – KHÔNG phải giải nháp ẩn.
export function getTournamentStatusLabel(status: string) {
  if (status === 'completed') return 'Đã kết thúc';
  if (status === 'active') return 'Đang diễn ra';
  return 'Đang ghi danh';
}

export function getTournamentFormatLabel(format?: string | null) {
  if (format === 'single_elimination') return '1 mạng (Loại trực tiếp)';
  if (format === 'double_elimination') return '2 mạng';
  if (format === 'double_to_single_top4') return '2 mạng đến Top 8';
  if (format === 'double_to_single_top16') return '2 mạng đến Top 16';
  return 'Giải đấu';
}
