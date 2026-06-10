'use server';

import db from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { getCurrentUser, hashPassword, login } from '@/lib/auth';
import { resolvePendingByes } from '@/lib/byes';

function toSlug(text: string): string {
  const map: Record<string, string> = {
    'à':'a','á':'a','ả':'a','ã':'a','ạ':'a',
    'ă':'a','ắ':'a','ặ':'a','ằ':'a','ẳ':'a','ẵ':'a',
    'â':'a','ấ':'a','ầ':'a','ẩ':'a','ẫ':'a','ậ':'a',
    'đ':'d',
    'è':'e','é':'e','ẻ':'e','ẽ':'e','ẹ':'e',
    'ê':'e','ế':'e','ề':'e','ể':'e','ễ':'e','ệ':'e',
    'ì':'i','í':'i','ỉ':'i','ĩ':'i','ị':'i',
    'ò':'o','ó':'o','ỏ':'o','õ':'o','ọ':'o',
    'ô':'o','ố':'o','ồ':'o','ổ':'o','ỗ':'o','ộ':'o',
    'ơ':'o','ớ':'o','ờ':'o','ở':'o','ỡ':'o','ợ':'o',
    'ù':'u','ú':'u','ủ':'u','ũ':'u','ụ':'u',
    'ư':'u','ứ':'u','ừ':'u','ử':'u','ữ':'u','ự':'u',
    'ỳ':'y','ý':'y','ỷ':'y','ỹ':'y','ỵ':'y',
  };
  return text
    .toLowerCase()
    .split('')
    .map(c => map[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function registerUser(clubName: string, email: string, password: string) {
  const trimmedClub = clubName.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedClub) return { error: 'Vui lòng nhập tên câu lạc bộ.' };
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { error: 'Email không hợp lệ.' };
  }
  if (password.length < 8) return { error: 'Mật khẩu phải có ít nhất 8 ký tự.' };

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(trimmedEmail);
  if (existing) return { error: 'Email này đã được sử dụng.' };

  const baseSlug = toSlug(trimmedClub) || 'club';
  let slug = baseSlug;
  let suffix = 1;
  while (db.prepare('SELECT id FROM users WHERE club_slug = ?').get(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const userId = randomUUID();
  const hashed = await hashPassword(password);
  db.prepare(
    'INSERT INTO users (id, email, password, role, subscription_tier, club_name, club_slug) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, trimmedEmail, hashed, 'organizer', 'free', trimmedClub, slug);

  return await login(trimmedEmail, password);
}

export type Tournament = {
  id: string;
  name: string;
  status: 'draft' | 'active' | 'completed';
  table_count: number;
  format: 'single_elimination' | 'double_elimination';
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
  bracket_type: 'winners' | 'losers' | 'grand_final' | 'wildcard';
  loser_drop_match_id: string | null;
  table_id: string | null;
  status: 'waiting' | 'playing' | 'done';
  started_at: string | null;
  ended_at: string | null;
  wildcard_group_id: string | null;
}

export type WildcardGroup = {
  id: string;
  tournament_id: string;
  label: string;
  created_at: string;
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

  const dbUser = db.prepare('SELECT subscription_tier FROM users WHERE id = ?').get(user.id) as any;
  
  if (dbUser && dbUser.subscription_tier === 'free') {
      const tCount = db.prepare('SELECT COUNT(*) as count FROM tournaments WHERE owner_id = ?').get(user.id) as any;
      if (tCount.count >= 3) {
          return { error: 'Gói Free chỉ được tạo tối đa 3 giải đấu. Vui lòng nâng cấp VIP để tạo giải không giới hạn!' };
      }
  }

  const name = formData.get('name') as string;
  const tableCountStr = formData.get('table_count') as string;
  const tableCount = parseInt(tableCountStr) || 0;
  const format = (formData.get('format') as string) || 'double_elimination';

  if (!name || name.trim() === '') return { error: 'Vui lòng nhập tên' };

  const id = randomUUID();
  
  const transaction = db.transaction(() => {
     db.prepare('INSERT INTO tournaments (id, name, status, table_count, owner_id, format) VALUES (?, ?, ?, ?, ?, ?)').run(id, name, 'draft', tableCount, user.id, format);
     for (let i = 1; i <= tableCount; i++) {
        db.prepare('INSERT INTO tables (id, tournament_id, name, status) VALUES (?, ?, ?, ?)').run(randomUUID(), id, `Bàn ${i}`, 'available');
     }
  });
  transaction();

  revalidatePath('/dashboard');
  return { success: true, id };
}

export type ClubProfile = {
  id: string;
  club_name: string | null;
  club_slug: string | null;
  club_address: string | null;
  subscription_tier: 'free' | 'vip';
}

export async function getClubProfile(): Promise<ClubProfile | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  return db.prepare('SELECT id, club_name, club_slug, club_address, subscription_tier FROM users WHERE id = ?').get(user.id) as ClubProfile;
}

export async function updateClubProfile(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return { error: 'Please login first' };

  const clubName = formData.get('club_name') as string;
  const clubSlug = formData.get('club_slug') as string;
  const clubAddress = formData.get('club_address') as string;

  if (!clubName || !clubSlug) {
      return { error: 'Tên quán và Đường dẫn (Slug) là bắt buộc!' };
  }

  // Validate slug format
  if (!/^[a-z0-9-]+$/.test(clubSlug)) {
      return { error: 'Đường dẫn (Slug) chỉ được chứa chữ thường không dấu, số và dấu gạch ngang!' };
  }

  try {
      db.prepare('UPDATE users SET club_name = ?, club_slug = ?, club_address = ? WHERE id = ?').run(
          clubName, clubSlug, clubAddress, user.id
      );
      revalidatePath('/dashboard/profile');
      return { success: true };
  } catch (err: any) {
      if (err.message.includes('UNIQUE')) {
          return { error: 'Đường dẫn (Slug) này đã bị Câu lạc bộ khác sử dụng. Vui lòng chọn đường dẫn khác!' };
      }
      return { error: 'Đã xảy ra lỗi hệ thống' };
  }
}

export async function addPlayer(tournamentId: string, formData: FormData) {
  await requireOwnership(tournamentId);
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthenticated');

  const name = formData.get('name') as string;
  if (!name || name.trim() === '') return { error: 'Vui lòng nhập tên' };

  const lowerName = name.trim().toLowerCase();
  let profile = db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id) as any;
  let profileId = profile?.id;

  if (!profileId) {
      profileId = randomUUID();
      db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name.trim(), user.id);
  }

  const id = randomUUID();
  db.prepare('INSERT INTO players (id, tournament_id, name, profile_id) VALUES (?, ?, ?, ?)').run(id, tournamentId, name.trim(), profileId);
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function bulkAddPlayers(tournamentId: string, playersText: string) {
  await requireOwnership(tournamentId);
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthenticated');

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
           let profile = db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id) as any;
           let profileId = profile?.id;
           if (!profileId) {
               profileId = randomUUID();
               db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name, user.id);
           }

           db.prepare('INSERT INTO players (id, tournament_id, name, profile_id) VALUES (?, ?, ?, ?)').run(randomUUID(), tournamentId, name, profileId);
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

export async function updatePlayerName(tournamentId: string, playerId: string, newName: string) {
  await requireOwnership(tournamentId);
  const trimmedName = newName.trim();
  if (!trimmedName) return { error: 'Tên cơ thủ không hợp lệ' };
  
  db.prepare('UPDATE players SET name = ? WHERE id = ?').run(trimmedName, playerId);
  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true };
}

