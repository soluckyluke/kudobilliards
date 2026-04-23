import db from '@/lib/db';
import { Match } from '@/app/actions';

export function resolvePendingByes(tournamentId: string) {
    let byesResolved = true;
    while (byesResolved) {
      byesResolved = false;
      const pendingMatches = db.prepare("SELECT * FROM matches WHERE tournament_id = ? AND winner_id IS NULL AND ((player1_id LIKE 'BYE_%' AND player2_id IS NOT NULL) OR (player2_id LIKE 'BYE_%' AND player1_id IS NOT NULL))").all(tournamentId) as Match[];

      for (const match of pendingMatches) {
          const isP1Bye = match.player1_id?.startsWith('BYE_');
          const isP2Bye = match.player2_id?.startsWith('BYE_');
          let winnerId = null;
          let loserId = null;

          if (isP1Bye && isP2Bye) {
              winnerId = match.player1_id; 
              loserId = match.player2_id;
          } else if (isP1Bye) {
              winnerId = match.player2_id;
              loserId = match.player1_id;
          } else if (isP2Bye) {
              winnerId = match.player1_id;
              loserId = match.player2_id;
          }
          
          if (winnerId) {
             db.prepare('UPDATE matches SET winner_id = ?, status = ? WHERE id = ?').run(winnerId, 'done', match.id);
             
             if (match.next_match_id) {
                 if (match.bracket_type === 'winners') {
                     if (match.position % 2 === 0) {
                         db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(winnerId, match.next_match_id);
                     } else {
                         db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(winnerId, match.next_match_id);
                     }
                 } else {
                     const nextMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.next_match_id) as Match;
                     if (!nextMatch.player1_id) {
                         db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(winnerId, match.next_match_id);
                     } else {
                         db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(winnerId, match.next_match_id);
                     }
                 }
             }

             if (match.loser_drop_match_id && loserId) {
                const dropMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(match.loser_drop_match_id) as Match;
                if (!dropMatch.player1_id) {
                   db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(loserId, match.loser_drop_match_id);
                } else {
                   db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(loserId, match.loser_drop_match_id);
                }
             }
             byesResolved = true;
          }
      }
    }
}
