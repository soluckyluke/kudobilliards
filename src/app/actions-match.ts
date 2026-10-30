'use server';
import db from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { maybeCreateHybridKnockout, requireOwnership } from '@/app/actions';
import { calculateEloUpdate } from '@/lib/elo';
import { resolvePendingByes } from '@/lib/byes';
async function getMatchInTournament(tournamentId: string, matchId: string) {
    return (await (await db.prepare('SELECT * FROM matches WHERE id = ? AND tournament_id = ?').get(matchId, tournamentId))) as any;
}
function isRealPlayerId(value: unknown): value is string {
    return typeof value === 'string' && value.length > 0 && !value.startsWith('BYE_');
}
function validateFinishedMatch(match: any, score1: number, score2: number, winnerId: string) {
    if (!isRealPlayerId(match.player1_id) || !isRealPlayerId(match.player2_id)) {
        return 'Chỉ được nhập kết quả khi trận đấu đã đủ hai cơ thủ';
    }
    if (winnerId !== match.player1_id && winnerId !== match.player2_id) {
        return 'Người thắng không thuộc cặp đấu này';
    }
    if (score1 === score2) {
        return 'Tỉ số hòa không hợp lệ cho thể thức loại trực tiếp';
    }
    const winnerScore = winnerId === match.player1_id ? score1 : score2;
    const loserScore = winnerId === match.player1_id ? score2 : score1;
    if (winnerScore <= loserScore) {
        return 'Người thắng phải có tỉ số cao hơn người thua';
    }
    return null;
}
async function adjustEloForResult(winnerId: string, loserId: string, direction: 1 | -1) {
    if (!isRealPlayerId(winnerId) || !isRealPlayerId(loserId)) return;
    const winnerPlayer = await db.prepare('SELECT profile_id FROM players WHERE id = ?').get(winnerId) as any;
    const loserPlayer = await db.prepare('SELECT profile_id FROM players WHERE id = ?').get(loserId) as any;
    if (!winnerPlayer?.profile_id || !loserPlayer?.profile_id) return;
    const winnerProfile = await db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(winnerPlayer.profile_id) as any;
    const loserProfile = await db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(loserPlayer.profile_id) as any;
    if (!winnerProfile || !loserProfile) return;
    const { winnerGain, loserLoss } = calculateEloUpdate(winnerProfile.elo_rating, loserProfile.elo_rating);
    if (direction === 1) {
        await db.prepare('UPDATE player_profiles SET elo_rating = elo_rating + ?, matches_played = matches_played + 1, wins = wins + 1 WHERE id = ?').run(winnerGain, winnerPlayer.profile_id);
        await db.prepare('UPDATE player_profiles SET elo_rating = GREATEST(0, elo_rating + ?), matches_played = matches_played + 1 WHERE id = ?').run(loserLoss, loserPlayer.profile_id);
    } else {
        await db.prepare('UPDATE player_profiles SET elo_rating = GREATEST(0, elo_rating - ?), matches_played = GREATEST(0, matches_played - 1), wins = GREATEST(0, wins - 1) WHERE id = ?').run(winnerGain, winnerPlayer.profile_id);
        await db.prepare('UPDATE player_profiles SET elo_rating = elo_rating - ?, matches_played = GREATEST(0, matches_played - 1) WHERE id = ?').run(loserLoss, loserPlayer.profile_id);
    }
}
export async function startMatch(tournamentId: string, matchId: string, specificTableId?: string) {
    await requireOwnership(tournamentId);
    let errorMsg = null;
    const transaction = db.transaction(async () => {
        await db.prepare('SELECT id FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId);
        const match = (await getMatchInTournament(tournamentId, matchId));
        if (!match) {
            errorMsg = 'Không tìm thấy trận đấu trong giải này';
            return;
        }
        if (match.status !== 'waiting') {
            errorMsg = 'Trận đấu không ở trạng thái chờ bắt đầu';
            return;
        }
        if (!isRealPlayerId(match.player1_id) || !isRealPlayerId(match.player2_id)) {
            errorMsg = 'Chưa đủ hai cơ thủ để bắt đầu trận đấu';
            return;
        }
        let tableId = specificTableId;
        // Auto-pick if not explicitly selected
        if (!tableId) {
            // Find lowest numbered table
            const availableTables = (await db.prepare('SELECT * FROM tables WHERE tournament_id = ? AND status = ?').all(tournamentId, 'available')) as any[];
            if (availableTables.length === 0) {
                errorMsg = 'Không còn bàn trống';
                return;
            }
            availableTables.sort((a, b) => parseInt(a.name.replace(/[^0-9]/g, '') || '0') - parseInt(b.name.replace(/[^0-9]/g, '') || '0'));
            tableId = availableTables[0].id;
        }
        else {
            const selectedTable = (await db.prepare('SELECT id, status FROM tables WHERE id = ? AND tournament_id = ?').get(tableId, tournamentId)) as any;
            if (!selectedTable || selectedTable.status !== 'available') {
                errorMsg = 'Bàn được chọn không hợp lệ hoặc đang bận';
                return;
            }
        }
        // Assign table and start match
        (await db.prepare('UPDATE tables SET status = ? WHERE id = ? AND tournament_id = ?').run('playing', tableId, tournamentId));
        (await db.prepare('UPDATE matches SET status = ?, table_id = ?, started_at = CURRENT_TIMESTAMP WHERE id = ? AND tournament_id = ?').run('playing', tableId, matchId, tournamentId));
    });
    (await transaction());
    if (errorMsg)
        return { error: errorMsg };
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function updateMatch(tournamentId: string, matchId: string, score1: number, score2: number, winnerId: string) {
    await requireOwnership(tournamentId);
    let errorMsg: string | null = null;
    const transaction = db.transaction(async () => {
        await db.prepare('SELECT id FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId);
        const match = (await getMatchInTournament(tournamentId, matchId));
        if (!match) {
            errorMsg = 'Không tìm thấy trận đấu trong giải này';
            return;
        }
        if (match.status === 'done') {
            errorMsg = 'Trận đấu đã có kết quả. Hãy dùng chức năng sửa kết quả.';
            return;
        }
        if (!Number.isFinite(score1) || !Number.isFinite(score2) || score1 < 0 || score2 < 0) {
            errorMsg = 'Tỉ số không hợp lệ';
            return;
        }
        errorMsg = validateFinishedMatch(match, score1, score2, winnerId);
        if (errorMsg) return;
        (await db.prepare('UPDATE matches SET score1 = ?, score2 = ?, winner_id = ?, status = ?, ended_at = CURRENT_TIMESTAMP WHERE id = ? AND tournament_id = ?').run(score1, score2, winnerId, 'done', matchId, tournamentId));
        if (match.table_id) {
            (await db.prepare('UPDATE tables SET status = ? WHERE id = ? AND tournament_id = ?').run('available', match.table_id, tournamentId));
        }
        // Determine Loser ID
        const loserId = winnerId === match.player1_id ? match.player2_id : match.player1_id;
        // SaaS Phase 2: Elo Rating System Update
        if (winnerId && loserId && !loserId.startsWith('BYE_') && !winnerId.startsWith('BYE_')) {
            const winnerPlayer = (await db.prepare('SELECT profile_id FROM players WHERE id = ?').get(winnerId)) as any;
            const loserPlayer = (await db.prepare('SELECT profile_id FROM players WHERE id = ?').get(loserId)) as any;
            if (winnerPlayer?.profile_id && loserPlayer?.profile_id) {
                const winnerProfile = (await db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(winnerPlayer.profile_id)) as any;
                const loserProfile = (await db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(loserPlayer.profile_id)) as any;
                if (winnerProfile && loserProfile) {
                    const { winnerGain, loserLoss } = calculateEloUpdate(winnerProfile.elo_rating, loserProfile.elo_rating);
                    (await db.prepare('UPDATE player_profiles SET elo_rating = elo_rating + ?, matches_played = matches_played + 1, wins = wins + 1 WHERE id = ?').run(winnerGain, winnerPlayer.profile_id));
                    const newLoserElo = Math.max(0, loserProfile.elo_rating + loserLoss);
                    (await db.prepare('UPDATE player_profiles SET elo_rating = ?, matches_played = matches_played + 1 WHERE id = ?').run(newLoserElo, loserPlayer.profile_id));
                }
            }
        }
        // Helper to fill next available slot
        const fillSlot = async (targetId: string, playerId: string, specificSlot?: 1 | 2) => {
            const target = (await getMatchInTournament(tournamentId, targetId));
            if (target) {
                if (specificSlot === 1) {
                    (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                }
                else if (specificSlot === 2) {
                    (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                }
                else {
                    const p1Empty = !target.player1_id || target.player1_id.startsWith('BYE_');
                    const p2Empty = !target.player2_id || target.player2_id.startsWith('BYE_');
                    if (p1Empty) {
                        (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                    }
                    else if (p2Empty) {
                        (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                    }
                }
            }
        };
        // 1. Advance Winner
        if (match.next_match_id) {
            const nextMatch = (await getMatchInTournament(tournamentId, match.next_match_id));
            if (nextMatch) {
                if (nextMatch.bracket_type === 'grand_final') {
                    if (match.bracket_type === 'losers') {
                        // Double Elimination: LB champ always goes to P2
                        await fillSlot(nextMatch.id, winnerId, 2);
                    }
                    else {
                        // Single or Double Elimination WB: use position parity to fill P1 vs P2
                        // This ensures two different semi-finalists land in different slots
                        await fillSlot(nextMatch.id, winnerId, match.position % 2 === 0 ? 1 : 2);
                    }
                }
                else if (nextMatch.bracket_type === 'winners') {
                    // In WB, preserve standard bracket visual shape
                    await fillSlot(nextMatch.id, winnerId, match.position % 2 === 0 ? 1 : 2);
                }
                else {
                    // In LB or WC->LB: just fill the open slot cleanly
                    await fillSlot(nextMatch.id, winnerId);
                }
            }
        }
        // 2. Drop Loser
        // Wild Card matches: loser is eliminated immediately (no drop)
        // Use null-only check (not BYE-as-empty) so pre-placed BYE_ in LB slot is not overwritten
        if (match.bracket_type !== 'wildcard' && match.loser_drop_match_id && loserId && !loserId.startsWith('BYE_')) {
            const dropTarget = (await getMatchInTournament(tournamentId, match.loser_drop_match_id));
            if (dropTarget) {
                if (!dropTarget.player1_id) {
                    (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(loserId, match.loser_drop_match_id, tournamentId));
                }
                else if (!dropTarget.player2_id) {
                    (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(loserId, match.loser_drop_match_id, tournamentId));
                }
            }
        }
        // 3. Handle Grand Final completion (Sudden Death, No Bracket Reset)
        if (match.bracket_type === 'grand_final') {
            // Any winner in the Grand Final immediately wins the tournament
            (await db.prepare('UPDATE tournaments SET status = ? WHERE id = ?').run('completed', tournamentId));
        }
        // Resolve any newly formed BYE matches created by dropping losers
        await resolvePendingByes(tournamentId);
    });
    (await transaction());
    if (errorMsg)
        return { error: errorMsg };
    await maybeCreateHybridKnockout(tournamentId);
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function editMatchResult(tournamentId: string, matchId: string, newScore1: number, newScore2: number, newWinnerId: string, reason: string) {
    if (!reason || reason.trim() === '') {
        return { error: 'Vui lòng nhập lý do chỉnh sửa hệ thống sẽ lưu lại lịch sử thay đổi.' };
    }
    await requireOwnership(tournamentId);
    let errorMsg: string | null = null;
    const transaction = db.transaction(async () => {
        await db.prepare('SELECT id FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId);
        const match = (await getMatchInTournament(tournamentId, matchId));
        if (!match) {
            errorMsg = 'Không tìm thấy trận đấu trong giải này';
            return;
        }
        const tournament = (await db.prepare('SELECT status, format FROM tournaments WHERE id = ?').get(tournamentId)) as any;
        if (tournament?.status === 'completed') {
            errorMsg = 'Giải đấu đã kết thúc, không thể sửa kết quả để bảo toàn bảng xếp hạng chung cuộc';
            return;
        }
        if (match.phase === 'qualification' && (tournament?.format === 'double_to_single_top4' || tournament?.format === 'double_to_single_top16')) {
            const knockout = await db.prepare("SELECT id FROM matches WHERE tournament_id = ? AND COALESCE(phase, 'main') = 'knockout' LIMIT 1").get(tournamentId);
            if (knockout) {
                errorMsg = 'Chặng Top đã được tạo, không thể sửa kết quả vòng loại sau khi đã chuyển chặng';
                return;
            }
        }
        if (!Number.isFinite(newScore1) || !Number.isFinite(newScore2) || newScore1 < 0 || newScore2 < 0) {
            errorMsg = 'Tỉ số không hợp lệ';
            return;
        }
        errorMsg = validateFinishedMatch(match, newScore1, newScore2, newWinnerId);
        if (errorMsg) return;
        const oldScore1 = match.score1;
        const oldScore2 = match.score2;
        const oldWinnerId = match.winner_id;
        const oldLoserId = oldWinnerId === match.player1_id ? match.player2_id : match.player1_id;
        const newLoserId = newWinnerId === match.player1_id ? match.player2_id : match.player1_id;
        // Bỏ qua nếu không có thay đổi
        if (oldScore1 === newScore1 && oldScore2 === newScore2 && oldWinnerId === newWinnerId) {
            return;
        }
        // Tạo bản ghi lưu nhật ký
        const auditId = randomUUID();
        (await db.prepare(`
            INSERT INTO match_audits (id, match_id, old_score1, old_score2, old_winner_id, new_score1, new_score2, new_winner_id, reason)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(auditId, matchId, oldScore1, oldScore2, oldWinnerId, newScore1, newScore2, newWinnerId, reason));
        // Update score current match
        (await db.prepare('UPDATE matches SET score1 = ?, score2 = ?, winner_id = ?, status = ?, ended_at = CURRENT_TIMESTAMP WHERE id = ? AND tournament_id = ?')
            .run(newScore1, newScore2, newWinnerId, 'done', matchId, tournamentId));
        if (match.table_id) {
            await db.prepare('UPDATE tables SET status = ? WHERE id = ? AND tournament_id = ?').run('available', match.table_id, tournamentId);
        }
        if (oldWinnerId !== newWinnerId) {
            // CẦN SCRUB DOWNSTREAM
            const recursiveClear = async (playerId: string, targetMatchId: string | null) => {
                if (!targetMatchId)
                    return;
                const targetMatch = (await getMatchInTournament(tournamentId, targetMatchId));
                if (!targetMatch)
                    return;
                let updated = false;
                if (targetMatch.player1_id === playerId) {
                    (await db.prepare('UPDATE matches SET player1_id = NULL WHERE id = ? AND tournament_id = ?').run(targetMatchId, tournamentId));
                    updated = true;
                }
                else if (targetMatch.player2_id === playerId) {
                    (await db.prepare('UPDATE matches SET player2_id = NULL WHERE id = ? AND tournament_id = ?').run(targetMatchId, tournamentId));
                    updated = true;
                }
                if (updated && (targetMatch.winner_id || targetMatch.score1 > 0 || targetMatch.score2 > 0 || targetMatch.status === 'playing')) {
                    (await db.prepare('UPDATE matches SET winner_id = NULL, score1 = 0, score2 = 0, status = ?, table_id = NULL, started_at = NULL, ended_at = NULL WHERE id = ? AND tournament_id = ?').run('waiting', targetMatchId, tournamentId));
                    if (targetMatch.table_id) {
                        (await db.prepare('UPDATE tables SET status = ? WHERE id = ? AND tournament_id = ?').run('available', targetMatch.table_id, tournamentId));
                    }
                    if (targetMatch.winner_id)
                        await recursiveClear(targetMatch.winner_id, targetMatch.next_match_id);
                    const pLoserId = targetMatch.winner_id === targetMatch.player1_id ? targetMatch.player2_id : targetMatch.player1_id;
                    if (pLoserId && !pLoserId.startsWith('BYE_'))
                        await recursiveClear(pLoserId, targetMatch.loser_drop_match_id);
                }
            };
            // Dọn dẹp người thắng và thua cũ ở các nhánh trong
            if (oldWinnerId)
                await recursiveClear(oldWinnerId, match.next_match_id);
            if (oldLoserId && !oldLoserId.startsWith('BYE_'))
                await recursiveClear(oldLoserId, match.loser_drop_match_id);
            // Bơm người thắng và thua mới vào
            const fillSlot = async (targetId: string, playerId: string, specificSlot?: 1 | 2) => {
                const target = (await getMatchInTournament(tournamentId, targetId));
                if (target) {
                    if (specificSlot === 1)
                        (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                    else if (specificSlot === 2)
                        (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                    else {
                        const p1Empty = !target.player1_id || target.player1_id.startsWith('BYE_');
                        const p2Empty = !target.player2_id || target.player2_id.startsWith('BYE_');
                        if (p1Empty)
                            (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                        else if (p2Empty)
                            (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(playerId, targetId, tournamentId));
                    }
                }
            };
            if (match.next_match_id) {
                const nextMatch = (await getMatchInTournament(tournamentId, match.next_match_id));
                if (nextMatch) {
                    if (nextMatch.bracket_type === 'grand_final') {
                        if (match.bracket_type === 'losers')
                            await fillSlot(nextMatch.id, newWinnerId, 2);
                        else
                            await fillSlot(nextMatch.id, newWinnerId, match.position % 2 === 0 ? 1 : 2);
                    }
                    else if (nextMatch.bracket_type === 'winners')
                        await fillSlot(nextMatch.id, newWinnerId, match.position % 2 === 0 ? 1 : 2);
                    else
                        await fillSlot(nextMatch.id, newWinnerId);
                }
            }
            if (match.loser_drop_match_id && newLoserId && !newLoserId.startsWith('BYE_')) {
                const dropTarget = (await getMatchInTournament(tournamentId, match.loser_drop_match_id));
                if (dropTarget) {
                    if (!dropTarget.player1_id) {
                        (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(newLoserId, match.loser_drop_match_id, tournamentId));
                    }
                    else if (!dropTarget.player2_id) {
                        (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(newLoserId, match.loser_drop_match_id, tournamentId));
                    }
                }
            }
        }
        // Giữ Elo/thống kê đồng bộ khi đổi người thắng. Đảo kết quả cũ trước,
        // rồi áp dụng kết quả mới để tránh cộng dồn hai lần cho cùng một trận.
        if (oldWinnerId && oldWinnerId !== newWinnerId && oldLoserId) {
            await adjustEloForResult(oldWinnerId, oldLoserId, -1);
            await adjustEloForResult(newWinnerId, newLoserId, 1);
        }
        // Ensure any stalled BYEs from cleared matches or new changes are resolved safely
        await resolvePendingByes(tournamentId);
    });
    (await transaction());
    if (errorMsg)
        return { error: errorMsg };
    await maybeCreateHybridKnockout(tournamentId);
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
