'use server';

import db from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { getCurrentUser } from '@/lib/auth';

export type Tournament = {
  id: string;
  name: string;
  status: 'draft' | 'active' | 'completed';
  table_count: number;
  created_at: string;
}

export type Table = {
  id: string;
  tournament_id: string;
  name: string;
  status: 'available' | 'playing';
}

export type Player = {
  id: string;
  tournament_id: string;
  name: string;
  seed: number | null;
  created_at: string;
}

export type Match = {
  id: string;
  tournament_id: string;
  round: number;
  position: number;
  player1_id: string | null;
  player2_id: string | null;
  score1: number;
  score2: number;
  winner_id: string | null;
  next_match_id: string | null;
  bracket_type: 'winners' | 'losers' | 'grand_final';
  loser_drop_match_id: string | null;
  table_id: string | null;
  status: 'waiting' | 'playing' | 'done';
}

export type MatchAudit = {
  id: string;
  match_id: string;
  old_score1: number;
  old_score2: number;
  old_winner_id: string | null;
  new_score1: number;
  new_score2: number;
  new_winner_id: string | null;
  reason: string;
  created_at: string;
}

export async function getTournaments(): Promise<Tournament[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  if (user.role === 'super_admin') {
    const stmnt = db.prepare('SELECT * FROM tournaments ORDER BY created_at DESC');
    return stmnt.all() as Tournament[];
  } else {
    const stmnt = db.prepare('SELECT * FROM tournaments WHERE owner_id = ? ORDER BY created_at DESC');
    return stmnt.all(user.id) as Tournament[];
  }
}
 
export async function requireOwnership(tournament_id: string) {
    const user = await getCurrentUser();
    if (!user) throw new Error('Unauthenticated');
    if (user.role === 'super_admin') return;

    const t = db.prepare('SELECT owner_id FROM tournaments WHERE id = ?').get(tournament_id) as any;
    if (!t || t.owner_id !== user.id) {
       throw new Error('Unauthorized access to tournament');
    }
}

export async function getTournament(id: string): Promise<Tournament | undefined> {
  return db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id) as Tournament;
}

export async function getPlayers(tournamentId: string): Promise<Player[]> {
  return db.prepare('SELECT * FROM players WHERE tournament_id = ? ORDER BY created_at ASC').all(tournamentId) as Player[];
}

export async function getMatches(tournamentId: string): Promise<Match[]> {
  return db.prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC').all(tournamentId) as Match[];
}

export async function getMatchAudits(matchId: string): Promise<MatchAudit[]> {
  return db.prepare('SELECT * FROM match_audits WHERE match_id = ? ORDER BY created_at DESC').all(matchId) as MatchAudit[];
}

export async function getTables(tournamentId: string): Promise<Table[]> {
  // Sort naturally (Bàn 1, Bàn 2, ... Bàn 10) instead of alphabetically
  const tables = db.prepare('SELECT * FROM tables WHERE tournament_id = ?').all(tournamentId) as Table[];
  return tables.sort((a, b) => {
      const numA = parseInt(a.name.replace(/[^0-9]/g, '') || '0');
      const numB = parseInt(b.name.replace(/[^0-9]/g, '') || '0');
      return numA - numB;
  });
}

export async function createTournament(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return { error: 'Please login first' };

  const name = formData.get('name') as string;
  const tableCountStr = formData.get('table_count') as string;
  const tableCount = parseInt(tableCountStr) || 0;

  if (!name || name.trim() === '') return { error: 'Vui lòng nhập tên' };

  const id = randomUUID();
  
  const transaction = db.transaction(() => {
     db.prepare('INSERT INTO tournaments (id, name, status, table_count, owner_id) VALUES (?, ?, ?, ?, ?)').run(id, name, 'draft', tableCount, user.id);
     for (let i = 1; i <= tableCount; i++) {
        db.prepare('INSERT INTO tables (id, tournament_id, name, status) VALUES (?, ?, ?, ?)').run(randomUUID(), id, `Bàn ${i}`, 'available');
     }
  });
  transaction();

  revalidatePath('/dashboard');
  return { success: true, id };
}

