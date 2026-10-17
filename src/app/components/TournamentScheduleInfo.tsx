// Hiển thị lịch + địa điểm giải (dùng chung cho trang chủ, dashboard, trang CLB, trang khán giả, trang quản lý).
// Không dùng hook → dùng được trong cả server component lẫn client component.
import { formatScheduleVN, type DateInput } from '@/lib/datetime';

export type ScheduleFields = {
  starts_at?: DateInput;
  ends_at?: DateInput;
  venue_name?: string | null;
  venue_address?: string | null;
};

/** "📍 <tên cơ sở> · <địa chỉ>" · cơ sở chính: "📍 <địa chỉ>" · không có địa chỉ → null */
export function formatVenueText(t: ScheduleFields): string | null {
  const address = t.venue_address?.trim();
  if (!address) return null;
  const name = t.venue_name?.trim();
  return name ? `${name} · ${address}` : address;
}

export function googleMapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

const clamp = (lines: number) => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical' as const,
  overflow: 'hidden',
  overflowWrap: 'anywhere' as const,
});

export function TournamentScheduleInfo({
  tournament,
  compact = true,
  showDirections = false,
  color = 'var(--text-muted)',
  fontSize = '0.85rem',
}: {
  tournament: ScheduleFields;
  /** true: địa chỉ tối đa 2 dòng có "…"; false: hiện đầy đủ */
  compact?: boolean;
  showDirections?: boolean;
  color?: string;
  fontSize?: string;
}) {
  const schedule = formatScheduleVN(tournament.starts_at, tournament.ends_at);
  const venue = formatVenueText(tournament);
  return (
    <div className="kudo-schedule-info" style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem', color, fontSize, lineHeight: 1.35, fontWeight: 400, minWidth: 0 }}>
      <span style={{ overflowWrap: 'anywhere' }}>🕒 {schedule ?? 'Chưa cập nhật lịch'}</span>
      {venue && (
        <span style={compact ? clamp(2) : { overflowWrap: 'anywhere' }} title={compact ? venue : undefined}>
          📍 {venue}
        </span>
      )}
      {venue && showDirections && tournament.venue_address && (
        <a
          href={googleMapsUrl(tournament.venue_address.trim())}
          target="_blank"
          rel="noopener noreferrer"
          className="kudo-tap"
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            marginTop: '0.15rem',
            padding: '0.2rem 0.65rem',
            borderRadius: '999px',
            border: '1px solid rgba(56,189,248,0.4)',
            background: 'rgba(14,165,233,0.12)',
            color: '#7dd3fc',
            fontWeight: 500,
            fontSize: '0.78rem',
            textDecoration: 'none',
          }}
        >
          🧭 Chỉ đường
        </a>
      )}
    </div>
  );
}
