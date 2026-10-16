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

// ── Ô nhập datetime-local: luôn hiểu là GIỜ VIỆT NAM (+07:00), không phụ thuộc múi giờ máy ──
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** "2026-10-20T19:00" (giờ VN) → Date (2026-10-20T12:00:00Z). Sai định dạng/ngày không có thật → null. */
export function parseVnLocalInput(value: string | null | undefined): Date | null {
  const match = String(value ?? '').trim().match(LOCAL_INPUT);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match.map(Number) as unknown as number[];
  if (h > 23 || mi > 59 || (s || 0) > 59) return null;
  const utc = Date.UTC(y, mo - 1, d, h, mi, s || 0) - VN_OFFSET_MS;
  const date = new Date(utc);
  // Chặn ngày không tồn tại (vd 31/02) và năm vô lý
  const back = new Date(utc + VN_OFFSET_MS);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  if (y < 2000 || y > 2100) return null;
  return date;
}

/** Date/chuỗi DB → "2026-10-20T19:00" (giờ VN) để điền sẵn vào ô datetime-local. */
export function toVnLocalInput(value: DateInput): string {
  const date = parseDateTime(value);
  if (!date) return '';
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAY_LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export type WeekdayStyle = 'short' | 'long';

function vnParts(date: Date, weekday: WeekdayStyle) {
  // Dịch sang giờ VN rồi đọc bằng getUTC* → đúng ngày/thứ VN bất kể múi giờ máy
  const shifted = new Date(date.getTime() + VN_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
    dayMonth: `${pad(shifted.getUTCDate())}/${pad(shifted.getUTCMonth() + 1)}`,
    year: shifted.getUTCFullYear(),
    wd: (weekday === 'long' ? WEEKDAY_LONG : WEEKDAY_SHORT)[shifted.getUTCDay()],
  };
}

/** Thứ theo giờ VN: "T3" (short) hoặc "Thứ Ba" (long). */
export function weekdayVN(value: DateInput, style: WeekdayStyle = 'short'): string | null {
  const date = parseDateTime(value);
  return date ? vnParts(date, style).wd : null;
}

/**
 * Lịch giải theo giờ VN, có thứ:
 * short – cùng ngày "19:00 – 23:00 · T3, 20/10/2026"; khác ngày "19:00 T3 20/10 → 22:00 T4 21/10/2026"
 * long  – cùng ngày "19:00 – 23:00 · Thứ Ba, 20/10/2026"; khác ngày "19:00 Thứ Ba 20/10 → 22:00 Thứ Tư 21/10/2026"
 * khác năm → ghi năm cả hai đầu; chưa có lịch → null.
 */
export function formatScheduleVN(startsAt: DateInput, endsAt: DateInput, weekday: WeekdayStyle = 'short'): string | null {
  const start = parseDateTime(startsAt);
  if (!start) return null;
  const s = vnParts(start, weekday);
  const end = parseDateTime(endsAt);
  if (!end) return `${s.time} · ${s.wd}, ${s.dayMonth}/${s.year}`;
  const e = vnParts(end, weekday);
  if (s.dayMonth === e.dayMonth && s.year === e.year) return `${s.time} – ${e.time} · ${s.wd}, ${s.dayMonth}/${s.year}`;
  if (s.year === e.year) return `${s.time} ${s.wd} ${s.dayMonth} → ${e.time} ${e.wd} ${e.dayMonth}/${e.year}`;
  return `${s.time} ${s.wd} ${s.dayMonth}/${s.year} → ${e.time} ${e.wd} ${e.dayMonth}/${e.year}`;
}