export async function addPlayer(tournamentId: string, formData: FormData) {
  await requireOwnership(tournamentId);
  const name = formData.get('name') as string;
  if (!name || name.trim() === '') return { error: 'Vui lòng nhập tên' };

  const id = randomUUID();
  db.prepare('INSERT INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(id, tournamentId, name);
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function bulkAddPlayers(tournamentId: string, playersText: string) {
  await requireOwnership(tournamentId);
  const rawNames = playersText.split('\n').map(n => n.trim()).filter(n => n.length > 0);
  
  if (rawNames.length === 0) return { error: 'Danh sách rỗng!' };

  const result = db.transaction(() => {
     const existingPlayers = db.prepare('SELECT name FROM players WHERE tournament_id = ?').all(tournamentId) as {name: string}[];
     const existingNames = new Set(existingPlayers.map(p => p.name.toLowerCase()));
     
     let added = 0;
     let duplicates = 0;
     const seenInBatch = new Set<string>();

     for (const name of rawNames) {
        const lowerName = name.toLowerCase();
        if (existingNames.has(lowerName) || seenInBatch.has(lowerName)) {
           duplicates++;
        } else {
           db.prepare('INSERT INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(randomUUID(), tournamentId, name);
           seenInBatch.add(lowerName);
           added++;
        }
     }
     
     return { added, duplicates };
  })();

  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true, ...result };
}


export async function deleteTournament(id: string) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'super_admin') throw new Error('Chỉ quyền Super Admin mới được xoá giải đấu');
  
  db.prepare('DELETE FROM tournaments WHERE id = ?').run(id);
  revalidatePath('/dashboard');
}

