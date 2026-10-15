// Đọc và hiển thị ngày giờ theo giờ Việt Nam, dùng được ở cả server lẫn trình duyệt.
// Nhận: Date, chuỗi ISO ("2026-10-15T08:52:59.121Z"), chuỗi PostgreSQL
// ("2026-10-15 15:52:59.121+07") và chuỗi SQLite cũ ("2026-10-15 08:52:59", coi là UTC).
const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const SQL_DATETIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

export type DateInput = Date | string | number | null | undefined;

export function parseDateTime(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') return parseDateTime(new Date(value));

  let text = value.trim();
  const match = text.match(SQL_DATETIME);
  if (match) {
    const [, date, time, zone] = match;
    // Safari chỉ đọc tối đa 3 chữ số phần nghìn giây
    const clock = time.replace(/(\.\d{3})\d+$/, '$1');
    let offset = 'Z';
    if (zone && zone.toUpperCase() !== 'Z') {
      const digits = zone.replace(':', '');
      offset = `${digits.slice(0, 3)}:${digits.length > 3 ? digits.slice(3, 5) : '00'}`;
    }
    text = `${date}T${clock}${offset}`;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** "15:52" (giờ Việt Nam) hoặc null nếu không đọc được. */
export function formatTimeVN(value: DateInput): string | null {
  const date = parseDateTime(value);
  if (!date) return null;
  return date.toLocaleTimeString('vi-VN', { timeZone: VN_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "15:52 15/10/2026" (giờ Việt Nam) hoặc null nếu không đọc được. */
export function formatDateTimeVN(value: DateInput): string | null {
  const date = parseDateTime(value);
  if (!date) return null;
  const time = formatTimeVN(date);
  const day = date.toLocaleDateString('vi-VN', { timeZone: VN_TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${time} ${day}`;
}
