import db from '@/lib/db';
import { type Match } from '@/app/actions';
export async function resolvePendingByes(tournamentId: string) {
    let byesResolved = true;
    while (byesResolved) {
        byesResolved = false;
        const pendingMatches = (await (await db.prepare("SELECT * FROM matches WHERE tournament_id = ? AND winner_id IS NULL AND ((player1_id LIKE 'BYE_%' AND player2_id IS NOT NULL) OR (player2_id LIKE 'BYE_%' AND player1_id IS NOT NULL))").all(tournamentId))) as Match[];
        for (const match of pendingMatches) {
            const isP1Bye = match.player1_id?.startsWith('BYE_');
            const isP2Bye = match.player2_id?.startsWith('BYE_');
            let winnerId = null;
            let loserId = null;
            if (isP1Bye && isP2Bye) {
                winnerId = match.player1_id;
                loserId = match.player2_id;
            }
            else if (isP1Bye) {
                winnerId = match.player2_id;
                loserId = match.player1_id;
            }
            else if (isP2Bye) {
                winnerId = match.player1_id;
                loserId = match.player2_id;
            }
            if (winnerId) {
                (await (await db.prepare('UPDATE matches SET winner_id = ?, status = ? WHERE id = ? AND tournament_id = ?').run(winnerId, 'done', match.id, tournamentId)));
                if (match.next_match_id) {
                    if (match.bracket_type === 'winners') {
                        if (match.position % 2 === 0) {
                            (await (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(winnerId, match.next_match_id, tournamentId)));
                        }
                        else {
                            (await (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(winnerId, match.next_match_id, tournamentId)));
                        }
                    }
                    else {
                        const nextMatch = (await (await db.prepare('SELECT * FROM matches WHERE id = ? AND tournament_id = ?').get(match.next_match_id, tournamentId))) as Match;
                        if (!nextMatch.player1_id) {
                            (await (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(winnerId, match.next_match_id, tournamentId)));
                        }
                        else {
                            (await (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(winnerId, match.next_match_id, tournamentId)));
                        }
                    }
                }
                if (match.loser_drop_match_id && loserId) {
                    const dropMatch = (await (await db.prepare('SELECT * FROM matches WHERE id = ? AND tournament_id = ?').get(match.loser_drop_match_id, tournamentId))) as Match;
                    if (!dropMatch.player1_id) {
                        (await (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(loserId, match.loser_drop_match_id, tournamentId)));
                    }
                    else {
                        (await (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(loserId, match.loser_drop_match_id, tournamentId)));
                    }
                }
                byesResolved = true;
            }
        }
    }
}
