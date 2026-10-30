'use server';

import { createHash, randomInt, randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import db from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import type { Match, PublicPlayer, TournamentFormat } from '@/app/actions';
import { followsKnockoutSeeding, getKnockoutSlots, getStandardSeedOrder, hasSeededOpeningPair, knockoutDrawLockReason, validateKnockoutSeeds, type KnockoutDrawMode, type KnockoutSeed } from '@/lib/knockout-draw';

export type KnockoutDrawContext = {
  revision: string;
  size: number;
  slots: string[];
  seeds: KnockoutSeed[];
  players: Pick<PublicPlayer, 'id' | 'name' | 'rank'>[];
};

function shuffledSlots(context: KnockoutDrawContext, seeds: KnockoutSeed[]) {
  const unseeded = context.slots.filter(id => !seeds.some(s => s.playerId === id));
  for (let i = unseeded.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [unseeded[i], unseeded[j]] = [unseeded[j], unseeded[i]];
  }
  let cursor = 0;
  return getStandardSeedOrder(context.size).map(rank => seeds.find(s => s.seed === rank)?.playerId ?? unseeded[cursor++]);
}

async function saveDraw(tournamentId: string, actorId: string, state: { context: KnockoutDrawContext; matches: Match[] }, mode: KnockoutDrawMode, slots: string[], seeds: KnockoutSeed[]) {
  const opening = state.matches.filter(m => m.round === 1).sort((a, b) => a.position - b.position);
  for (const [index, match] of opening.entries()) {
    await db.prepare("UPDATE matches SET player1_id = ?, player2_id = ? WHERE id = ? AND tournament_id = ? AND phase = 'knockout'").run(slots[index * 2], slots[index * 2 + 1], match.id, tournamentId);
  }
  await db.prepare('INSERT INTO knockout_draw_audits (id, tournament_id, actor_id, mode, seeds, previous_slots, slots) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(randomUUID(), tournamentId, actorId, mode, JSON.stringify(seeds), JSON.stringify(state.context.slots), JSON.stringify(slots));
}

function refreshDraw(tournamentId: string) {
  revalidatePath(`/tournament/${tournamentId}`);
  revalidatePath(`/tournament/${tournamentId}/view`);
  revalidatePath(`/tv/${tournamentId}`);
}

async function loadDraw(tournamentId: string, actor: { id: string; role: string }) {
  const tournament = await db.prepare('SELECT owner_id, format, status FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId) as { owner_id: string; format: TournamentFormat; status: string } | undefined;
  if (!tournament || (actor.role !== 'super_admin' && actor.id !== tournament.owner_id)) return { error: 'Bạn không có quyền sắp cặp cho giải này.' };
  if (tournament.status !== 'active') return { error: 'Chỉ sắp cặp chặng 2 khi giải đang diễn ra.' };
  const size = tournament.format === 'double_to_single_top16' ? 16 : tournament.format === 'double_to_single_top4' ? 8 : null;
  if (!size) return { error: 'Giải này không có chặng loại trực tiếp riêng.' };
  const matches = await db.prepare("SELECT * FROM matches WHERE tournament_id = ? AND phase = 'knockout' ORDER BY round, position, id").all(tournamentId) as Match[];
  const reason = knockoutDrawLockReason(matches, size);
  if (reason) return { error: reason };
  const slots = getKnockoutSlots(matches);
  const players = (await db.prepare('SELECT id, name, rank FROM players WHERE tournament_id = ?').all(tournamentId) as KnockoutDrawContext['players']).filter(p => slots.includes(p.id));
  if (players.length !== size) return { error: 'Danh sách cơ thủ chặng 2 không hợp lệ.' };
  const last = await db.prepare('SELECT id, seeds FROM knockout_draw_audits WHERE tournament_id = ? ORDER BY created_at DESC, id DESC LIMIT 1').get(tournamentId) as { id: string; seeds: KnockoutSeed[] } | undefined;
  const revision = createHash('sha256').update(JSON.stringify({ matches, lastId: last?.id ?? null })).digest('hex');
  return { context: { revision, size, slots, seeds: last?.seeds ?? [], players } satisfies KnockoutDrawContext, matches };
}

export async function getKnockoutDraw(tournamentId: string) {
  const actor = await getCurrentUser();
  if (!actor) return { error: 'Vui lòng đăng nhập lại.' };
  return db.transaction(async () => {
    const state = await loadDraw(tournamentId, actor);
    return 'error' in state ? { error: state.error } : { context: state.context };
  })();
}

export async function previewKnockoutDraw(tournamentId: string, revision: string, seeds: KnockoutSeed[]) {
  const actor = await getCurrentUser();
  if (!actor) return { error: 'Vui lòng đăng nhập lại.' };
  return db.transaction(async () => {
    const state = await loadDraw(tournamentId, actor);
    if ('error' in state) return { error: state.error };
    if (revision !== state.context.revision) return { error: 'Sơ đồ đã thay đổi. Vui lòng tải lại trang trước khi tiếp tục.' };
    const error = validateKnockoutSeeds(state.context.slots, seeds);
    if (error) return { error };
    return { slots: shuffledSlots(state.context, seeds) };
  })();
}

export async function applyKnockoutDraw(tournamentId: string, input: { revision: string; mode: KnockoutDrawMode; slots: string[]; seeds: KnockoutSeed[]; allowSeededPair: boolean }) {
  const actor = await getCurrentUser();
  if (!actor) return { error: 'Vui lòng đăng nhập lại.' };
  const result = await db.transaction(async () => {
    const state = await loadDraw(tournamentId, actor);
    if ('error' in state) return { error: state.error };
    if (!input || input.revision !== state.context.revision) return { error: 'Sơ đồ đã thay đổi. Vui lòng tải lại trang trước khi tiếp tục.' };
    if (!['keep', 'random', 'manual'].includes(input.mode)) return { error: 'Cách sắp cặp không hợp lệ.' };
    if (input.mode === 'keep') return { success: true };
    if (!Array.isArray(input.slots) || input.slots.length !== state.context.size || new Set(input.slots).size !== state.context.size || input.slots.some(id => !state.context.slots.includes(id))) {
      return { error: `Sơ đồ phải có đúng ${state.context.size} cơ thủ của chặng 2, không trùng hoặc thiếu.` };
    }
    const error = validateKnockoutSeeds(input.slots, input.seeds);
    if (error) return { error };
    if (input.mode === 'random' && !followsKnockoutSeeding(input.slots, input.seeds)) return { error: 'Sơ đồ bốc thăm không đúng vị trí bảo vệ hạt giống.' };
    if (hasSeededOpeningPair(input.slots, input.seeds) && input.allowSeededPair !== true) return { error: 'Có hai hạt giống gặp nhau vòng đầu. Cần xác nhận trước khi áp dụng.' };
    await saveDraw(tournamentId, actor.id, state, input.mode, input.slots, input.seeds);
    return { success: true };
  })();
  if (result.success) {
    refreshDraw(tournamentId);
  }
  return result;
}

export async function changeKnockoutDraw(tournamentId: string, input: { expectedSlots: string[]; mode: 'random' | 'manual'; sourceId?: string; targetId?: string }) {
  const actor = await getCurrentUser();
  if (!actor) return { error: 'Vui lòng đăng nhập lại.' };
  const result = await db.transaction(async () => {
    const state = await loadDraw(tournamentId, actor);
    if ('error' in state) return { error: state.error };
    if (!input || !Array.isArray(input.expectedSlots) || input.expectedSlots.length !== state.context.size || input.expectedSlots.some((id, index) => id !== state.context.slots[index])) {
      return { error: 'Sơ đồ đã thay đổi. Vui lòng tải lại trang trước khi tiếp tục.' };
    }
    const { seeds } = state.context;
    const seedError = validateKnockoutSeeds(state.context.slots, seeds);
    if (seedError) return { error: seedError };
    let slots: string[];
    if (input.mode === 'random') {
      slots = shuffledSlots(state.context, seeds);
    } else if (input.mode === 'manual') {
      slots = [...state.context.slots];
      const source = slots.indexOf(input.sourceId ?? '');
      const target = slots.indexOf(input.targetId ?? '');
      if (source < 0 || target < 0 || source === target) return { error: 'Hãy chọn hai cơ thủ khác nhau thuộc chặng 2.' };
      [slots[source], slots[target]] = [slots[target], slots[source]];
    } else return { error: 'Cách sắp cặp không hợp lệ.' };
    await saveDraw(tournamentId, actor.id, state, input.mode, slots, seeds);
    return { success: true, warning: input.mode === 'manual' && hasSeededOpeningPair(slots, seeds) ? 'Cặp đấu đã được đổi theo lựa chọn của BTC; có hai hạt giống gặp nhau vòng đầu.' : undefined };
  })();
  if (result.success) refreshDraw(tournamentId);
  return result;
}
