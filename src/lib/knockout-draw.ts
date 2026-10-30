import type { Match } from '@/app/actions';

export type KnockoutDrawMode = 'keep' | 'random' | 'manual';
export type KnockoutSeed = { playerId: string; seed: number };

// Shared with the original tournament draw so both stages use the same seed positions.
export function getStandardSeedOrder(powerOf2: number): number[] {
  if (powerOf2 <= 1) return [1];
  let matches = [1, 2];
  for (let p = 2; p < powerOf2; p *= 2) {
    const nextMatches: number[] = [];
    for (const seed of matches) nextMatches.push(seed, p * 2 + 1 - seed);
    matches = nextMatches;
  }
  return matches;
}

export function getKnockoutSlots(matches: Match[]): string[] {
  return matches.filter(m => m.round === 1).sort((a, b) => a.position - b.position)
    .flatMap(m => [m.player1_id!, m.player2_id!]);
}

export function knockoutDrawLockReason(matches: Match[], size: number): string | null {
  if (matches.length !== size - 1) return 'Chặng 2 chưa có sơ đồ đầy đủ.';
  if (matches.some(m => m.status !== 'waiting' || m.winner_id || m.started_at || m.ended_at || m.table_id || m.score1 !== 0 || m.score2 !== 0)) {
    return 'Chặng 2 đã có trận bắt đầu hoặc có dữ liệu thi đấu, không thể sắp lại.';
  }
  const slots = getKnockoutSlots(matches);
  if (slots.length !== size || slots.some(id => !id || id.startsWith('BYE_')) || new Set(slots).size !== size) {
    return `Chặng 2 cần đủ ${size} cơ thủ khác nhau để sắp cặp.`;
  }
  for (let round = 1; round <= Math.log2(size); round++) {
    const rows = matches.filter(m => m.round === round).sort((a, b) => a.position - b.position);
    if (rows.length !== size / 2 ** round || rows.some((m, i) => m.position !== i)) return 'Cấu trúc chặng 2 không hợp lệ.';
    for (const m of rows) {
      if (round > 1 && (m.player1_id || m.player2_id)) return 'Chặng 2 đã có cơ thủ được chuyển vào vòng sau.';
      const next = matches.find(n => n.round === round + 1 && n.position === Math.floor(m.position / 2));
      if (m.next_match_id !== (next?.id ?? null) || m.loser_drop_match_id || m.bracket_type !== (round === Math.log2(size) ? 'grand_final' : 'winners')) {
        return 'Liên kết sơ đồ chặng 2 không hợp lệ.';
      }
    }
  }
  return null;
}

export function validateKnockoutSeeds(slots: string[], seeds: KnockoutSeed[]): string | null {
  const maximum = slots.length / 2;
  if (!Array.isArray(seeds) || seeds.length > maximum) return `Chỉ chọn tối đa ${maximum} hạt giống ở chặng này.`;
  const ids = new Set<string>();
  const ranks = new Set<number>();
  for (const entry of seeds) {
    if (!entry || !slots.includes(entry.playerId)) return 'Hạt giống phải thuộc danh sách cơ thủ chặng 2.';
    if (!Number.isInteger(entry.seed) || entry.seed < 1 || entry.seed > maximum) return `Số hạt giống phải từ 1 đến ${maximum}.`;
    if (ids.has(entry.playerId) || ranks.has(entry.seed)) return 'Cơ thủ hoặc số hạt giống bị trùng.';
    ids.add(entry.playerId);
    ranks.add(entry.seed);
  }
  if (seeds.some(entry => entry.seed > seeds.length)) return 'Số hạt giống cần liên tục từ 1 (ví dụ: 1, 2, 3).';
  return null;
}

export function hasSeededOpeningPair(slots: string[], seeds: KnockoutSeed[]): boolean {
  const ids = new Set(seeds.map(s => s.playerId));
  return slots.some((id, i) => i % 2 === 0 && ids.has(id) && ids.has(slots[i + 1]));
}

export function followsKnockoutSeeding(slots: string[], seeds: KnockoutSeed[]): boolean {
  const order = getStandardSeedOrder(slots.length);
  return seeds.every(s => slots[order.indexOf(s.seed)] === s.playerId);
}
