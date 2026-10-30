// Nội dung thi đấu của giải (FEAT-2) – dùng chung server + trình duyệt. Xem docs/project/04_NGHIEP-VU.md.

export const GAME_TYPES = [
  { value: 'pool_9', label: '9 Bi' },
  { value: 'pool_10', label: '10 Bi' },
  { value: 'pool_8', label: '8 Ball' },
  { value: 'carom_3c', label: 'Carom 3 Băng' },
  { value: 'carom_libre', label: 'Carom Libre' },
  { value: 'snooker', label: 'Snooker' },
] as const;

export const BREAK_RULES = [
  { value: 'alternate', label: 'Phá luân phiên' },
  { value: 'winner', label: 'Thắng phá' },
  { value: 'loser', label: 'Thua phá' },
] as const;

/** Thứ tự hạng cơ thủ đang dùng trong hệ thống (A cao nhất → K). */
export const RANK_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'] as const;

export const MAX_PLAYERS_MIN = 2;
export const MAX_PLAYERS_MAX = 256;
export const RACE_TO_MIN = 1;
export const RACE_TO_MAX = 99;

export type CompetitionFields = {
  game_type?: string | null;
  rank_from?: string | null;
  rank_to?: string | null;
  break_rule?: string | null;
  race_to?: number | null;
};

const labelOf = (list: readonly { value: string; label: string }[], value?: string | null) =>
  list.find(item => item.value === value)?.label ?? null;

export const gameTypeLabel = (value?: string | null) => labelOf(GAME_TYPES, value);
export const breakRuleLabel = (value?: string | null) => labelOf(BREAK_RULES, value);

/** "Mở rộng" (cả hai trống) · "Hạng H" (trùng) · "Hạng A–K" (từ hạng – đến hạng, gạch nối dài) */
export function rankRangeLabel(from?: string | null, to?: string | null): string {
  if (!from && !to) return 'Mở rộng';
  if (from && to && from === to) return `Hạng ${from}`;
  if (!from || !to) return `Hạng ${from || to}`;
  return `Hạng ${from}–${to}`;
}

/** "9 Bi • Hạng H–I • Phá luân phiên • Chạm 7" · giải cũ chưa có nội dung → null (ẩn). */
export function competitionLabel(t: CompetitionFields): string | null {
  const game = gameTypeLabel(t.game_type);
  if (!game) return null;
  const parts = [game, rankRangeLabel(t.rank_from, t.rank_to)];
  const brk = breakRuleLabel(t.break_rule);
  if (brk) parts.push(brk);
  if (t.race_to) parts.push(`Chạm ${t.race_to}`);
  return parts.join(' • ');
}