export async function updatePlayerSeed(tournamentId: string, playerId: string, seed: number | null) {
  await requireOwnership(tournamentId);
  if (seed !== null && seed <= 0) seed = null;
  db.prepare('UPDATE players SET seed = ? WHERE id = ?').run(seed, playerId);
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
  const tournament = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(tournamentId) as Tournament;
  const format = tournament?.format || 'double_elimination';

  const players = db.prepare('SELECT * FROM players WHERE tournament_id = ?').all(tournamentId) as Player[];
  // filter out BYE if it already exists
  const realPlayers = players.filter(p => !p.id.startsWith('BYE_'));
  
  if (realPlayers.length < 2) return { error: 'Cần ít nhất 2 cơ thủ để bắt đầu.' };
  if (format === 'double_elimination' && realPlayers.length < 3) {
    return { error: 'Double Elimination cần ít nhất 3 cơ thủ. Với 2 cơ thủ, hãy chọn Single Elimination.' };
  }

  if (!preserveSeeds) {
      // Tìm các cơ thủ đã được fix cứng hạt giống (seed > 0)
      const fixedPlayers = realPlayers.filter(p => p.seed !== null && p.seed > 0 && p.seed <= realPlayers.length);
      const fixedSeeds = new Set(fixedPlayers.map(p => p.seed));
      
      const unseededPlayers = realPlayers.filter(p => !fixedPlayers.includes(p));
      
      // Xáo ngẫu nhiên các cơ thủ chưa có seed
      unseededPlayers.sort(() => Math.random() - 0.5);
      
      // Lấy danh sách các seed còn trống
      const availableSeeds: number[] = [];
      for (let i = 1; i <= realPlayers.length; i++) {
         if (!fixedSeeds.has(i)) availableSeeds.push(i);
      }
      
      // Gán các seed còn trống cho cơ thủ ngẫu nhiên
      unseededPlayers.forEach((p, index) => {
        const assignedSeed = availableSeeds[index];
        p.seed = assignedSeed;
        db.prepare('UPDATE players SET seed = ? WHERE id = ?').run(assignedSeed, p.id);
      });
      
      realPlayers.sort((a,b) => (a.seed || 0) - (b.seed || 0));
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

  if (format === 'single_elimination') {
    // ── Single Elimination ──────────────────────────────────────
    const wbTree: string[][] = [];
    for (let r = 0; r < totalRounds; r++) {
      wbTree[r] = [];
      const matchesInRound = powerOf2 / Math.pow(2, r + 1);
      for (let p = 0; p < matchesInRound; p++) {
        wbTree[r].push(randomUUID());
      }
    }

    const transaction = db.transaction(() => {
      // Insert WB (winners-only, no losers bracket, no grand final separate)
      for (let r = totalRounds - 1; r >= 0; r--) {
        const matchesInRound = wbTree[r].length;
        for (let pos = 0; pos < matchesInRound; pos++) {
          const matchId = wbTree[r][pos];
          let nextMatchId: string | null = null;
          if (r < totalRounds - 1) {
            nextMatchId = wbTree[r + 1][Math.floor(pos / 2)];
          }

          let p1 = null;
          let p2 = null;
          if (r === 0) {
            const s1 = seedOrder[pos * 2];
            const s2 = seedOrder[pos * 2 + 1];
            p1 = s1 <= totalPlayers ? realPlayers[s1 - 1].id : byePlayerId;
            p2 = s2 <= totalPlayers ? realPlayers[s2 - 1].id : byePlayerId;
          }

          // Last round of single elim is the grand final — store as 'grand_final'
          const bracketType = (r === totalRounds - 1) ? 'grand_final' : 'winners';

          db.prepare(`
            INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, winner_id, next_match_id, bracket_type, loser_drop_match_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(matchId, tournamentId, r + 1, pos, p1, p2, null, nextMatchId, bracketType, null);
        }
      }

      // Process Byes Dynamically
      resolvePendingByes(tournamentId);
      db.prepare("UPDATE tournaments SET status = 'active' WHERE id = ?").run(tournamentId);
    });

    transaction();
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
  }

  // ── Double Elimination (existing logic) ──────────────────────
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
    resolvePendingByes(tournamentId);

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

// ── Wild Card Feature ────────────────────────────────────────────────────────

export async function getWildCardGroups(tournamentId: string): Promise<WildcardGroup[]> {
  return db.prepare('SELECT * FROM wildcard_groups WHERE tournament_id = ? ORDER BY created_at ASC').all(tournamentId) as WildcardGroup[];
}

export async function getAvailableLBSlots(tournamentId: string): Promise<number> {
  const lbMatches = db.prepare(
    `SELECT * FROM matches 
     WHERE tournament_id = ? AND bracket_type = 'losers' AND status = 'waiting'
     AND (player1_id LIKE 'BYE_%' OR player2_id LIKE 'BYE_%')
     ORDER BY round ASC`
  ).all(tournamentId) as Match[];

  let availableCount = 0;
  for (const lb of lbMatches) {
    const nullCount = (lb.player1_id?.startsWith('BYE_') ? 1 : 0) + (lb.player2_id?.startsWith('BYE_') ? 1 : 0);
    const wcMatches = db.prepare(`SELECT COUNT(*) as count FROM matches WHERE tournament_id = ? AND bracket_type = 'wildcard' AND next_match_id = ? AND status != 'done'`).get(tournamentId, lb.id) as any;
    const available = nullCount - wcMatches.count;
    if (available > 0) {
      availableCount += 1;
    }
  }
  return availableCount;
}

export async function addWildCardPlayers(tournamentId: string, playerNames: string[]) {
  await requireOwnership(tournamentId);
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthenticated');

  const cleanNames = playerNames.map(n => n.trim()).filter(n => n.length > 0);
  if (cleanNames.length < 2) return { error: 'Cần ít nhất 2 cơ thủ Wild Card.' };
  if (cleanNames.length > 8) return { error: 'Tối đa 8 cơ thủ mỗi đợt Wild Card.' };

  // Tìm các LB slot còn trống, sắp xếp theo round sớm nhất
  const lbSlots = db.prepare(
    `SELECT * FROM matches 
     WHERE tournament_id = ? AND bracket_type = 'losers' AND status = 'waiting'
     AND (player1_id LIKE 'BYE_%' OR player2_id LIKE 'BYE_%')
     ORDER BY round ASC, position ASC`
  ).all(tournamentId) as Match[];

  const availableLbMatchIds: Match[] = [];
  for (const lb of lbSlots) {
    const nullCount = (lb.player1_id?.startsWith('BYE_') ? 1 : 0) + (lb.player2_id?.startsWith('BYE_') ? 1 : 0);
    const wcMatches = db.prepare(`SELECT COUNT(*) as count FROM matches WHERE tournament_id = ? AND bracket_type = 'wildcard' AND next_match_id = ? AND status != 'done'`).get(tournamentId, lb.id) as any;
    const available = nullCount - wcMatches.count;
    if (available > 0) {
        availableLbMatchIds.push(lb);
    }
  }

  const wcMatchCount = Math.floor(cleanNames.length / 2);
  const hasOdd = cleanNames.length % 2 !== 0;
  const slotsNeeded = wcMatchCount + (hasOdd ? 1 : 0);

  if (availableLbMatchIds.length < slotsNeeded) {
    return {
      error: `Không đủ chỗ trong Nhánh Thua! Cần ${slotsNeeded} slot trống nhưng chỉ còn ${availableLbMatchIds.length}.`
    };
  }

  const result = db.transaction(() => {
    // Tạo Wild Card group
    const groupId = randomUUID();
    const groupLabel = `Wild Card Đợt ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
    db.prepare('INSERT INTO wildcard_groups (id, tournament_id, label) VALUES (?, ?, ?)').run(groupId, tournamentId, groupLabel);

    // Tạo players
    const wcPlayers: { id: string; name: string }[] = [];
    for (const name of cleanNames) {
      const lowerName = name.toLowerCase();
      let profile = db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id) as any;
      let profileId = profile?.id;
      if (!profileId) {
        profileId = randomUUID();
        db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name, user.id);
      }
      const playerId = randomUUID();
      db.prepare('INSERT INTO players (id, tournament_id, name, profile_id) VALUES (?, ?, ?, ?)').run(playerId, tournamentId, name, profileId);
      wcPlayers.push({ id: playerId, name });
    }

    // Xáo ngẫu nhiên
    wcPlayers.sort(() => Math.random() - 0.5);

    // Tạo WC matches và link đến LB slot
    let slotIndex = 0;
    for (let i = 0; i < wcMatchCount; i++) {
      const p1 = wcPlayers[i * 2];
      const p2 = wcPlayers[i * 2 + 1];

      const targetLbMatch = availableLbMatchIds[slotIndex];
      slotIndex++;

      const wcMatchId = randomUUID();

      db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, bracket_type, next_match_id, loser_drop_match_id, wildcard_group_id)
          VALUES (?, ?, ?, ?, ?, ?, 'wildcard', ?, NULL, ?)
        `).run(wcMatchId, tournamentId, i + 1, i, p1.id, p2.id, targetLbMatch.id, groupId);
    }

    // Nếu số lẻ: đặt cơ thủ cuối trực tiếp vào LB slot (thay BYE), không tạo WC match
    if (hasOdd) {
      const byePlayer = wcPlayers[wcMatchCount * 2];
      const targetLbMatch = availableLbMatchIds[slotsNeeded - 1];
      const target = db.prepare('SELECT player1_id, player2_id FROM matches WHERE id = ?').get(targetLbMatch.id) as Match;
      if (target.player1_id?.startsWith('BYE_')) {
        db.prepare('UPDATE matches SET player1_id = ? WHERE id = ?').run(byePlayer.id, targetLbMatch.id);
      } else {
        db.prepare('UPDATE matches SET player2_id = ? WHERE id = ?').run(byePlayer.id, targetLbMatch.id);
      }
    }

    resolvePendingByes(tournamentId);
    return { groupId, wcMatchCount, entryLbRound: availableLbMatchIds[0].round };
  })();

  revalidatePath(`/tournament/${tournamentId}`);
  return { success: true, ...result };
}

// ── Tournament Results ────────────────────────────────────────────────────────
export type TournamentResults = {
    champion:   Player | null;
    runnerUp:   Player | null;
    thirdPlace: Player[];   // 0–2 confirmed players, grows as tournament progresses
    isComplete: boolean;    // true only once champion+runnerUp are determined
};

export async function getTournamentResults(tournamentId: string): Promise<TournamentResults | null> {
    const rawMatches = db.prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC').all(tournamentId) as Match[];
    const rawPlayers = db.prepare('SELECT * FROM players WHERE tournament_id = ?').all(tournamentId) as Player[];
    const t = db.prepare('SELECT format FROM tournaments WHERE id = ?').get(tournamentId) as { format: string } | undefined;
    if (!t) return null;

    const find    = (id: string | null): Player | null => !id || id.startsWith('BYE_') ? null : (rawPlayers.find(p => p.id === id) ?? null);
    const loserOf = (m: Match): Player | null => find(m.player1_id === m.winner_id ? m.player2_id : m.player1_id);

    let champion: Player | null = null;
    let runnerUp: Player | null = null;
    const thirdPlace: Player[] = [];

    // Determine champion & runner-up from Grand Final
    const gfMatches = rawMatches.filter(m => m.bracket_type === 'grand_final').sort((a, b) => a.round - b.round);
    const lastGF = gfMatches.length > 0 ? gfMatches[gfMatches.length - 1] : null;
    const isComplete = !!(lastGF?.winner_id);
    if (isComplete && lastGF) {
        champion = find(lastGF.winner_id);
        runnerUp = loserOf(lastGF);
    }

    // Determine bronze medalists incrementally as matches complete
    if (t.format === 'double_elimination') {
        const lb = rawMatches.filter(m => m.bracket_type === 'losers');
        if (lb.length > 0) {
            const maxRound = Math.max(...lb.map(m => m.round));
            // LB Semi (2nd-to-last LB round) loser is confirmed first
            const lbSemi  = lb.find(m => m.round === maxRound - 1 && m.winner_id !== null);
            const lbFinal = lb.find(m => m.round === maxRound     && m.winner_id !== null);
            if (lbSemi)  { const p = loserOf(lbSemi);  if (p) thirdPlace.push(p); }
            if (lbFinal) { const p = loserOf(lbFinal); if (p) thirdPlace.push(p); }
        }
    } else {
        // Single elimination: losers of the last winners-bracket round = semi-finals
        const wb = rawMatches.filter(m => m.bracket_type === 'winners');
        if (wb.length > 0) {
            const maxRound = Math.max(...wb.map(m => m.round));
            const semis = wb.filter(m => m.round === maxRound && m.winner_id !== null);
            for (const semi of semis) {
                const p = loserOf(semi);
                if (p) thirdPlace.push(p);
            }
        }
    }

    // Return null only when there is nothing worth displaying yet
    if (!isComplete && thirdPlace.length === 0) return null;

    return { champion, runnerUp, thirdPlace, isComplete };
}

export async function completeTournament(tournamentId: string) {
    await requireOwnership(tournamentId);
    db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tournamentId);
    revalidatePath(`/tournament/${tournamentId}`);
    revalidatePath(`/tournament/${tournamentId}/view`);
    return { success: true };
}
