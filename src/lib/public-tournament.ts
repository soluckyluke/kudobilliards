// Dữ liệu giải cho trang công khai/TV. Chỉ SELECT cột được phép hiển thị:
// không SĐT, không owner_id, không profile_id. Không phải server action ('use server').
import db from '@/lib/db';
import type { Match, PublicPlayer, Table, Tournament } from '@/app/actions';

const TOURNAMENT_COLUMNS = 'id, name, status, table_count, thumbnail_url, format, hybrid_stage, wildcard_slots, created_at';
const MATCH_COLUMNS = 'id, tournament_id, round, position, player1_id, player2_id, score1, score2, winner_id, next_match_id, bracket_type, phase, loser_drop_match_id, table_id, status, started_at, ended_at, wildcard_group_id';

export async function getPublicTournament(id: string): Promise<Tournament | undefined> {
  return (await db.prepare(`SELECT ${TOURNAMENT_COLUMNS} FROM tournaments WHERE id = ?`).get(id)) as Tournament | undefined;
}

export async function getPublicPlayers(tournamentId: string): Promise<PublicPlayer[]> {
  return (await db.prepare('SELECT id, name, rank, seed FROM players WHERE tournament_id = ? ORDER BY created_at ASC').all(tournamentId)) as PublicPlayer[];
}

export async function getPublicMatches(tournamentId: string): Promise<Match[]> {
  return (await db.prepare(`SELECT ${MATCH_COLUMNS} FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC`).all(tournamentId)) as Match[];
}

export async function getPublicTables(tournamentId: string): Promise<Table[]> {
  const tables = (await db.prepare('SELECT id, tournament_id, name, status FROM tables WHERE tournament_id = ?').all(tournamentId)) as Table[];
  return tables.sort((a, b) => parseInt(a.name.replace(/[^0-9]/g, '') || '0') - parseInt(b.name.replace(/[^0-9]/g, '') || '0'));
}
