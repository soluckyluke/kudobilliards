'use server';

import db from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { requireOwnership } from '@/app/actions';
import { calculateEloUpdate } from '@/lib/elo';
import { resolvePendingByes } from '@/lib/byes';

export async function startMatch(tournamentId: string, matchId: string, specificTableId?: string) {
  await requireOwnership(tournamentId);
  let errorMsg = null;
  const transaction = db.transaction(() => {
    let tableId = specificTableId;
    // Auto-pick if not explicitly selected
    if (!tableId) {
      // Find lowest numbered table
      const availableTables = db.prepare('SELECT * FROM tables WHERE tournament_id = ? AND status = ?').all(tournamentId, 'available') as any[];
      if (availableTables.length === 0) {
         errorMsg = 'Không còn bàn trống';
         return;
      }
      availableTables.sort((a, b) => parseInt(a.name.replace(/[^0-9]/g, '') || '0') - parseInt(b.name.replace(/[^0-9]/g, '') || '0'));
      tableId = availableTables[0].id;
    }
    
    // Assign table and start match
    db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('playing', tableId);
    db.prepare('UPDATE matches SET status = ?, table_id = ?, started_at = CURRENT_TIMESTAMP WHERE id = ?').run('playing', tableId, matchId);
  });

  transaction();
  if (errorMsg) return { error: errorMsg };
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function updateMatch(tournamentId: string, matchId: string, score1: number, score2: number, winnerId: string) {
  await requireOwnership(tournamentId);
  const transaction = db.transaction(() => {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as any;
    if (!match) return;

    db.prepare('UPDATE matches SET score1 = ?, score2 = ?, winner_id = ?, status = ?, ended_at = CURRENT_TIMESTAMP WHERE id = ?').run(score1, score2, winnerId, 'done', matchId);
    
    if (match.table_id) {
       db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('available', match.table_id);
    }
    
    // Determine Loser ID
    const loserId = winnerId === match.player1_id ? match.player2_id : match.player1_id;

    // SaaS Phase 2: Elo Rating System Update
    if (winnerId && loserId && !loserId.startsWith('BYE_') && !winnerId.startsWith('BYE_')) {
        const winnerPlayer = db.prepare('SELECT profile_id FROM players WHERE id = ?').get(winnerId) as any;
        const loserPlayer = db.prepare('SELECT profile_id FROM players WHERE id = ?').get(loserId) as any;
        
        if (winnerPlayer?.profile_id && loserPlayer?.profile_id) {
           const winnerProfile = db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(winnerPlayer.profile_id) as any;
           const loserProfile = db.prepare('SELECT elo_rating FROM player_profiles WHERE id = ?').get(loserPlayer.profile_id) as any;
           
           if (winnerProfile && loserProfile) {
               const { winnerGain, loserLoss } = calculateEloUpdate(winnerProfile.elo_rating, loserProfile.elo_rating);
               
               db.prepare('UPDATE player_profiles SET elo_rating = elo_rating + ?, matches_played = matches_played + 1, wins = wins + 1 WHERE id = ?').run(winnerGain, winnerPlayer.profile_id);
               
               const newLoserElo = Math.max(0, loserProfile.elo_rating + loserLoss);
               db.prepare('UPDATE player_profiles SET elo_rating = ?, matches_played = matches_played + 1 WHERE id = ?').run(newLoserElo, loserPlayer.profile_id);
           }
        }
    }

    // Helper to fill next available slot
    const fillSlot = (targetId: string, playerId: string, specificSlot?: 1 | 2) => {
        const target = db.prepare('SELECT * FROM matches WHERE id = ?').get(targetId) as any;
        if (target) {
            if (specificSlot === 1) {
                db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(playerId, targetId);
            } else if (specificSlot === 2) {
                db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(playerId, targetId);
            } else {
                const p1Empty = !target.player1_id || target.player1_id.startsWith('BYE_');
                const p2Empty = !target.player2_id || target.player2_id.startsWith('BYE_');
                if (p1Empty) {
                    db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(playerId, targetId);
                } else if (p2Empty) {
                    db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(playerId, targetId);
                }
            }
        }
    };

    // 1. Advance Winner
    if (match.next_match_id) {
       const nextMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.next_match_id) as any;
       if (nextMatch) {
           if (nextMatch.bracket_type === 'grand_final') {
               if (match.bracket_type === 'losers') {
                   // Double Elimination: LB champ always goes to P2
                   fillSlot(nextMatch.id, winnerId, 2);
               } else {
                   // Single or Double Elimination WB: use position parity to fill P1 vs P2
                   // This ensures two different semi-finalists land in different slots
                   fillSlot(nextMatch.id, winnerId, match.position % 2 === 0 ? 1 : 2);
               }
           } else if (nextMatch.bracket_type === 'winners') {
               // In WB, preserve standard bracket visual shape
               fillSlot(nextMatch.id, winnerId, match.position % 2 === 0 ? 1 : 2);
           } else {
               // In LB or WC->LB: just fill the open slot cleanly
               fillSlot(nextMatch.id, winnerId);
           }
       }
    } 

    // 2. Drop Loser
    // Wild Card matches: loser is eliminated immediately (no drop)
    // Use null-only check (not BYE-as-empty) so pre-placed BYE_ in LB slot is not overwritten
    if (match.bracket_type !== 'wildcard' && match.loser_drop_match_id && loserId && !loserId.startsWith('BYE_')) {
        const dropTarget = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.loser_drop_match_id) as any;
        if (dropTarget) {
            if (!dropTarget.player1_id) {
                db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(loserId, match.loser_drop_match_id);
            } else if (!dropTarget.player2_id) {
                db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(loserId, match.loser_drop_match_id);
            }
        }
    }

    // 3. Handle Grand Final completion (Sudden Death, No Bracket Reset)
    if (match.bracket_type === 'grand_final') {
        // Any winner in the Grand Final immediately wins the tournament
        db.prepare('UPDATE tournaments SET status = ? WHERE id = ?').run('completed', tournamentId);
    }
    
    // Resolve any newly formed BYE matches created by dropping losers
    resolvePendingByes(tournamentId);
  });
  
  transaction();
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function editMatchResult(
    tournamentId: string, 
    matchId: string, 
    newScore1: number, 
    newScore2: number, 
    newWinnerId: string, 
    reason: string
) {
    if (!reason || reason.trim() === '') {
        return { error: 'Vui lòng nhập lý do chỉnh sửa hệ thống sẽ lưu lại lịch sử thay đổi.' };
    }

    await requireOwnership(tournamentId);

    const transaction = db.transaction(() => {
        const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as any;
        if (!match) return;

        const oldScore1 = match.score1;
        const oldScore2 = match.score2;
        const oldWinnerId = match.winner_id;

        // Bỏ qua nếu không có thay đổi
        if (oldScore1 === newScore1 && oldScore2 === newScore2 && oldWinnerId === newWinnerId) {
            return;
        }

        // Tạo bản ghi lưu nhật ký
        const auditId = randomUUID();
        db.prepare(`
            INSERT INTO match_audits (id, match_id, old_score1, old_score2, old_winner_id, new_score1, new_score2, new_winner_id, reason)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(auditId, matchId, oldScore1, oldScore2, oldWinnerId, newScore1, newScore2, newWinnerId, reason);

        // Update score current match
        db.prepare('UPDATE matches SET score1 = ?, score2 = ?, winner_id = ?, status = ?, ended_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run(newScore1, newScore2, newWinnerId, 'done', matchId);

        if (oldWinnerId !== newWinnerId) {
            // CẦN SCRUB DOWNSTREAM
            const recursiveClear = (playerId: string, targetMatchId: string | null) => {
                if (!targetMatchId) return;
                const targetMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(targetMatchId) as any;
                if (!targetMatch) return;

                let updated = false;
                if (targetMatch.player1_id === playerId) {
                    db.prepare('UPDATE matches SET player1_id = NULL WHERE id = ?').run(targetMatchId);
                    updated = true;
                } else if (targetMatch.player2_id === playerId) {
                    db.prepare('UPDATE matches SET player2_id = NULL WHERE id = ?').run(targetMatchId);
                    updated = true;
                }

                if (updated && (targetMatch.winner_id || targetMatch.score1 > 0 || targetMatch.score2 > 0)) {
                    db.prepare('UPDATE matches SET winner_id = NULL, score1 = 0, score2 = 0, status = ? WHERE id = ?').run('waiting', targetMatchId);
                    if (targetMatch.table_id) {
                        db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('available', targetMatch.table_id);
                    }
                    
                    if (targetMatch.winner_id) recursiveClear(targetMatch.winner_id, targetMatch.next_match_id);
                    
                    const pLoserId = targetMatch.winner_id === targetMatch.player1_id ? targetMatch.player2_id : targetMatch.player1_id;
                    if (pLoserId && !pLoserId.startsWith('BYE_')) recursiveClear(pLoserId, targetMatch.loser_drop_match_id);
                }
            };

            // Dọn dẹp người thắng và thua cũ ở các nhánh trong
            if (oldWinnerId) recursiveClear(oldWinnerId, match.next_match_id);
            
            const oldLoserId = oldWinnerId === match.player1_id ? match.player2_id : match.player1_id;
            if (oldLoserId && !oldLoserId.startsWith('BYE_')) recursiveClear(oldLoserId, match.loser_drop_match_id);

            // Bơm người thắng và thua mới vào
            const fillSlot = (targetId: string, playerId: string, specificSlot?: 1 | 2) => {
                const target = db.prepare('SELECT * FROM matches WHERE id = ?').get(targetId) as any;
                if (target) {
                    if (specificSlot === 1) db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(playerId, targetId);
                    else if (specificSlot === 2) db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(playerId, targetId);
                    else {
                        const p1Empty = !target.player1_id || target.player1_id.startsWith('BYE_');
                        const p2Empty = !target.player2_id || target.player2_id.startsWith('BYE_');
                        if (p1Empty) db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(playerId, targetId);
                        else if (p2Empty) db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(playerId, targetId);
                    }
                }
            };
            
            const newLoserId = newWinnerId === match.player1_id ? match.player2_id : match.player1_id;

            if (match.next_match_id) {
               const nextMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.next_match_id) as any;
               if (nextMatch) {
                   if (nextMatch.bracket_type === 'grand_final') {
                       if (match.bracket_type === 'losers') fillSlot(nextMatch.id, newWinnerId, 2);
                       else fillSlot(nextMatch.id, newWinnerId, match.position % 2 === 0 ? 1 : 2);
                   } else if (nextMatch.bracket_type === 'winners') fillSlot(nextMatch.id, newWinnerId, match.position % 2 === 0 ? 1 : 2);
                   else fillSlot(nextMatch.id, newWinnerId);
               }
            } 

            if (match.loser_drop_match_id && newLoserId && !newLoserId.startsWith('BYE_')) {
                const dropTarget = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.loser_drop_match_id) as any;
                if (dropTarget) {
                    if (!dropTarget.player1_id) {
                        db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(newLoserId, match.loser_drop_match_id);
                    } else if (!dropTarget.player2_id) {
                        db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(newLoserId, match.loser_drop_match_id);
                    }
                }
            }
        }
        
        // Ensure any stalled BYEs from cleared matches or new changes are resolved safely
        resolvePendingByes(tournamentId);
    });

    transaction();
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
