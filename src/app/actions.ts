'use server';
import db from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { randomInt, randomUUID } from 'crypto';
import { getCurrentUser, hashPassword, verifyPassword, login } from '@/lib/auth';
import { resolvePendingByes } from '@/lib/byes';
import { parseVnLocalInput } from '@/lib/datetime';
import { BREAK_RULES, GAME_TYPES, MAX_PLAYERS_MAX, MAX_PLAYERS_MIN, RACE_TO_MAX, RACE_TO_MIN, RANK_ORDER } from '@/lib/tournament-meta';
import { getStandardSeedOrder } from '@/lib/knockout-draw';
import path from 'path';
import { mkdir, writeFile } from 'fs/promises';
export type TournamentFormat = 'single_elimination' | 'double_elimination' | 'double_to_single_top4' | 'double_to_single_top16';
export type MatchPhase = 'main' | 'qualification' | 'knockout';
type OwnerRow = {
    owner_id: string;
};
type SubscriptionRow = {
    subscription_tier: 'free' | 'vip' | string | null;
};
type CountRow = {
    count: number;
};
type PlayerProfileIdRow = {
    id: string;
};
function toSlug(text: string): string {
    const map: Record<string, string> = {
        'à': 'a', 'á': 'a', 'ả': 'a', 'ã': 'a', 'ạ': 'a',
        'ă': 'a', 'ắ': 'a', 'ặ': 'a', 'ằ': 'a', 'ẳ': 'a', 'ẵ': 'a',
        'â': 'a', 'ấ': 'a', 'ầ': 'a', 'ẩ': 'a', 'ẫ': 'a', 'ậ': 'a',
        'đ': 'd',
        'è': 'e', 'é': 'e', 'ẻ': 'e', 'ẽ': 'e', 'ẹ': 'e',
        'ê': 'e', 'ế': 'e', 'ề': 'e', 'ể': 'e', 'ễ': 'e', 'ệ': 'e',
        'ì': 'i', 'í': 'i', 'ỉ': 'i', 'ĩ': 'i', 'ị': 'i',
        'ò': 'o', 'ó': 'o', 'ỏ': 'o', 'õ': 'o', 'ọ': 'o',
        'ô': 'o', 'ố': 'o', 'ồ': 'o', 'ổ': 'o', 'ỗ': 'o', 'ộ': 'o',
        'ơ': 'o', 'ớ': 'o', 'ờ': 'o', 'ở': 'o', 'ỡ': 'o', 'ợ': 'o',
        'ù': 'u', 'ú': 'u', 'ủ': 'u', 'ũ': 'u', 'ụ': 'u',
        'ư': 'u', 'ứ': 'u', 'ừ': 'u', 'ử': 'u', 'ữ': 'u', 'ự': 'u',
        'ỳ': 'y', 'ý': 'y', 'ỷ': 'y', 'ỹ': 'y', 'ỵ': 'y',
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
    if (!trimmedClub)
        return { error: 'Vui lòng nhập tên câu lạc bộ.' };
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return { error: 'Email không hợp lệ.' };
    }
    if (password.length < 8)
        return { error: 'Mật khẩu phải có ít nhất 8 ký tự.' };
    const existing = (await (await db.prepare('SELECT id FROM users WHERE email = ?').get(trimmedEmail)));
    if (existing)
        return { error: 'Email này đã được sử dụng.' };
    const baseSlug = toSlug(trimmedClub) || 'club';
    let slug = baseSlug;
    let suffix = 1;
    while ((await (await db.prepare('SELECT id FROM users WHERE club_slug = ?').get(slug)))) {
        slug = `${baseSlug}-${suffix++}`;
    }
    const userId = randomUUID();
    const hashed = await hashPassword(password);
    (await (await db.prepare('INSERT INTO users (id, email, password, role, subscription_tier, club_name, club_slug) VALUES (?, ?, ?, ?, ?, ?, ?)').run(userId, trimmedEmail, hashed, 'organizer', 'free', trimmedClub, slug)));
    return await login(trimmedEmail, password);
}
export type Tournament = {
    id: string;
    name: string;
    status: 'draft' | 'active' | 'completed';
    table_count: number;
    thumbnail_url: string | null;
    format: TournamentFormat;
    hybrid_stage: MatchPhase;
    wildcard_slots: number;
    created_at: string;
    starts_at?: string | null;
    ends_at?: string | null;
    venue_id?: string | null;
    /** Tên cơ sở phụ (null = cơ sở chính) – lấy bằng JOIN, không lưu trong bảng giải */
    venue_name?: string | null;
    /** Địa chỉ hiện tại của cơ sở (cơ sở chính = users.club_address) */
    venue_address?: string | null;
    /** FEAT-2: số cơ thủ tối đa (NULL = giải cũ không giới hạn) */
    max_players?: number | null;
    game_type?: string | null;
    rank_from?: string | null;
    rank_to?: string | null;
    break_rule?: string | null;
    race_to?: number | null;
    /** Đơn vị tổ chức (JOIN users – chỉ tên + slug, không id/email) */
    club_name?: string | null;
    club_slug?: string | null;
    /** Số lượng cơ thủ hiện tại của giải (không tính BYE) */
    player_count?: number;
};
// Lấy địa điểm hiện tại của giải: cơ sở phụ (đúng CLB) hoặc địa chỉ cơ sở chính
const VENUE_JOIN = 'LEFT JOIN club_venues v ON v.id = t.venue_id AND v.club_id = t.owner_id LEFT JOIN users ou ON ou.id = t.owner_id';
const VENUE_COLUMNS = 'v.name AS venue_name, CASE WHEN v.id IS NOT NULL THEN v.address ELSE ou.club_address END AS venue_address';
export type RecentPublicTournament = Tournament & {
    player_count: number;
};
export type Table = {
    id: string;
    tournament_id: string;
    name: string;
    status: 'available' | 'playing';
};
export type Player = {
    id: string;
    tournament_id: string;
    name: string;
    phone: string | null;
    rank: PlayerRank | null;
    seed: number | null;
    seed_locked: 0 | 1;
    created_at: string;
};
// Thông tin cơ thủ được phép gửi tới trang công khai/TV (không có SĐT, profile_id).
export type PublicPlayer = Pick<Player, 'id' | 'name' | 'rank' | 'seed'>;
export type PlayerRank = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'K';
const PLAYER_RANKS: PlayerRank[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'];
const DEFAULT_TOURNAMENT_THUMBNAIL = '/tournament-default.png';
const MAX_TOURNAMENT_THUMBNAIL_SIZE = 3 * 1024 * 1024;
const TOURNAMENT_THUMBNAIL_TYPES: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
};
function detectTournamentThumbnailType(bytes: Buffer): string | null {
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
        return 'jpg';
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
        return 'png';
    if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP')
        return 'webp';
    if (bytes.length >= 6) {
        const signature = bytes.subarray(0, 6).toString('ascii');
        if (signature === 'GIF87a' || signature === 'GIF89a')
            return 'gif';
    }
    return null;
}
function normalizePlayerRank(value: FormDataEntryValue | string | null): PlayerRank | null {
    if (!value)
        return null;
    const rank = String(value).trim().toUpperCase();
    return PLAYER_RANKS.includes(rank as PlayerRank) ? rank as PlayerRank : null;
}
async function saveTournamentThumbnail(file: FormDataEntryValue | null, tournamentId: string) {
    if (!(file instanceof File) || file.size === 0) {
        return { thumbnailUrl: DEFAULT_TOURNAMENT_THUMBNAIL };
    }
    const declaredExtension = TOURNAMENT_THUMBNAIL_TYPES[file.type];
    if (!declaredExtension) {
        return { error: 'Ảnh đại diện chỉ hỗ trợ JPG, PNG, WebP hoặc GIF.' };
    }
    if (file.size > MAX_TOURNAMENT_THUMBNAIL_SIZE) {
        return { error: 'Ảnh đại diện không được vượt quá 3MB.' };
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const detectedExtension = detectTournamentThumbnailType(bytes);
    if (!detectedExtension || detectedExtension !== declaredExtension) {
        return { error: 'File ảnh đại diện không hợp lệ hoặc phần mở rộng không khớp nội dung ảnh.' };
    }
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'tournaments');
    const fileName = `${tournamentId}.${detectedExtension}`;
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), bytes);
    return { thumbnailUrl: `/uploads/tournaments/${fileName}` };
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
    phase: MatchPhase | null;
    loser_drop_match_id: string | null;
    table_id: string | null;
    status: 'waiting' | 'playing' | 'done';
    started_at: string | null;
    ended_at: string | null;
    wildcard_group_id: string | null;
};
export type WildcardGroup = {
    id: string;
    tournament_id: string;
    label: string;
    created_at: string;
};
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
};
export async function getTournaments(): Promise<Tournament[]> {
    const user = await getCurrentUser();
    if (!user)
        return [];
    if (user.role === 'super_admin') {
        const stmnt = db.prepare(`
            SELECT t.*,
              (SELECT COUNT(*) FROM players p WHERE p.tournament_id = t.id AND p.id NOT LIKE 'BYE_%') AS player_count,
              ${VENUE_COLUMNS}
            FROM tournaments t ${VENUE_JOIN}
            ORDER BY t.created_at DESC
        `);
        return await stmnt.all() as Tournament[];
    }
    else {
        const stmnt = db.prepare(`
            SELECT t.*,
              (SELECT COUNT(*) FROM players p WHERE p.tournament_id = t.id AND p.id NOT LIKE 'BYE_%') AS player_count,
              ${VENUE_COLUMNS}
            FROM tournaments t ${VENUE_JOIN}
            WHERE t.owner_id = ?
            ORDER BY t.created_at DESC
        `);
        return await stmnt.all(user.id) as Tournament[];
    }
}
export async function getRecentPublicTournaments(limit = 8): Promise<RecentPublicTournament[]> {
    const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 8);
    return (await (await db.prepare(`
    SELECT
      t.*,
      (
        SELECT COUNT(*)
        FROM players p
        WHERE p.tournament_id = t.id
          AND p.id NOT LIKE 'BYE_%'
      ) AS player_count,
      ${VENUE_COLUMNS}
    FROM tournaments t
    ${VENUE_JOIN}
    ORDER BY t.created_at DESC
    LIMIT ?
  `).all(safeLimit))) as RecentPublicTournament[];
}
export async function requireOwnership(tournament_id: string) {
    const user = await getCurrentUser();
    if (!user)
        throw new Error('Unauthenticated');
    if (user.role === 'super_admin')
        return;
    const t = (await (await db.prepare('SELECT owner_id FROM tournaments WHERE id = ?').get(tournament_id))) as OwnerRow | undefined;
    if (!t || t.owner_id !== user.id) {
        throw new Error('Unauthorized access to tournament');
    }
}
export async function canManageTournament(tournament_id: string) {
    const user = await getCurrentUser();
    if (!user)
        return false;
    if (user.role === 'super_admin')
        return true;
    const t = (await (await db.prepare('SELECT owner_id FROM tournaments WHERE id = ?').get(tournament_id))) as OwnerRow | undefined;
    return Boolean(t && t.owner_id === user.id);
}
export async function getTournament(id: string): Promise<Tournament | undefined> {
    return (await (await db.prepare(`
        SELECT t.*,
          (SELECT COUNT(*) FROM players p WHERE p.tournament_id = t.id AND p.id NOT LIKE 'BYE_%') AS player_count,
          ${VENUE_COLUMNS}
        FROM tournaments t ${VENUE_JOIN}
        WHERE t.id = ?
    `).get(id))) as Tournament;
}
export async function getPlayers(tournamentId: string): Promise<Player[]> {
    await requireOwnership(tournamentId);
    return (await (await db.prepare('SELECT * FROM players WHERE tournament_id = ? ORDER BY created_at ASC').all(tournamentId))) as Player[];
}
export async function getMatches(tournamentId: string): Promise<Match[]> {
    return (await (await db.prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC').all(tournamentId))) as Match[];
}
export async function getMatchAudits(matchId: string): Promise<MatchAudit[]> {
    const match = (await (await db.prepare('SELECT tournament_id FROM matches WHERE id = ?').get(matchId))) as {
        tournament_id: string;
    } | undefined;
    if (!match)
        return [];
    await requireOwnership(match.tournament_id);
    return (await (await db.prepare('SELECT * FROM match_audits WHERE match_id = ? ORDER BY created_at DESC').all(matchId))) as MatchAudit[];
}
export async function getTables(tournamentId: string): Promise<Table[]> {
    // Sort naturally (Bàn 1, Bàn 2, ... Bàn 10) instead of alphabetically
    const tables = (await (await db.prepare('SELECT * FROM tables WHERE tournament_id = ?').all(tournamentId))) as Table[];
    return tables.sort((a, b) => {
        const numA = parseInt(a.name.replace(/[^0-9]/g, '') || '0');
        const numB = parseInt(b.name.replace(/[^0-9]/g, '') || '0');
        return numA - numB;
    });
}
export async function createTournament(formData: FormData) {
    const user = await getCurrentUser();
    if (!user)
        return { error: 'Please login first' };
    const dbUser = (await (await db.prepare('SELECT subscription_tier FROM users WHERE id = ?').get(user.id))) as SubscriptionRow | undefined;
    if (dbUser && dbUser.subscription_tier === 'free') {
        const tCount = (await (await db.prepare('SELECT COUNT(*) as count FROM tournaments WHERE owner_id = ?').get(user.id))) as CountRow;
        if (tCount.count >= 3) {
            return { error: 'Gói Free chỉ được tạo tối đa 3 giải đấu. Vui lòng nâng cấp VIP để tạo giải không giới hạn!' };
        }
    }
    const name = formData.get('name') as string;
    const tableCountStr = formData.get('table_count') as string;
    const tableCount = parseInt(tableCountStr) || 0;
    const rawFormat = (formData.get('format') as string) || 'double_elimination';
    const rawWildcardSlots = formData.get('wildcard_slots') as string;
    const allowedFormats: TournamentFormat[] = ['single_elimination', 'double_elimination', 'double_to_single_top4', 'double_to_single_top16'];
    if (!name || name.trim() === '')
        return { error: 'Vui lòng nhập tên' };
    if (!allowedFormats.includes(rawFormat as TournamentFormat)) {
        return { error: 'Thể lệ thi đấu không hợp lệ.' };
    }
    const format = rawFormat as TournamentFormat;
    const wildcardSlots = isHybridTournamentFormat(format) ? parseInt(rawWildcardSlots || '0', 10) || 0 : 0;
    if (![0, 1, 2].includes(wildcardSlots)) {
        return { error: 'Số suất Wild Card không hợp lệ.' };
    }
    const schedule = await parseScheduleInput(formData, user.id);
    if ('error' in schedule)
        return { error: schedule.error };
    const competition = parseCompetitionInput(formData);
    if ('error' in competition)
        return { error: competition.error };
    const id = randomUUID();
    const thumbnail = await saveTournamentThumbnail(formData.get('thumbnail'), id);
    if (thumbnail.error)
        return { error: thumbnail.error };
    const transaction = db.transaction(async () => {
        (await db.prepare('INSERT INTO tournaments (id, name, status, table_count, owner_id, format, wildcard_slots, thumbnail_url, starts_at, ends_at, venue_id, max_players, game_type, rank_from, rank_to, break_rule, race_to) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, name, 'draft', tableCount, user.id, format, wildcardSlots, thumbnail.thumbnailUrl, schedule.startsAt, schedule.endsAt, schedule.venueId, competition.maxPlayers, competition.gameType, competition.rankFrom, competition.rankTo, competition.breakRule, competition.raceTo));
        for (let i = 1; i <= tableCount; i++) {
            (await db.prepare('INSERT INTO tables (id, tournament_id, name, status) VALUES (?, ?, ?, ?)').run(randomUUID(), id, `Bàn ${i}`, 'available'));
        }
    });
    (await transaction());
    revalidatePath('/dashboard');
    return { success: true, id };
}
// Lịch + địa điểm từ form: datetime-local hiểu là giờ VN; venue phải thuộc đúng CLB chủ giải.
async function parseScheduleInput(formData: FormData, ownerId: string): Promise<{ error: string } | { startsAt: string; endsAt: string; venueId: string | null }> {
    const startsRaw = String(formData.get('starts_at') || '').trim();
    const endsRaw = String(formData.get('ends_at') || '').trim();
    if (!startsRaw || !endsRaw)
        return { error: 'Vui lòng nhập đủ thời gian bắt đầu và thời gian kết thúc (dự kiến).' };
    const startsAt = parseVnLocalInput(startsRaw);
    const endsAt = parseVnLocalInput(endsRaw);
    if (!startsAt || !endsAt)
        return { error: 'Thời gian không hợp lệ.' };
    if (endsAt.getTime() <= startsAt.getTime())
        return { error: 'Thời gian kết thúc phải sau thời gian bắt đầu.' };
    const rawVenue = String(formData.get('venue_id') || '').trim();
    let venueId: string | null = null;
    if (rawVenue && rawVenue !== 'main') {
        const venue = await db.prepare('SELECT id FROM club_venues WHERE id = ? AND club_id = ?').get(rawVenue, ownerId);
        if (!venue)
            return { error: 'Cơ sở tổ chức không hợp lệ.' };
        venueId = rawVenue;
    }
    return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), venueId };
}
// Nội dung thi đấu + số cơ thủ tối đa (FEAT-2). Chỉ nhận đúng danh sách giá trị cho phép.
const COMPETITION_KEYS = ['max_players', 'game_type', 'rank_open', 'rank_from', 'rank_to', 'break_rule', 'race_to'];
type CompetitionInput = { maxPlayers: number; gameType: string; rankFrom: string | null; rankTo: string | null; breakRule: string; raceTo: number | null };
function parseCompetitionInput(formData: FormData): { error: string } | CompetitionInput {
    const str = (key: string) => String(formData.get(key) ?? '').trim();
    const maxRaw = str('max_players');
    if (!maxRaw)
        return { error: 'Vui lòng nhập số cơ thủ tối đa.' };
    const maxPlayers = Number(maxRaw);
    if (!Number.isInteger(maxPlayers) || maxPlayers < MAX_PLAYERS_MIN || maxPlayers > MAX_PLAYERS_MAX)
        return { error: `Số cơ thủ tối đa phải từ ${MAX_PLAYERS_MIN} đến ${MAX_PLAYERS_MAX}.` };
    const gameType = str('game_type');
    if (!gameType)
        return { error: 'Vui lòng chọn nội dung thi đấu.' };
    if (!GAME_TYPES.some(g => g.value === gameType))
        return { error: 'Nội dung thi đấu không hợp lệ.' };
    const rankOpen = ['1', 'true', 'on'].includes(str('rank_open'));
    let rankFrom: string | null = null;
    let rankTo: string | null = null;
    if (!rankOpen) {
        rankFrom = str('rank_from') || null;
        rankTo = str('rank_to') || null;
        if (!rankFrom || !rankTo)
            return { error: 'Vui lòng chọn phân hạng (Từ hạng – Đến hạng) hoặc chọn Mở rộng.' };
        const fromIndex = (RANK_ORDER as readonly string[]).indexOf(rankFrom);
        const toIndex = (RANK_ORDER as readonly string[]).indexOf(rankTo);
        if (fromIndex < 0 || toIndex < 0)
            return { error: 'Hạng không hợp lệ.' };
        if (fromIndex > toIndex)
            return { error: `"Từ hạng" phải đứng trước hoặc bằng "Đến hạng" (thứ tự ${RANK_ORDER.join(', ')}).` };
    }
    const breakRule = str('break_rule');
    if (!breakRule)
        return { error: 'Vui lòng chọn luật phá.' };
    if (!BREAK_RULES.some(r => r.value === breakRule))
        return { error: 'Luật phá không hợp lệ.' };
    const raceRaw = str('race_to');
    let raceTo: number | null = null;
    if (raceRaw) {
        raceTo = Number(raceRaw);
        if (!Number.isInteger(raceTo) || raceTo < RACE_TO_MIN || raceTo > RACE_TO_MAX)
            return { error: `Số ván chạm phải từ ${RACE_TO_MIN} đến ${RACE_TO_MAX}.` };
    }
    return { maxPlayers, gameType, rankFrom, rankTo, breakRule, raceTo };
}
async function countRealPlayers(tournamentId: string) {
    return ((await db.prepare("SELECT COUNT(*) AS count FROM players WHERE tournament_id = ? AND id NOT LIKE 'BYE_%'").get(tournamentId)) as CountRow).count;
}
/** "Sửa thông tin giải": thể lệ được đổi trước trận đầu tiên; khi đã có trận thì khóa sơ đồ. */
export async function updateTournamentInfo(tournamentId: string, formData: FormData) {
    await requireOwnership(tournamentId);
    const t = (await db.prepare('SELECT owner_id, status, format, wildcard_slots, thumbnail_url FROM tournaments WHERE id = ?').get(tournamentId)) as (OwnerRow & { status: string; format: TournamentFormat; wildcard_slots: number; thumbnail_url: string | null }) | undefined;
    if (!t)
        return { error: 'Không tìm thấy giải đấu.' };
    const existingMatches = (await db.prepare('SELECT status, winner_id, player1_id, player2_id FROM matches WHERE tournament_id = ?').all(tournamentId)) as Array<Pick<Match, 'status' | 'winner_id' | 'player1_id' | 'player2_id'>>;
    const hasStartedMatch = existingMatches.some(match => {
        const isByeMatch = match.player1_id?.startsWith('BYE_') || match.player2_id?.startsWith('BYE_');
        return match.status === 'playing' || (!isByeMatch && match.winner_id !== null);
    });
    const canEditFormatBeforeStart = t.status === 'draft' || (t.status === 'active' && !hasStartedMatch);
    const shouldRebuildBracket = t.status === 'active' && existingMatches.length > 0 && !hasStartedMatch;
    const name = formData.has('name') ? String(formData.get('name') || '').trim() : null;
    if (formData.has('name') && (!name || name.length > 200)) {
        return { error: 'Tên giải đấu không được để trống và tối đa 200 ký tự.' };
    }
    const allowedFormats: TournamentFormat[] = ['single_elimination', 'double_elimination', 'double_to_single_top4', 'double_to_single_top16'];
    const requestedFormat = formData.has('format') ? String(formData.get('format') || '') as TournamentFormat : t.format;
    if (formData.has('format') && !allowedFormats.includes(requestedFormat)) {
        return { error: 'Thể lệ thi đấu không hợp lệ.' };
    }
    if (formData.has('format') && requestedFormat !== t.format) {
        if (!canEditFormatBeforeStart)
            return { error: 'Giải đã bắt đầu – thể lệ và sơ đồ thi đấu đã được khóa.' };
    }
    const requestedWildcardSlots = Number(formData.has('wildcard_slots') ? formData.get('wildcard_slots') : t.wildcard_slots);
    if (!Number.isInteger(requestedWildcardSlots) || requestedWildcardSlots < 0 || requestedWildcardSlots > 2) {
        return { error: 'Số suất Wild Card không hợp lệ.' };
    }
    const wildcardSlots = isHybridTournamentFormat(requestedFormat) ? requestedWildcardSlots : 0;
    const thumbnailEntry = formData.get('thumbnail');
    const hasNewThumbnail = thumbnailEntry instanceof File && thumbnailEntry.size > 0;
    const thumbnail = hasNewThumbnail
        ? await saveTournamentThumbnail(thumbnailEntry, tournamentId)
        : { thumbnailUrl: t.thumbnail_url || DEFAULT_TOURNAMENT_THUMBNAIL };
    if (thumbnail.error)
        return { error: thumbnail.error };
    const schedule = await parseScheduleInput(formData, t.owner_id);
    if ('error' in schedule)
        return { error: schedule.error };
    if (t.status !== 'draft') {
        if (COMPETITION_KEYS.some(key => formData.has(key)))
            return { error: 'Giải đã tạo sơ đồ – chỉ được đổi thể lệ trước trận đầu tiên; số cơ thủ và nội dung thi đấu đã khóa.' };
        const formatRequested = formData.has('format') || formData.has('wildcard_slots');
        if (formatRequested && !canEditFormatBeforeStart)
            return { error: 'Giải đã bắt đầu – thể lệ và sơ đồ thi đấu đã được khóa.' };
        const formatChanged = requestedFormat !== t.format || wildcardSlots !== t.wildcard_slots;
        await db.transaction(async () => {
            if (shouldRebuildBracket && formatChanged) {
                await db.prepare('DELETE FROM matches WHERE tournament_id = ?').run(tournamentId);
                await db.prepare('DELETE FROM wildcard_groups WHERE tournament_id = ?').run(tournamentId);
            }
            await db.prepare('UPDATE tournaments SET name = COALESCE(?, name), thumbnail_url = ?, starts_at = ?, ends_at = ?, venue_id = ?, format = ?, wildcard_slots = ? WHERE id = ?')
                .run(name, thumbnail.thumbnailUrl, schedule.startsAt, schedule.endsAt, schedule.venueId, requestedFormat, wildcardSlots, tournamentId);
        });
        if (shouldRebuildBracket && formatChanged) {
            const regenerated = await generateBracket(tournamentId, true);
            if ('error' in regenerated)
                return regenerated;
        }
    }
    else {
        const competition = parseCompetitionInput(formData);
        if ('error' in competition)
            return { error: competition.error };
        const result = await db.transaction(async () => {
            await db.prepare('SELECT id FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId);
            const registered = await countRealPlayers(tournamentId);
            if (competition.maxPlayers < registered)
                return { error: `Đã có ${registered} cơ thủ đăng ký – số tối đa không được thấp hơn ${registered}.` };
            await db.prepare('UPDATE tournaments SET name = COALESCE(?, name), thumbnail_url = ?, starts_at = ?, ends_at = ?, venue_id = ?, max_players = ?, game_type = ?, rank_from = ?, rank_to = ?, break_rule = ?, race_to = ?, format = ?, wildcard_slots = ? WHERE id = ?')
                .run(name, thumbnail.thumbnailUrl, schedule.startsAt, schedule.endsAt, schedule.venueId, competition.maxPlayers, competition.gameType, competition.rankFrom, competition.rankTo, competition.breakRule, competition.raceTo, requestedFormat, wildcardSlots, tournamentId);
            return null;
        })();
        if (result)
            return result;
    }
    revalidatePath(`/tournament/${tournamentId}`);
    revalidatePath(`/tournament/${tournamentId}/view`);
    revalidatePath('/dashboard');
    return { success: true };
}
// ── Cơ sở CLB ────────────────────────────────────────────────────────────────
export type ClubVenue = {
    id: string;
    name: string;
    address: string;
    sort_order: number;
    tournament_count: number;
};
export type VenueOptions = {
    mainAddress: string | null;
    venues: Pick<ClubVenue, 'id' | 'name' | 'address'>[];
};
const VENUE_NAME_MAX = 120;
const VENUE_ADDRESS_MAX = 300;
export async function getClubVenues(): Promise<ClubVenue[]> {
    const user = await getCurrentUser();
    if (!user)
        return [];
    return (await db.prepare(`
    SELECT v.id, v.name, v.address, v.sort_order,
      (SELECT COUNT(*) FROM tournaments t WHERE t.venue_id = v.id) AS tournament_count
    FROM club_venues v
    WHERE v.club_id = ?
    ORDER BY v.sort_order ASC, v.created_at ASC
  `).all(user.id)) as ClubVenue[];
}
async function getVenueOptionsForOwner(ownerId: string): Promise<VenueOptions> {
    const owner = (await db.prepare('SELECT club_address FROM users WHERE id = ?').get(ownerId)) as { club_address: string | null } | undefined;
    const venues = (await db.prepare('SELECT id, name, address FROM club_venues WHERE club_id = ? ORDER BY sort_order ASC, created_at ASC').all(ownerId)) as VenueOptions['venues'];
    return { mainAddress: owner?.club_address?.trim() || null, venues };
}
export async function getMyVenueOptions(): Promise<VenueOptions> {
    const user = await getCurrentUser();
    if (!user)
        return { mainAddress: null, venues: [] };
    return getVenueOptionsForOwner(user.id);
}
export async function getTournamentVenueOptions(tournamentId: string): Promise<VenueOptions> {
    await requireOwnership(tournamentId);
    const t = (await db.prepare('SELECT owner_id FROM tournaments WHERE id = ?').get(tournamentId)) as OwnerRow | undefined;
    if (!t)
        return { mainAddress: null, venues: [] };
    return getVenueOptionsForOwner(t.owner_id);
}
export async function saveClubVenue(formData: FormData) {
    const user = await getCurrentUser();
    if (!user)
        return { error: 'Vui lòng đăng nhập.' };
    const id = String(formData.get('id') || '').trim();
    const name = String(formData.get('name') || '').trim();
    const address = String(formData.get('address') || '').trim();
    if (!name || !address)
        return { error: 'Vui lòng nhập đủ tên cơ sở và địa chỉ.' };
    if (name.length > VENUE_NAME_MAX || address.length > VENUE_ADDRESS_MAX)
        return { error: `Tên cơ sở tối đa ${VENUE_NAME_MAX} ký tự, địa chỉ tối đa ${VENUE_ADDRESS_MAX} ký tự.` };
    if (id) {
        const result = await db.prepare('UPDATE club_venues SET name = ?, address = ? WHERE id = ? AND club_id = ?').run(name, address, id, user.id);
        if (result.changes === 0)
            return { error: 'Không tìm thấy cơ sở của bạn.' };
    }
    else {
        const next = (await db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM club_venues WHERE club_id = ?').get(user.id)) as { n: number };
        await db.prepare('INSERT INTO club_venues (id, club_id, name, address, sort_order) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), user.id, name, address, next.n);
    }
    revalidatePath('/dashboard/profile');
    revalidatePath('/dashboard');
    return { success: true };
}
export async function deleteClubVenue(id: string) {
    const user = await getCurrentUser();
    if (!user)
        return { error: 'Vui lòng đăng nhập.' };
    const venue = await db.prepare('SELECT id FROM club_venues WHERE id = ? AND club_id = ?').get(id, user.id);
    if (!venue)
        return { error: 'Không tìm thấy cơ sở của bạn.' };
    const used = (await db.prepare('SELECT COUNT(*) AS count FROM tournaments WHERE venue_id = ?').get(id)) as CountRow;
    if (used.count > 0)
        return { error: `Không thể xóa: đang có ${used.count} giải tổ chức tại cơ sở này. Hãy đổi địa điểm các giải đó trước.` };
    await db.prepare('DELETE FROM club_venues WHERE id = ? AND club_id = ?').run(id, user.id);
    revalidatePath('/dashboard/profile');
    return { success: true };
}
export type ClubProfile = {
    id: string;
    club_name: string | null;
    club_slug: string | null;
    club_address: string | null;
    subscription_tier: 'free' | 'vip';
};
export async function getClubProfile(): Promise<ClubProfile | null> {
    const user = await getCurrentUser();
    if (!user)
        return null;
    return (await (await db.prepare('SELECT id, club_name, club_slug, club_address, subscription_tier FROM users WHERE id = ?').get(user.id))) as ClubProfile;
}
export async function updateClubProfile(formData: FormData) {
    const user = await getCurrentUser();
    if (!user)
        return { error: 'Please login first' };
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
        (await (await db.prepare('UPDATE users SET club_name = ?, club_slug = ?, club_address = ? WHERE id = ?').run(clubName, clubSlug, clubAddress, user.id)));
        revalidatePath('/dashboard/profile');
        return { success: true };
    }
    catch (err: unknown) {
        if (err instanceof Error && err.message.includes('UNIQUE')) {
            return { error: 'Đường dẫn (Slug) này đã bị Câu lạc bộ khác sử dụng. Vui lòng chọn đường dẫn khác!' };
        }
        return { error: 'Đã xảy ra lỗi hệ thống' };
    }
}
export async function changePassword(formData: FormData) {
    const user = await getCurrentUser();
    if (!user) {
        return { error: 'Vui lòng đăng nhập lại để tiếp tục.' };
    }

    const currentPassword = ((formData.get('current_password') as string) || '').trim();
    const newPassword = ((formData.get('new_password') as string) || '').trim();
    const confirmPassword = ((formData.get('confirm_password') as string) || '').trim();

    if (!currentPassword || !newPassword || !confirmPassword) {
        return { error: 'Vui lòng điền đầy đủ các thông tin mật khẩu.' };
    }

    if (newPassword.length < 8) {
        return { error: 'Mật khẩu mới phải có ít nhất 8 ký tự.' };
    }

    if (newPassword !== confirmPassword) {
        return { error: 'Mật khẩu mới và mật khẩu xác nhận không khớp.' };
    }

    if (currentPassword === newPassword) {
        return { error: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.' };
    }

    try {
        const dbUser = (await db.prepare('SELECT password FROM users WHERE id = ?').get(user.id)) as { password?: string } | undefined;
        if (!dbUser || !dbUser.password) {
            return { error: 'Không tìm thấy thông tin tài khoản người dùng.' };
        }

        const isMatch = await verifyPassword(currentPassword, dbUser.password);
        if (!isMatch) {
            return { error: 'Mật khẩu hiện tại không chính xác.' };
        }

        const hashed = await hashPassword(newPassword);
        await db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, user.id);

        revalidatePath('/dashboard/profile');
        return { success: true };
    } catch {
        return { error: 'Đã xảy ra lỗi hệ thống khi đổi mật khẩu. Vui lòng thử lại.' };
    }
}
export async function addPlayer(tournamentId: string, formData: FormData) {
    await requireOwnership(tournamentId);
    const user = await getCurrentUser();
    if (!user)
        throw new Error('Unauthenticated');
    const name = formData.get('name') as string;
    const phone = ((formData.get('phone') as string) || '').trim() || null;
    const rank = normalizePlayerRank(formData.get('rank'));
    if (!name || name.trim() === '')
        return { error: 'Vui lòng nhập tên' };
    if (!rank)
        return { error: 'Vui lòng chọn hạng cơ thủ hợp lệ.' };
    const lowerName = name.trim().toLowerCase();
    const blocked = await db.transaction(async () => {
        // Khóa dòng giải để 2 người thêm cùng lúc không vượt số tối đa
        const t = (await db.prepare('SELECT max_players FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId)) as { max_players: number | null } | undefined;
        if (t?.max_players) {
            const registered = await countRealPlayers(tournamentId);
            if (registered + 1 > t.max_players)
                return `Đã đủ ${registered}/${t.max_players} – nâng số tối đa trong Sửa thông tin giải.`;
        }
        const profile = (await db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id)) as PlayerProfileIdRow | undefined;
        let profileId = profile?.id;
        if (!profileId) {
            profileId = randomUUID();
            (await db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name.trim(), user.id));
        }
        (await db.prepare('INSERT INTO players (id, tournament_id, name, phone, rank, profile_id) VALUES (?, ?, ?, ?, ?, ?)').run(randomUUID(), tournamentId, name.trim(), phone, rank, profileId));
        return null;
    })();
    if (blocked)
        return { error: blocked };
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function bulkAddPlayers(tournamentId: string, playersText: string) {
    await requireOwnership(tournamentId);
    const user = await getCurrentUser();
    if (!user)
        throw new Error('Unauthenticated');
    const rawRows = playersText.split('\n').map(n => n.trim()).filter(n => n.length > 0);
    if (rawRows.length === 0)
        return { error: 'Danh sách rỗng!' };
    const parsedRows = rawRows.map((row, index) => {
        const columns = row.split(',').map(column => column.trim());
        const name = columns[0] || '';
        const phone = columns[1] || null;
        const rank = normalizePlayerRank(columns[2] || null);
        return { line: index + 1, name, phone, rank, extraColumns: columns.length > 3 };
    });
    const invalidRows = parsedRows.filter(row => !row.name || !row.rank || row.extraColumns);
    if (invalidRows.length > 0) {
        const detail = invalidRows.slice(0, 5).map(row => {
            if (row.extraColumns)
                return `dòng ${row.line}: quá nhiều cột`;
            if (!row.name)
                return `dòng ${row.line}: thiếu tên`;
            return `dòng ${row.line}: thiếu hoặc sai hạng`;
        }).join('; ');
        return { error: `Danh sách chưa đúng định dạng. ${detail}. Định dạng: Tên,SĐT,Hạng` };
    }
    const result = (await (await db.transaction(async () => {
        const t = (await db.prepare('SELECT max_players FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId)) as { max_players: number | null } | undefined;
        const existingPlayers = (await db.prepare('SELECT name FROM players WHERE tournament_id = ?').all(tournamentId)) as {
            name: string;
        }[];
        const existingNames = new Set(existingPlayers.map(p => p.name.toLowerCase()));
        if (t?.max_players) {
            // Đếm trước số cơ thủ MỚI (bỏ trùng tên) – vượt tối đa thì từ chối cả danh sách
            const fresh = new Set(parsedRows.map(r => r.name.toLowerCase()).filter(n => !existingNames.has(n)));
            const registered = await countRealPlayers(tournamentId);
            if (registered + fresh.size > t.max_players) {
                const left = Math.max(0, t.max_players - registered);
                return { error: registered >= t.max_players
                        ? `Đã đủ ${registered}/${t.max_players} – nâng số tối đa trong Sửa thông tin giải.`
                        : `Danh sách có ${fresh.size} cơ thủ mới nhưng chỉ còn ${left} chỗ (đã đăng ký ${registered}/${t.max_players}) – nâng số tối đa trong Sửa thông tin giải.` };
            }
        }
        let added = 0;
        let duplicates = 0;
        const seenInBatch = new Set<string>();
        for (const row of parsedRows) {
            const lowerName = row.name.toLowerCase();
            if (existingNames.has(lowerName) || seenInBatch.has(lowerName)) {
                duplicates++;
            }
            else {
                const profile = (await db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id)) as PlayerProfileIdRow | undefined;
                let profileId = profile?.id;
                if (!profileId) {
                    profileId = randomUUID();
                    (await db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, row.name, user.id));
                }
                (await db.prepare('INSERT INTO players (id, tournament_id, name, phone, rank, profile_id) VALUES (?, ?, ?, ?, ?, ?)').run(randomUUID(), tournamentId, row.name, row.phone, row.rank, profileId));
                seenInBatch.add(lowerName);
                added++;
            }
        }
        return { added, duplicates };
    })())) as { added: number; duplicates: number } | { error: string };
    if ('error' in result)
        return { error: result.error };
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true, ...result };
}
export async function deleteTournament(id: string) {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin')
        throw new Error('Chỉ quyền Super Admin mới được xoá giải đấu');
    (await (await db.prepare('DELETE FROM tournaments WHERE id = ?').run(id)));
    revalidatePath('/dashboard');
}
export async function removePlayer(tournamentId: string, playerId: string) {
    await requireOwnership(tournamentId);
    (await (await db.prepare('DELETE FROM players WHERE id = ? AND tournament_id = ?').run(playerId, tournamentId)));
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function updatePlayerName(tournamentId: string, playerId: string, newName: string) {
    await requireOwnership(tournamentId);
    const trimmedName = newName.trim();
    if (!trimmedName)
        return { error: 'Tên cơ thủ không hợp lệ' };
    (await (await db.prepare('UPDATE players SET name = ? WHERE id = ? AND tournament_id = ?').run(trimmedName, playerId, tournamentId)));
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function updatePlayerInfo(tournamentId: string, playerId: string, input: {
    name: string;
    phone: string;
    rank: string;
}) {
    await requireOwnership(tournamentId);
    const tournament = (await db.prepare('SELECT status FROM tournaments WHERE id = ?').get(tournamentId)) as { status: string } | undefined;
    if (!tournament)
        return { error: 'Không tìm thấy giải đấu.' };
    if (tournament.status !== 'draft')
        return { error: 'Chỉ được sửa thông tin cơ thủ trước khi tạo sơ đồ nhánh.' };

    const name = input.name.trim();
    const phone = input.phone.trim() || null;
    const rank = normalizePlayerRank(input.rank);
    if (!name)
        return { error: 'Vui lòng nhập tên cơ thủ.' };
    if (!rank)
        return { error: 'Vui lòng chọn hạng cơ thủ hợp lệ.' };

    const player = (await db.prepare('SELECT id FROM players WHERE id = ? AND tournament_id = ?').get(playerId, tournamentId)) as { id: string } | undefined;
    if (!player)
        return { error: 'Không tìm thấy cơ thủ trong giải đấu.' };

    await db.prepare('UPDATE players SET name = ?, phone = ?, rank = ? WHERE id = ? AND tournament_id = ?').run(name, phone, rank, playerId, tournamentId);
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
export async function updatePlayerSeed(tournamentId: string, playerId: string, seed: number | null) {
    await requireOwnership(tournamentId);
    const tournament = (await (await db.prepare('SELECT status FROM tournaments WHERE id = ?').get(tournamentId))) as Tournament | undefined;
    if (!tournament)
        return { error: 'Không tìm thấy giải đấu.' };
    if (tournament.status !== 'draft') {
        return { error: 'Chỉ được chỉnh hạt giống trước khi tạo sơ đồ nhánh.' };
    }
    if (seed !== null && (!Number.isInteger(seed) || seed <= 0))
        seed = null;
    if (seed === null) {
        (await (await db.prepare('UPDATE players SET seed = NULL, seed_locked = 0 WHERE id = ? AND tournament_id = ?').run(playerId, tournamentId)));
        revalidatePath(`/tournament/${tournamentId}`);
        return { success: true };
    }
    const realPlayerCount = (await (await db.prepare("SELECT COUNT(*) as count FROM players WHERE tournament_id = ? AND id NOT LIKE 'BYE_%'").get(tournamentId))) as {
        count: number;
    };
    if (seed > realPlayerCount.count) {
        return { error: `Hạt giống không được lớn hơn số cơ thủ hiện có (${realPlayerCount.count}).` };
    }
    const duplicate = (await (await db.prepare(`
    SELECT name
    FROM players
    WHERE tournament_id = ?
      AND id != ?
      AND id NOT LIKE 'BYE_%'
      AND seed = ?
      AND seed_locked = 1
    LIMIT 1
  `).get(tournamentId, playerId, seed))) as {
        name: string;
    } | undefined;
    if (duplicate) {
        return { error: `Hạt giống số ${seed} đã được gán cho ${duplicate.name}.` };
    }
    (await (await db.prepare('UPDATE players SET seed = ?, seed_locked = 1 WHERE id = ? AND tournament_id = ?').run(seed, playerId, tournamentId)));
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
function getNextPowerOf2(n: number) {
    let count = 1;
    while (count < n)
        count *= 2;
    return count;
}
function shuffleInPlace<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [items[i], items[j]] = [items[j], items[i]];
    }
}
function isSeedLocked(player: Player) {
    return Number(player.seed_locked) === 1;
}
function validateLockedSeedSetup(realPlayers: Player[]) {
    const totalPlayers = realPlayers.length;
    const lockedPlayers = realPlayers.filter(p => isSeedLocked(p) && p.seed !== null);
    const seenSeeds = new Map<number, Player>();
    for (const player of lockedPlayers) {
        const seed = player.seed;
        if (!Number.isInteger(seed) || !seed || seed <= 0 || seed > totalPlayers) {
            return `Hạt giống của ${player.name} không hợp lệ. Seed phải nằm trong khoảng 1-${totalPlayers}.`;
        }
        const duplicate = seenSeeds.get(seed);
        if (duplicate) {
            return `Hạt giống số ${seed} đang bị trùng giữa ${duplicate.name} và ${player.name}.`;
        }
        seenSeeds.set(seed, player);
    }
    if (lockedPlayers.length < 2)
        return null;
    const powerOf2 = getNextPowerOf2(totalPlayers);
    const seedOrder = getStandardSeedOrder(powerOf2);
    for (let i = 0; i < seedOrder.length; i += 2) {
        const p1 = seenSeeds.get(seedOrder[i]);
        const p2 = seenSeeds.get(seedOrder[i + 1]);
        if (p1 && p2) {
            return `Hạt giống ${p1.seed} (${p1.name}) và hạt giống ${p2.seed} (${p2.name}) sẽ gặp nhau ngay vòng 1. Vui lòng đổi seed để tách nhánh.`;
        }
    }
    return null;
}
function assignBracketSeeds(realPlayers: Player[], preserveSeeds: boolean) {
    const validationError = validateLockedSeedSetup(realPlayers);
    if (validationError)
        return { error: validationError };
    const totalPlayers = realPlayers.length;
    if (preserveSeeds) {
        const usedSeeds = new Set<number>();
        const missingSeedPlayers: Player[] = [];
        for (const player of realPlayers) {
            if (player.seed && player.seed > 0 && player.seed <= totalPlayers && !usedSeeds.has(player.seed)) {
                usedSeeds.add(player.seed);
            }
            else {
                player.seed = null;
                missingSeedPlayers.push(player);
            }
        }
        const availableSeeds: number[] = [];
        for (let i = 1; i <= totalPlayers; i++) {
            if (!usedSeeds.has(i))
                availableSeeds.push(i);
        }
        missingSeedPlayers.forEach((player, index) => {
            player.seed = availableSeeds[index];
        });
    }
    else {
        const lockedPlayers = realPlayers.filter(p => isSeedLocked(p) && p.seed !== null);
        const lockedSeeds = new Set(lockedPlayers.map(p => p.seed));
        const unlockedPlayers = realPlayers.filter(p => !lockedPlayers.includes(p));
        const availableSeeds: number[] = [];
        for (let i = 1; i <= totalPlayers; i++) {
            if (!lockedSeeds.has(i))
                availableSeeds.push(i);
        }
        shuffleInPlace(unlockedPlayers);
        unlockedPlayers.forEach((player, index) => {
            player.seed = availableSeeds[index];
            player.seed_locked = 0;
        });
    }
    realPlayers.sort((a, b) => (a.seed || 0) - (b.seed || 0));
    return { players: realPlayers };
}
const HYBRID_KNOCKOUT_SIZE_BY_FORMAT: Partial<Record<TournamentFormat, number>> = {
    double_to_single_top4: 8,
    double_to_single_top16: 16,
};
function getHybridKnockoutSize(format: TournamentFormat) {
    return HYBRID_KNOCKOUT_SIZE_BY_FORMAT[format] ?? null;
}
function isHybridTournamentFormat(format: TournamentFormat) {
    return getHybridKnockoutSize(format) !== null;
}
function getHybridKnockoutLabel(format: TournamentFormat) {
    const size = getHybridKnockoutSize(format);
    return size ? `Top ${size}` : 'vòng loại';
}
async function insertSingleEliminationBracket(tournamentId: string, entrants: Player[], byePlayerId: string, phase: MatchPhase) {
    const totalEntrants = entrants.length;
    const powerOf2 = getNextPowerOf2(totalEntrants);
    const totalRounds = Math.log2(powerOf2);
    const seedOrder = getStandardSeedOrder(powerOf2);
    const wbTree: string[][] = [];
    for (let r = 0; r < totalRounds; r++) {
        wbTree[r] = [];
        const matchesInRound = powerOf2 / Math.pow(2, r + 1);
        for (let p = 0; p < matchesInRound; p++) {
            wbTree[r].push(randomUUID());
        }
    }
    for (let r = totalRounds - 1; r >= 0; r--) {
        const matchesInRound = wbTree[r].length;
        for (let pos = 0; pos < matchesInRound; pos++) {
            const matchId = wbTree[r][pos];
            let nextMatchId: string | null = null;
            if (r < totalRounds - 1) {
                nextMatchId = wbTree[r + 1][Math.floor(pos / 2)];
            }
            let p1: string | null = null;
            let p2: string | null = null;
            if (r === 0) {
                const s1 = seedOrder[pos * 2];
                const s2 = seedOrder[pos * 2 + 1];
                p1 = s1 <= totalEntrants ? entrants[s1 - 1].id : byePlayerId;
                p2 = s2 <= totalEntrants ? entrants[s2 - 1].id : byePlayerId;
            }
            const bracketType = r === totalRounds - 1 ? 'grand_final' : 'winners';
            (await (await db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, winner_id, next_match_id, bracket_type, loser_drop_match_id, phase)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(matchId, tournamentId, r + 1, pos, p1, p2, null, nextMatchId, bracketType, null, phase)));
        }
    }
}
async function insertHybridQualificationBracket(tournamentId: string, entrants: Player[], byePlayerId: string, powerOf2: number, totalRounds: number, seedOrder: number[], knockoutSize: number) {
    const knockoutRounds = Math.log2(knockoutSize);
    const wbQualifierRound = totalRounds - knockoutRounds;
    const lbQualifierRound = 2 * wbQualifierRound - 1;
    const wbTree: string[][] = [];
    for (let r = 0; r <= wbQualifierRound; r++) {
        wbTree[r] = [];
        const matchesInRound = powerOf2 / Math.pow(2, r + 1);
        for (let p = 0; p < matchesInRound; p++) {
            wbTree[r].push(randomUUID());
        }
    }
    const lbTree: string[][] = [];
    let lbMatchesInRound = powerOf2 / 4;
    for (let r = 0; r <= lbQualifierRound; r++) {
        lbTree[r] = [];
        for (let p = 0; p < lbMatchesInRound; p++) {
            lbTree[r].push(randomUUID());
        }
        if (r % 2 === 1) {
            lbMatchesInRound /= 2;
        }
    }
    for (let r = lbQualifierRound; r >= 0; r--) {
        const matchesInRound = lbTree[r].length;
        for (let pos = 0; pos < matchesInRound; pos++) {
            const matchId = lbTree[r][pos];
            let nextMatchId: string | null = null;
            if (r < lbQualifierRound) {
                nextMatchId = r % 2 === 0
                    ? lbTree[r + 1][pos]
                    : lbTree[r + 1][Math.floor(pos / 2)];
            }
            (await (await db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, bracket_type, next_match_id, phase)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(matchId, tournamentId, r + 1, pos, 'losers', nextMatchId, 'qualification')));
        }
    }
    for (let r = wbQualifierRound; r >= 0; r--) {
        const matchesInRound = wbTree[r].length;
        for (let pos = 0; pos < matchesInRound; pos++) {
            const matchId = wbTree[r][pos];
            const nextMatchId = r === wbQualifierRound
                ? null
                : wbTree[r + 1][Math.floor(pos / 2)];
            let loserDropMatchId: string | null = null;
            if (r === 0) {
                loserDropMatchId = lbTree[0][Math.floor(pos / 2)];
            }
            else {
                const lbTargetRound = 2 * r - 1;
                if (lbTargetRound <= lbQualifierRound && lbTree[lbTargetRound]) {
                    const count = lbTree[lbTargetRound].length;
                    const crossoverPos = (r % 2 === 1) ? (count - 1) - pos : pos;
                    loserDropMatchId = lbTree[lbTargetRound][crossoverPos] || lbTree[lbTargetRound][pos] || null;
                }
            }
            let p1: string | null = null;
            let p2: string | null = null;
            if (r === 0) {
                const s1 = seedOrder[pos * 2];
                const s2 = seedOrder[pos * 2 + 1];
                p1 = s1 <= entrants.length ? entrants[s1 - 1].id : byePlayerId;
                p2 = s2 <= entrants.length ? entrants[s2 - 1].id : byePlayerId;
            }
            (await (await db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, winner_id, next_match_id, bracket_type, loser_drop_match_id, phase)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(matchId, tournamentId, r + 1, pos, p1, p2, null, nextMatchId, 'winners', loserDropMatchId, 'qualification')));
        }
    }
}
export async function generateBracket(tournamentId: string, preserveSeeds: boolean = false) {
    await requireOwnership(tournamentId);
    const tournament = (await (await db.prepare('SELECT * FROM tournaments WHERE id = ?').get(tournamentId))) as Tournament;
    if (!tournament)
        return { error: 'Không tìm thấy giải đấu.' };
    const existingMatches = (await (await db.prepare('SELECT COUNT(*) as count FROM matches WHERE tournament_id = ?').get(tournamentId))) as {
        count: number;
    };
    if (existingMatches.count > 0) {
        return { error: 'Sơ đồ nhánh đã được tạo. Hãy dùng nút xáo trộn nhánh nếu muốn tạo lại trước khi giải bắt đầu.' };
    }
    const format = tournament?.format || 'double_elimination';
    const players = (await (await db.prepare('SELECT * FROM players WHERE tournament_id = ?').all(tournamentId))) as Player[];
    // filter out BYE if it already exists
    const realPlayers = players.filter(p => !p.id.startsWith('BYE_'));
    if (realPlayers.length < 2)
        return { error: 'Cần ít nhất 2 cơ thủ để bắt đầu.' };
    if (format === 'double_elimination' && realPlayers.length < 3) {
        return { error: 'Double Elimination cần ít nhất 3 cơ thủ. Với 2 cơ thủ, hãy chọn Single Elimination.' };
    }
    const seedPlan = assignBracketSeeds(realPlayers, preserveSeeds);
    if ('error' in seedPlan)
        return { error: seedPlan.error };
    const seedAssignments = realPlayers.map(p => ({
        id: p.id,
        seed: p.seed,
        seedLocked: isSeedLocked(p) ? 1 : 0,
    }));
    const totalPlayers = realPlayers.length;
    const powerOf2 = getNextPowerOf2(totalPlayers);
    const totalRounds = Math.log2(powerOf2);
    const seedOrder = getStandardSeedOrder(powerOf2);
    // Ensure BYE player exists
    const byePlayerId = 'BYE_' + tournamentId;
    (await (await db.prepare('INSERT OR IGNORE INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(byePlayerId, tournamentId, '(Bye)')));
    if (format === 'single_elimination') {
        // ── Single Elimination ──────────────────────────────────────
        const transaction = db.transaction(async () => {
            for (const player of seedAssignments) {
                (await db.prepare('UPDATE players SET seed = ?, seed_locked = ? WHERE id = ? AND tournament_id = ?').run(player.seed, player.seedLocked, player.id, tournamentId));
            }
            await insertSingleEliminationBracket(tournamentId, realPlayers, byePlayerId, 'main');
            // Process Byes Dynamically
            await resolvePendingByes(tournamentId);
            (await db.prepare("UPDATE tournaments SET status = 'active', hybrid_stage = 'main' WHERE id = ?").run(tournamentId));
        });
        (await transaction());
        revalidatePath(`/tournament/${tournamentId}`);
        return { success: true };
    }
    const hybridKnockoutSize = getHybridKnockoutSize(format);
    if (hybridKnockoutSize !== null) {
        const transaction = db.transaction(async () => {
            for (const player of seedAssignments) {
                (await db.prepare('UPDATE players SET seed = ?, seed_locked = ? WHERE id = ? AND tournament_id = ?').run(player.seed, player.seedLocked, player.id, tournamentId));
            }
            if (totalPlayers <= hybridKnockoutSize) {
                await insertSingleEliminationBracket(tournamentId, realPlayers, byePlayerId, 'knockout');
                await resolvePendingByes(tournamentId);
                (await db.prepare("UPDATE tournaments SET status = 'active', hybrid_stage = 'knockout' WHERE id = ?").run(tournamentId));
                return;
            }
            await insertHybridQualificationBracket(tournamentId, realPlayers, byePlayerId, powerOf2, totalRounds, seedOrder, hybridKnockoutSize);
            await resolvePendingByes(tournamentId);
            (await db.prepare("UPDATE tournaments SET status = 'active', hybrid_stage = 'qualification' WHERE id = ?").run(tournamentId));
        });
        (await transaction());
        await createHybridKnockoutIfReady(tournamentId);
        revalidatePath(`/tournament/${tournamentId}`);
        revalidatePath(`/tournament/${tournamentId}/view`);
        revalidatePath(`/tv/${tournamentId}`);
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
    const transaction = db.transaction(async () => {
        for (const player of seedAssignments) {
            (await db.prepare('UPDATE players SET seed = ?, seed_locked = ? WHERE id = ? AND tournament_id = ?').run(player.seed, player.seedLocked, player.id, tournamentId));
        }
        // 1. Insert GF
        (await db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, bracket_type, next_match_id, phase)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(gfId, tournamentId, 1, 0, 'grand_final', null, 'main'));
        // 2. Insert LB
        for (let r = lbRoundsCount - 1; r >= 0; r--) {
            const matchesInRound = lbTree[r].length;
            for (let pos = 0; pos < matchesInRound; pos++) {
                const matchId = lbTree[r][pos];
                let nextMatchId = null;
                if (r === lbRoundsCount - 1) {
                    nextMatchId = gfId;
                }
                else {
                    if (r % 2 === 0) {
                        nextMatchId = lbTree[r + 1][pos];
                    }
                    else {
                        nextMatchId = lbTree[r + 1][Math.floor(pos / 2)];
                    }
                }
                (await db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, bracket_type, next_match_id, phase)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(matchId, tournamentId, r + 1, pos, 'losers', nextMatchId, 'main'));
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
                }
                else {
                    nextMatchId = wbTree[r + 1][Math.floor(pos / 2)];
                }
                let loserDropMatchId = null;
                if (totalPlayers > 2) {
                    if (r === 0) {
                        loserDropMatchId = lbTree[0][Math.floor(pos / 2)];
                    }
                    else {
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
                (await db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, winner_id, next_match_id, bracket_type, loser_drop_match_id, phase)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(matchId, tournamentId, r + 1, pos, p1, p2, null, nextMatchId, 'winners', loserDropMatchId, 'main'));
            }
        }
        // Process Byes Dynamically
        await resolvePendingByes(tournamentId);
        (await db.prepare("UPDATE tournaments SET status = 'active', hybrid_stage = 'main' WHERE id = ?").run(tournamentId));
    });
    (await transaction());
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
type HybridQualifierRow = Player & {
    qualifier_position: number;
    qualifier_round: number;
};
function sortHybridQualifiers(rows: HybridQualifierRow[]) {
    return rows.sort((a, b) => {
        const seedA = a.seed ?? Number.MAX_SAFE_INTEGER;
        const seedB = b.seed ?? Number.MAX_SAFE_INTEGER;
        if (seedA !== seedB)
            return seedA - seedB;
        if (a.qualifier_round !== b.qualifier_round)
            return a.qualifier_round - b.qualifier_round;
        return a.qualifier_position - b.qualifier_position;
    });
}
async function getHybridKnockoutMatchCount(tournamentId: string) {
    return ((await (await db.prepare(`
    SELECT COUNT(*) as count
    FROM matches
    WHERE tournament_id = ?
      AND COALESCE(phase, 'main') = 'knockout'
  `).get(tournamentId))) as {
        count: number;
    }).count;
}
async function getHybridWildcardUsedSlots(tournamentId: string) {
    return ((await (await db.prepare(`
    SELECT COUNT(*) as count
    FROM matches
    WHERE tournament_id = ?
      AND bracket_type = 'wildcard'
      AND COALESCE(phase, 'main') = 'qualification'
      AND round = 1
      AND wildcard_group_id IS NOT NULL
  `).get(tournamentId))) as {
        count: number;
    }).count;
}
async function getHybridWildcardRemainingSlots(tournamentId: string) {
    const tournament = (await (await db.prepare('SELECT status, format, hybrid_stage, wildcard_slots FROM tournaments WHERE id = ?').get(tournamentId))) as Tournament | undefined;
    if (!tournament || !isHybridTournamentFormat(tournament.format))
        return 0;
    if (tournament.status !== 'active')
        return 0;
    if (tournament.hybrid_stage === 'knockout' || await getHybridKnockoutMatchCount(tournamentId) > 0)
        return 0;
    const configuredSlots = Math.max(0, Number(tournament.wildcard_slots || 0));
    if (configuredSlots === 0)
        return 0;
    return Math.max(0, configuredSlots - await getHybridWildcardUsedSlots(tournamentId));
}
async function createHybridWildcardPlayIns(tournamentId: string, losersQualifiers: HybridQualifierRow[], wildcardWinners: HybridQualifierRow[]) {
    const playInCount = Math.min(losersQualifiers.length, wildcardWinners.length);
    if (playInCount === 0)
        return false;
    const targets = [...losersQualifiers]
        .sort((a, b) => {
        const seedA = a.seed ?? Number.MAX_SAFE_INTEGER;
        const seedB = b.seed ?? Number.MAX_SAFE_INTEGER;
        if (seedA !== seedB)
            return seedB - seedA;
        if (a.qualifier_round !== b.qualifier_round)
            return b.qualifier_round - a.qualifier_round;
        return b.qualifier_position - a.qualifier_position;
    })
        .slice(0, playInCount);
    const challengers = [...wildcardWinners]
        .sort((a, b) => a.qualifier_position - b.qualifier_position)
        .slice(0, playInCount);
    const transaction = db.transaction(async () => {
        for (let i = 0; i < playInCount; i++) {
            (await db.prepare(`
        INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, bracket_type, next_match_id, loser_drop_match_id, wildcard_group_id, phase)
        VALUES (?, ?, ?, ?, ?, ?, 'wildcard', NULL, NULL, NULL, 'qualification')
      `).run(randomUUID(), tournamentId, 2, i, targets[i].id, challengers[i].id));
        }
    });
    (await transaction());
    return true;
}
async function createHybridKnockoutIfReady(tournamentId: string) {
    return db.transaction(async () => {
        await db.prepare('SELECT id FROM tournaments WHERE id = ? FOR UPDATE').get(tournamentId);
        return createHybridKnockoutLocked(tournamentId);
    })();
}
async function createHybridKnockoutLocked(tournamentId: string) {
    const tournament = (await (await db.prepare('SELECT * FROM tournaments WHERE id = ?').get(tournamentId))) as Tournament | undefined;
    if (!tournament)
        return false;
    const knockoutSize = getHybridKnockoutSize(tournament.format);
    if (knockoutSize === null)
        return false;
    const qualifiersPerBracket = knockoutSize / 2;
    const existingKnockout = { count: await getHybridKnockoutMatchCount(tournamentId) };
    if (existingKnockout.count > 0) {
        (await (await db.prepare("UPDATE tournaments SET hybrid_stage = 'knockout' WHERE id = ? AND hybrid_stage != 'knockout'").run(tournamentId)));
        return false;
    }
    const playingQualification = (await (await db.prepare(`
    SELECT COUNT(*) as count
    FROM matches
    WHERE tournament_id = ?
      AND COALESCE(phase, 'main') = 'qualification'
      AND status = 'playing'
  `).get(tournamentId))) as {
        count: number;
    };
    if (playingQualification.count > 0)
        return false;
    const getTerminalQualifiers = async (bracketType: 'winners' | 'losers') => (await (await db.prepare(`
    SELECT p.*, m.position as qualifier_position, m.round as qualifier_round
    FROM matches m
    JOIN players p ON p.id = m.winner_id
    WHERE m.tournament_id = ?
      AND COALESCE(m.phase, 'main') = 'qualification'
      AND m.bracket_type = ?
      AND m.next_match_id IS NULL
      AND m.winner_id IS NOT NULL
      AND m.winner_id NOT LIKE 'BYE_%'
    ORDER BY m.round ASC, m.position ASC
  `).all(tournamentId, bracketType))) as HybridQualifierRow[];
    const winnersQualifiers = sortHybridQualifiers(await getTerminalQualifiers('winners'));
    let losersQualifiers = sortHybridQualifiers(await getTerminalQualifiers('losers'));
    if (winnersQualifiers.length !== qualifiersPerBracket || losersQualifiers.length !== qualifiersPerBracket) {
        return false;
    }
    const wildcardEntryMatches = (await (await db.prepare(`
    SELECT p.*, m.position as qualifier_position, m.round as qualifier_round
    FROM matches m
    JOIN players p ON p.id = m.winner_id
    WHERE m.tournament_id = ?
      AND COALESCE(m.phase, 'main') = 'qualification'
      AND m.bracket_type = 'wildcard'
      AND m.round = 1
      AND m.wildcard_group_id IS NOT NULL
      AND m.winner_id IS NOT NULL
      AND m.winner_id NOT LIKE 'BYE_%'
    ORDER BY m.position ASC
  `).all(tournamentId))) as HybridQualifierRow[];
    const pendingWildcardEntries = (await (await db.prepare(`
    SELECT COUNT(*) as count
    FROM matches
    WHERE tournament_id = ?
      AND COALESCE(phase, 'main') = 'qualification'
      AND bracket_type = 'wildcard'
      AND round = 1
      AND wildcard_group_id IS NOT NULL
      AND winner_id IS NULL
  `).get(tournamentId))) as {
        count: number;
    };
    if (pendingWildcardEntries.count > 0)
        return false;
    if (wildcardEntryMatches.length > 0) {
        const playInMatches = (await (await db.prepare(`
      SELECT *
      FROM matches
      WHERE tournament_id = ?
        AND COALESCE(phase, 'main') = 'qualification'
        AND bracket_type = 'wildcard'
        AND round = 2
      ORDER BY position ASC
    `).all(tournamentId))) as Match[];
        if (playInMatches.length === 0) {
            return await createHybridWildcardPlayIns(tournamentId, losersQualifiers, wildcardEntryMatches);
        }
        if (playInMatches.length < wildcardEntryMatches.length)
            return false;
        if (playInMatches.some(m => !m.winner_id))
            return false;
        const challengedPlayerIds = new Set(playInMatches.map(m => m.player1_id).filter(Boolean) as string[]);
        const playInWinnerRows = await Promise.all(playInMatches.map(async (m) => {
            if (!m.winner_id)
                return null;
            const player = (await (await db.prepare('SELECT * FROM players WHERE id = ?').get(m.winner_id))) as Player | undefined;
            if (!player)
                return null;
            return {
                ...player,
                qualifier_position: m.position,
                qualifier_round: m.round,
            };
        }));
        const playInWinners = playInWinnerRows.filter(Boolean) as HybridQualifierRow[];
        if (playInWinners.length !== playInMatches.length)
            return false;
        losersQualifiers = sortHybridQualifiers([
            ...losersQualifiers.filter(q => !challengedPlayerIds.has(q.id)),
            ...playInWinners,
        ]);
        if (losersQualifiers.length !== qualifiersPerBracket)
            return false;
    }
    const rankedQualifiers: Player[] = [];
    const seen = new Set<string>();
    for (const qualifier of [...winnersQualifiers, ...losersQualifiers]) {
        if (!seen.has(qualifier.id)) {
            seen.add(qualifier.id);
            rankedQualifiers.push(qualifier);
        }
    }
    if (rankedQualifiers.length !== knockoutSize)
        return false;
    const byePlayerId = 'BYE_' + tournamentId;
    const transaction = db.transaction(async () => {
        (await db.prepare('INSERT OR IGNORE INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(byePlayerId, tournamentId, '(Bye)'));
        await insertSingleEliminationBracket(tournamentId, rankedQualifiers, byePlayerId, 'knockout');
        await resolvePendingByes(tournamentId);
        (await db.prepare("UPDATE tournaments SET hybrid_stage = 'knockout' WHERE id = ?").run(tournamentId));
    });
    (await transaction());
    return true;
}
export async function maybeCreateHybridKnockout(tournamentId: string) {
    await requireOwnership(tournamentId);
    const created = await createHybridKnockoutIfReady(tournamentId);
    if (created) {
        revalidatePath(`/tournament/${tournamentId}`);
        revalidatePath(`/tournament/${tournamentId}/view`);
        revalidatePath(`/tv/${tournamentId}`);
    }
    return { success: true, created };
}
export const maybeCreateHybridTop16Knockout = maybeCreateHybridKnockout;
export async function resetAndRegenerateBracket(tournamentId: string) {
    await requireOwnership(tournamentId);
    const matches = (await (await db.prepare('SELECT * FROM matches WHERE tournament_id = ?').all(tournamentId))) as Match[];
    const hasStarted = matches.some(m => {
        const isP1Bye = m.player1_id?.startsWith('BYE_');
        const isP2Bye = m.player2_id?.startsWith('BYE_');
        const isRealMatch = !isP1Bye && !isP2Bye;
        if (m.status === 'playing')
            return true;
        if (isRealMatch && m.winner_id !== null)
            return true;
        return false;
    });
    if (hasStarted) {
        return { error: 'Không thể xáo trộn khi giải đã bắt đầu' };
    }
    const players = (await (await db.prepare('SELECT * FROM players WHERE tournament_id = ?').all(tournamentId))) as Player[];
    const realPlayers = players.filter(p => !p.id.startsWith('BYE_'));
    const seedValidationError = validateLockedSeedSetup(realPlayers);
    if (seedValidationError) {
        return { error: seedValidationError };
    }
    (await (await db.transaction(async () => {
        (await db.prepare('DELETE FROM matches WHERE tournament_id = ?').run(tournamentId));
    })()));
    return generateBracket(tournamentId);
}
export async function swapPlayers(tournamentId: string, player1Id: string, player2Id: string) {
    await requireOwnership(tournamentId);
    if (player1Id === player2Id)
        return { success: true };
    if (player1Id.startsWith('BYE_') || player2Id.startsWith('BYE_')) {
        return { error: 'Không thể di chuyển vị trí lượt kết rỗng (BYE).' };
    }
    const matches = (await (await db.prepare('SELECT * FROM matches WHERE tournament_id = ?').all(tournamentId))) as Match[];
    const hasStarted = matches.some(m => {
        const isP1Bye = m.player1_id?.startsWith('BYE_');
        const isP2Bye = m.player2_id?.startsWith('BYE_');
        const isRealMatch = !isP1Bye && !isP2Bye;
        if (m.status === 'playing')
            return true;
        if (isRealMatch && m.winner_id !== null)
            return true;
        return false;
    });
    if (hasStarted) {
        return { error: 'Không thể chỉnh sửa nhánh khi giải đã bắt đầu' };
    }
    // Perform an atomic swap of player IDs everywhere they appear in the matches table
    (await (await db.transaction(async () => {
        (await db.prepare(`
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
       `).run(player1Id, player2Id, player2Id, player1Id, player1Id, player2Id, player2Id, player1Id, player1Id, player2Id, player2Id, player1Id, tournamentId));
    })()));
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true };
}
// ── Wild Card Feature ────────────────────────────────────────────────────────
export async function getWildCardGroups(tournamentId: string): Promise<WildcardGroup[]> {
    return (await (await db.prepare('SELECT * FROM wildcard_groups WHERE tournament_id = ? ORDER BY created_at ASC').all(tournamentId))) as WildcardGroup[];
}
export async function getAvailableLBSlots(tournamentId: string): Promise<number> {
    const tournament = (await (await db.prepare('SELECT format FROM tournaments WHERE id = ?').get(tournamentId))) as {
        format: TournamentFormat;
    } | undefined;
    if (tournament && isHybridTournamentFormat(tournament.format)) {
        return getHybridWildcardRemainingSlots(tournamentId);
    }
    if (tournament?.format !== 'double_elimination')
        return 0;
    const lbMatches = (await (await db.prepare(`SELECT * FROM matches 
     WHERE tournament_id = ? AND bracket_type = 'losers' AND status = 'waiting'
     AND (player1_id LIKE 'BYE_%' OR player2_id LIKE 'BYE_%')
     ORDER BY round ASC`).all(tournamentId))) as Match[];
    let availableCount = 0;
    for (const lb of lbMatches) {
        const nullCount = (lb.player1_id?.startsWith('BYE_') ? 1 : 0) + (lb.player2_id?.startsWith('BYE_') ? 1 : 0);
        const wcMatches = (await (await db.prepare(`SELECT COUNT(*) as count FROM matches WHERE tournament_id = ? AND bracket_type = 'wildcard' AND next_match_id = ? AND status != 'done'`).get(tournamentId, lb.id))) as {
            count: number;
        };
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
    if (!user)
        throw new Error('Unauthenticated');
    const tournament = (await (await db.prepare('SELECT * FROM tournaments WHERE id = ?').get(tournamentId))) as Tournament | undefined;
    if (!tournament || (tournament.format !== 'double_elimination' && !isHybridTournamentFormat(tournament.format))) {
        return { error: 'Wild Card chỉ áp dụng cho các thể thức có 2 mạng.' };
    }
    const cleanNames = playerNames.map(n => n.trim()).filter(n => n.length > 0);
    if (cleanNames.length < 2)
        return { error: 'Cần ít nhất 2 cơ thủ Wild Card.' };
    if (cleanNames.length > 8)
        return { error: 'Tối đa 8 cơ thủ mỗi đợt Wild Card.' };
    const hybridKnockoutSize = getHybridKnockoutSize(tournament.format);
    if (hybridKnockoutSize !== null) {
        const knockoutLabel = getHybridKnockoutLabel(tournament.format);
        if (tournament.status !== 'active')
            return { error: 'Chỉ thêm Wild Card sau khi giải đã bắt đầu vòng loại.' };
        if (tournament.hybrid_stage === 'knockout' || await getHybridKnockoutMatchCount(tournamentId) > 0) {
            return { error: `Wild Card đã đóng vì giải đã vào ${knockoutLabel}.` };
        }
        if (cleanNames.length % 2 !== 0) {
            return { error: 'Chế độ này cần số cơ thủ Wild Card chẵn để tạo cặp play-in công bằng.' };
        }
        const terminalQualificationCount = ((await (await db.prepare(`
      SELECT COUNT(*) as count
      FROM matches
      WHERE tournament_id = ?
        AND COALESCE(phase, 'main') = 'qualification'
        AND bracket_type IN ('winners', 'losers')
        AND next_match_id IS NULL
        AND winner_id IS NOT NULL
        AND winner_id NOT LIKE 'BYE_%'
    `).get(tournamentId))) as {
            count: number;
        }).count;
        if (terminalQualificationCount >= hybridKnockoutSize) {
            return { error: `Vòng loại đã chốt đủ ${knockoutLabel}, không thể thêm Wild Card mới.` };
        }
        const existingPlayIns = ((await (await db.prepare(`
      SELECT COUNT(*) as count
      FROM matches
      WHERE tournament_id = ?
        AND COALESCE(phase, 'main') = 'qualification'
        AND bracket_type = 'wildcard'
        AND round = 2
    `).get(tournamentId))) as {
            count: number;
        }).count;
        if (existingPlayIns > 0) {
            return { error: 'Hệ thống đã tạo trận play-in Wild Card, không thể thêm đợt mới.' };
        }
        const slotsNeeded = cleanNames.length / 2;
        const remainingSlots = await getHybridWildcardRemainingSlots(tournamentId);
        if (slotsNeeded > remainingSlots) {
            return { error: `Không đủ suất Wild Card! Cần ${slotsNeeded} suất nhưng chỉ còn ${remainingSlots}.` };
        }
        const result = (await (await db.transaction(async () => {
            const groupId = randomUUID();
            const groupLabel = `Wild Card Đợt ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
            (await db.prepare('INSERT INTO wildcard_groups (id, tournament_id, label) VALUES (?, ?, ?)').run(groupId, tournamentId, groupLabel));
            const wcPlayers: {
                id: string;
                name: string;
            }[] = [];
            for (const name of cleanNames) {
                const lowerName = name.toLowerCase();
                const profile = (await db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id)) as {
                    id: string;
                } | undefined;
                let profileId = profile?.id;
                if (!profileId) {
                    profileId = randomUUID();
                    (await db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name, user.id));
                }
                const playerId = randomUUID();
                (await db.prepare('INSERT INTO players (id, tournament_id, name, profile_id) VALUES (?, ?, ?, ?)').run(playerId, tournamentId, name, profileId));
                wcPlayers.push({ id: playerId, name });
            }
            wcPlayers.sort(() => Math.random() - 0.5);
            const usedSlots = await getHybridWildcardUsedSlots(tournamentId);
            for (let i = 0; i < slotsNeeded; i++) {
                const p1 = wcPlayers[i * 2];
                const p2 = wcPlayers[i * 2 + 1];
                (await db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, bracket_type, next_match_id, loser_drop_match_id, wildcard_group_id, phase)
          VALUES (?, ?, ?, ?, ?, ?, 'wildcard', NULL, NULL, ?, 'qualification')
        `).run(randomUUID(), tournamentId, 1, usedSlots + i, p1.id, p2.id, groupId));
            }
            return { groupId, wcMatchCount: slotsNeeded, entryLbRound: 0 };
        })()));
        revalidatePath(`/tournament/${tournamentId}`);
        revalidatePath(`/tournament/${tournamentId}/view`);
        revalidatePath(`/tv/${tournamentId}`);
        return { success: true, ...result };
    }
    // Tìm các LB slot còn trống, sắp xếp theo round sớm nhất
    const lbSlots = (await (await db.prepare(`SELECT * FROM matches 
     WHERE tournament_id = ? AND bracket_type = 'losers' AND status = 'waiting'
     AND (player1_id LIKE 'BYE_%' OR player2_id LIKE 'BYE_%')
     ORDER BY round ASC, position ASC`).all(tournamentId))) as Match[];
    const availableLbMatchIds: Match[] = [];
    for (const lb of lbSlots) {
        const nullCount = (lb.player1_id?.startsWith('BYE_') ? 1 : 0) + (lb.player2_id?.startsWith('BYE_') ? 1 : 0);
        const wcMatches = (await (await db.prepare(`SELECT COUNT(*) as count FROM matches WHERE tournament_id = ? AND bracket_type = 'wildcard' AND next_match_id = ? AND status != 'done'`).get(tournamentId, lb.id))) as {
            count: number;
        };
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
    const result = (await (await db.transaction(async () => {
        // Tạo Wild Card group
        const groupId = randomUUID();
        const groupLabel = `Wild Card Đợt ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
        (await db.prepare('INSERT INTO wildcard_groups (id, tournament_id, label) VALUES (?, ?, ?)').run(groupId, tournamentId, groupLabel));
        // Tạo players
        const wcPlayers: {
            id: string;
            name: string;
        }[] = [];
        for (const name of cleanNames) {
            const lowerName = name.toLowerCase();
            const profile = (await db.prepare('SELECT id FROM player_profiles WHERE lower(name) = ? AND club_id = ?').get(lowerName, user.id)) as {
                id: string;
            } | undefined;
            let profileId = profile?.id;
            if (!profileId) {
                profileId = randomUUID();
                (await db.prepare('INSERT INTO player_profiles (id, name, club_id) VALUES (?, ?, ?)').run(profileId, name, user.id));
            }
            const playerId = randomUUID();
            (await db.prepare('INSERT INTO players (id, tournament_id, name, profile_id) VALUES (?, ?, ?, ?)').run(playerId, tournamentId, name, profileId));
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
            (await db.prepare(`
          INSERT INTO matches (id, tournament_id, round, position, player1_id, player2_id, bracket_type, next_match_id, loser_drop_match_id, wildcard_group_id, phase)
          VALUES (?, ?, ?, ?, ?, ?, 'wildcard', ?, NULL, ?, 'main')
        `).run(wcMatchId, tournamentId, i + 1, i, p1.id, p2.id, targetLbMatch.id, groupId));
        }
        // Nếu số lẻ: đặt cơ thủ cuối trực tiếp vào LB slot (thay BYE), không tạo WC match
        if (hasOdd) {
            const byePlayer = wcPlayers[wcMatchCount * 2];
            const targetLbMatch = availableLbMatchIds[slotsNeeded - 1];
            const target = (await db.prepare('SELECT player1_id, player2_id FROM matches WHERE id = ? AND tournament_id = ?').get(targetLbMatch.id, tournamentId)) as Match;
            if (target.player1_id?.startsWith('BYE_')) {
                (await db.prepare('UPDATE matches SET player1_id = ? WHERE id = ? AND tournament_id = ?').run(byePlayer.id, targetLbMatch.id, tournamentId));
            }
            else {
                (await db.prepare('UPDATE matches SET player2_id = ? WHERE id = ? AND tournament_id = ?').run(byePlayer.id, targetLbMatch.id, tournamentId));
            }
        }
        await resolvePendingByes(tournamentId);
        return { groupId, wcMatchCount, entryLbRound: availableLbMatchIds[0].round };
    })()));
    revalidatePath(`/tournament/${tournamentId}`);
    return { success: true, ...result };
}
// ── Tournament Results ────────────────────────────────────────────────────────
export type TournamentResults = {
    champion: PublicPlayer | null;
    runnerUp: PublicPlayer | null;
    thirdPlace: PublicPlayer[]; // 0–2 confirmed players, grows as tournament progresses
    isComplete: boolean; // true only once champion+runnerUp are determined
};
export async function getTournamentResults(tournamentId: string): Promise<TournamentResults | null> {
    const rawMatches = (await (await db.prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC').all(tournamentId))) as Match[];
    // Kết quả hiển thị công khai (podium, TV) – chỉ lấy cột không nhạy cảm.
    const rawPlayers = (await (await db.prepare('SELECT id, name, rank, seed FROM players WHERE tournament_id = ?').all(tournamentId))) as PublicPlayer[];
    const t = (await (await db.prepare('SELECT format FROM tournaments WHERE id = ?').get(tournamentId))) as {
        format: string;
    } | undefined;
    if (!t)
        return null;
    const resultMatches = (t.format === 'double_to_single_top4' || t.format === 'double_to_single_top16')
        ? rawMatches.filter(m => (m.phase || 'main') === 'knockout')
        : rawMatches;
    const find = (id: string | null): PublicPlayer | null => !id || id.startsWith('BYE_') ? null : (rawPlayers.find(p => p.id === id) ?? null);
    const loserOf = (m: Match): PublicPlayer | null => find(m.player1_id === m.winner_id ? m.player2_id : m.player1_id);
    let champion: PublicPlayer | null = null;
    let runnerUp: PublicPlayer | null = null;
    const thirdPlace: PublicPlayer[] = [];
    // Determine champion & runner-up from Grand Final
    const gfMatches = resultMatches.filter(m => m.bracket_type === 'grand_final').sort((a, b) => a.round - b.round);
    const lastGF = gfMatches.length > 0 ? gfMatches[gfMatches.length - 1] : null;
    const isComplete = !!(lastGF?.winner_id);
    if (isComplete && lastGF) {
        champion = find(lastGF.winner_id);
        runnerUp = loserOf(lastGF);
    }
    // Determine bronze medalists incrementally as matches complete
    if (t.format === 'double_elimination') {
        const lb = resultMatches.filter(m => m.bracket_type === 'losers');
        if (lb.length > 0) {
            const maxRound = Math.max(...lb.map(m => m.round));
            // LB Semi (2nd-to-last LB round) loser is confirmed first
            const lbSemi = lb.find(m => m.round === maxRound - 1 && m.winner_id !== null);
            const lbFinal = lb.find(m => m.round === maxRound && m.winner_id !== null);
            if (lbSemi) {
                const p = loserOf(lbSemi);
                if (p)
                    thirdPlace.push(p);
            }
            if (lbFinal) {
                const p = loserOf(lbFinal);
                if (p)
                    thirdPlace.push(p);
            }
        }
    }
    else {
        // Single elimination: losers of the last winners-bracket round = semi-finals
        const wb = resultMatches.filter(m => m.bracket_type === 'winners');
        if (wb.length > 0) {
            const maxRound = Math.max(...wb.map(m => m.round));
            const semis = wb.filter(m => m.round === maxRound && m.winner_id !== null);
            for (const semi of semis) {
                const p = loserOf(semi);
                if (p)
                    thirdPlace.push(p);
            }
        }
    }
    // Return null only when there is nothing worth displaying yet
    if (!isComplete && thirdPlace.length === 0)
        return null;
    return { champion, runnerUp, thirdPlace, isComplete };
}
export async function completeTournament(tournamentId: string) {
    await requireOwnership(tournamentId);
    (await (await db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tournamentId)));
    revalidatePath(`/tournament/${tournamentId}`);
    revalidatePath(`/tournament/${tournamentId}/view`);
    return { success: true };
}