export async function removePlayer(tournamentId: string, playerId: string) {
  await requireOwnership(tournamentId);
  db.prepare('DELETE FROM players WHERE id = ?').run(playerId);
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

function getNextPowerOf2(n: number) {
  let count = 1;
  while (count < n) count *= 2;
  return count;
}

function getStandardSeedOrder(powerOf2: number): number[] {
  if (powerOf2 <= 1) return [1];
  let matches = [1, 2];
  for (let p = 2; p < powerOf2; p *= 2) {
    const nextMatches: number[] = [];
    for (const seed of matches) {
      nextMatches.push(seed, p * 2 + 1 - seed);
    }
    matches = nextMatches;
  }
  return matches;
}

export async function generateBracket(tournamentId: string, preserveSeeds: boolean = false) {
  const players = db.prepare('SELECT * FROM players WHERE tournament_id = ?').all(tournamentId) as Player[];
  // filter out BYE if it already exists
  const realPlayers = players.filter(p => !p.id.startsWith('BYE_'));
  
  if (realPlayers.length < 2) return { error: 'Cần ít nhất 2 cơ thủ để bắt đầu.' };

  if (!preserveSeeds) {
      // Random seeding
      realPlayers.sort(() => Math.random() - 0.5);
      
      // Save seeds so they display in bracket view
      realPlayers.forEach((p, index) => {
        const assignedSeed = index + 1;
        p.seed = assignedSeed;
        db.prepare('UPDATE players SET seed = ? WHERE id = ?').run(assignedSeed, p.id);
      });
  } else {
      // Order by existing seed
      realPlayers.sort((a,b) => (a.seed || 0) - (b.seed || 0));
  }

  const totalPlayers = realPlayers.length;
  const powerOf2 = getNextPowerOf2(totalPlayers);
  const totalRounds = Math.log2(powerOf2);
  const seedOrder = getStandardSeedOrder(powerOf2);

  // Ensure BYE player exists
  const byePlayerId = 'BYE_' + tournamentId;
  db.prepare('INSERT OR IGNORE INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(byePlayerId, tournamentId, '(Bye)');

  // WB Tree
  const wbTree: string[][] = [];
  for (let r = 0; r < totalRounds; r++) {
    wbTree[r] = [];
    const matchesInRound = powerOf2 / Math.pow(2, r + 1);
    for (let p = 0; p < matchesInRound; p++) {
      wbTree[r].push(randomUUID());
    }
  }

  // LB Tree
  const lbRoundsCount = Math.max(0, 2 * totalRounds - 2);
  const lbTree: string[][] = [];
  let lbMatchesInRound = powerOf2 / 4;
  for (let r = 0; r < lbRoundsCount; r++) {
    lbTree[r] = [];
    for (let p = 0; p < lbMatchesInRound; p++) {
      lbTree[r].push(randomUUID());
    }
    if (r % 2 === 1) {
      lbMatchesInRound /= 2;
    }
  }

  // Grand Final
  const gfId = randomUUID();

  const transaction = db.transaction(() => {
    let pIdx = 0;

    // 1. Insert GF 
    db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, bracket_type, next_match_id)
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(gfId, tournamentId, 1, 0, 'grand_final', null);

    // 2. Insert LB
    for (let r = lbRoundsCount - 1; r >= 0; r--) {
      const matchesInRound = lbTree[r].length;
      for (let pos = 0; pos < matchesInRound; pos++) {
        const matchId = lbTree[r][pos];
        let nextMatchId = null;
        if (r === lbRoundsCount - 1) {
            nextMatchId = gfId;
        } else {
            if (r % 2 === 0) {
               nextMatchId = lbTree[r + 1][pos]; 
            } else {
               nextMatchId = lbTree[r + 1][Math.floor(pos / 2)];
            }
        }
        
        db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, bracket_type, next_match_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(matchId, tournamentId, r + 1, pos, 'losers', nextMatchId);
      }
    }

    // 3. Insert WB
    for (let r = totalRounds - 1; r >= 0; r--) {
      const matchesInRound = wbTree[r].length;
      for (let pos = 0; pos < matchesInRound; pos++) {
        const matchId = wbTree[r][pos];
        let nextMatchId = null;
        if (r === totalRounds - 1) {
            nextMatchId = gfId;
        } else {
            nextMatchId = wbTree[r + 1][Math.floor(pos / 2)];
        }

        let loserDropMatchId = null;
        if (totalPlayers > 2) {
           if (r === 0) {
              loserDropMatchId = lbTree[0][Math.floor(pos / 2)];
           } else {
              const lbTargetRound = 2 * r - 1;
              if (lbTree[lbTargetRound]) {
                 const count = lbTree[lbTargetRound].length;
                 const crossoverPos = (r % 2 === 1) ? (count - 1) - pos : pos;
                 loserDropMatchId = lbTree[lbTargetRound][crossoverPos] || lbTree[lbTargetRound][pos];
              }
           }
        }
        
        let p1 = null;
        let p2 = null;

        if (r === 0) {
          const s1 = seedOrder[pos * 2];
          const s2 = seedOrder[pos * 2 + 1];

          p1 = s1 <= totalPlayers ? realPlayers[s1 - 1].id : byePlayerId;
          p2 = s2 <= totalPlayers ? realPlayers[s2 - 1].id : byePlayerId;
        }
        
        db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, winner_id, next_match_id, bracket_type, loser_drop_match_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(matchId, tournamentId, r + 1, pos, p1, p2, null, nextMatchId, 'winners', loserDropMatchId);
      }
    }
    
    // Process Byes Dynamically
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
             db.prepare('UPDATE matches SET winner_id = ? WHERE id = ?').run(winnerId, match.id);
             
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

    db.prepare("UPDATE tournaments SET status = 'active' WHERE id = ?").run(tournamentId);
  });
  
  transaction();
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function resetAndRegenerateBracket(tournamentId: string) {
   await requireOwnership(tournamentId);
   const matches = db.prepare('SELECT * FROM matches WHERE tournament_id = ?').all(tournamentId) as Match[];
   const hasStarted = matches.some(m => {
       const isP1Bye = m.player1_id?.startsWith('BYE_');
       const isP2Bye = m.player2_id?.startsWith('BYE_');
       const isRealMatch = !isP1Bye && !isP2Bye;
       
       if (m.status === 'playing') return true;
       if (isRealMatch && m.winner_id !== null) return true;
       return false;
   });
   
   if (hasStarted) {
      return { error: 'Không thể xáo trộn khi giải đã bắt đầu' };
   }

   db.transaction(() => {
       db.prepare('DELETE FROM matches WHERE tournament_id = ?').run(tournamentId);
   })();
   
   return generateBracket(tournamentId);
}

export async function swapPlayers(tournamentId: string, player1Id: string, player2Id: string) {
   await requireOwnership(tournamentId);
   if (player1Id === player2Id) return { success: true };
   if (player1Id.startsWith('BYE_') || player2Id.startsWith('BYE_')) {
      return { error: 'Không thể di chuyển vị trí lượt kết rỗng (BYE).' };
   }

   const matches = db.prepare('SELECT * FROM matches WHERE tournament_id = ?').all(tournamentId) as Match[];
   const hasStarted = matches.some(m => {
       const isP1Bye = m.player1_id?.startsWith('BYE_');
       const isP2Bye = m.player2_id?.startsWith('BYE_');
       const isRealMatch = !isP1Bye && !isP2Bye;
       
       if (m.status === 'playing') return true;
       if (isRealMatch && m.winner_id !== null) return true;
       return false;
   });
   
   if (hasStarted) {
      return { error: 'Không thể chỉnh sửa nhánh khi giải đã bắt đầu' };
   }

   // Perform an atomic swap of player IDs everywhere they appear in the matches table
   db.transaction(() => {
       db.prepare(`
           UPDATE matches 
           SET player1_id = CASE 
               WHEN player1_id = ? THEN ?
               WHEN player1_id = ? THEN ?
               ELSE player1_id END,
               player2_id = CASE 
               WHEN player2_id = ? THEN ?
               WHEN player2_id = ? THEN ?
               ELSE player2_id END,
               winner_id = CASE 
               WHEN winner_id = ? THEN ?
               WHEN winner_id = ? THEN ?
               ELSE winner_id END
           WHERE tournament_id = ?
       `).run(
           player1Id, player2Id, player2Id, player1Id,
           player1Id, player2Id, player2Id, player1Id,
           player1Id, player2Id, player2Id, player1Id,
           tournamentId
       );
   })();
   
   revalidatePath(`/tournament/${tournamentId}`);
   return { success: true };
}
