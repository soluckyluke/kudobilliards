// Nhãn trạng thái giải hiển thị cho người dùng. Lưu ý: status 'draft' = "Đang ghi danh"
// (giải đã công khai, đang nhận cơ thủ) – KHÔNG phải giải nháp ẩn.
export function getTournamentStatusLabel(status: string) {
  if (status === 'completed') return 'Đã kết thúc';
  if (status === 'active') return 'Đang diễn ra';
  return 'Đang ghi danh';
}
