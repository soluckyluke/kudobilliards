import db from '@/lib/db';
import { Tournament } from '@/app/actions';
import Link from 'next/link';
import { Trophy, Users } from 'lucide-react';
import { getRankBadge } from '@/lib/elo';
import { TournamentScheduleInfo } from '@/app/components/TournamentScheduleInfo';
import { getTournamentStatusLabel, getTournamentFormatLabel } from '@/lib/tournament-status';
import { CompetitionLabel } from '@/app/components/CompetitionLabel';
const DEFAULT_TOURNAMENT_THUMBNAIL = '/tournament-default.png';
type ClubRow = {
    id: string;
    club_name: string | null;
    club_address: string | null;
};
type LeaderboardPlayerRow = {
    id: string;
    name: string;
    elo_rating: number;
    matches_played: number;
    wins: number;
};
export default async function ClubProfilePage({ params }: {
    params: Promise<{
        club_slug: string;
    }>;
}) {
    const { club_slug } = await params;
    // Find club by slug
    const club = (await (await db.prepare('SELECT id, club_name, club_address FROM users WHERE club_slug = ?').get(club_slug))) as ClubRow | undefined;
    if (!club) {
        return (<div style={{ padding: '4rem 2rem', textAlign: 'center', minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
         <h1 style={{ fontSize: '3rem', color: '#ff5252', marginBottom: '1rem' }}>404</h1>
         <h2>Câu lạc bộ không tồn tại!</h2>
         <p style={{ color: '#888', marginTop: '1rem' }}>Đường dẫn này không thuộc về Câu lạc bộ nào trên hệ thống.</p>
         <Link href="/" className="btn btn-primary" style={{ marginTop: '2rem' }}>Về Trang Chủ</Link>
      </div>);
    }
    // Get tournaments of this club
    const tournaments = (await (await db.prepare(`
    SELECT t.id, t.name, t.status, t.thumbnail_url, t.format, t.created_at, t.starts_at, t.ends_at,
      t.max_players, t.game_type, t.rank_from, t.rank_to, t.break_rule, t.race_to,
      (
        SELECT COUNT(*)
        FROM players p
        WHERE p.tournament_id = t.id
          AND p.id NOT LIKE 'BYE_%'
      ) AS player_count,
      v.name AS venue_name, CASE WHEN v.id IS NOT NULL THEN v.address ELSE ? END AS venue_address
    FROM tournaments t
    LEFT JOIN club_venues v ON v.id = t.venue_id AND v.club_id = t.owner_id
    WHERE t.owner_id = ?
    ORDER BY t.created_at DESC
  `).all(club.club_address, club.id))) as Tournament[];
    // Get champion names for completed tournaments in one query
    const championsRaw = (await (await db.prepare(`
    SELECT m.tournament_id, p.name AS champion_name
    FROM matches m
    JOIN players p ON p.id = m.winner_id
    WHERE m.bracket_type = 'grand_final' AND m.winner_id IS NOT NULL
    ORDER BY m.round DESC
  `).all())) as Array<{
        tournament_id: string;
        champion_name: string;
    }>;
    const championMap = new Map<string, string>();
    for (const row of championsRaw) {
        if (!championMap.has(row.tournament_id))
            championMap.set(row.tournament_id, row.champion_name);
    }
    const registeringCount = tournaments.filter(t => t.status === 'draft').length;
    const activeCount = tournaments.filter(t => t.status === 'active').length;
    const completedCount = tournaments.filter(t => t.status === 'completed').length;
    return (<div style={{ maxWidth: '900px', margin: '0 auto' }}>
        {/* Banner Quán */}
        <div style={{
            background: 'linear-gradient(135deg, #1e1e1e 0%, #2a2a2a 100%)',
            border: '1px solid #333',
            borderRadius: '12px',
            padding: '3rem 2rem',
            textAlign: 'center',
            marginBottom: '3rem',
            position: 'relative',
            overflow: 'hidden'
        }}>
           <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'linear-gradient(90deg, #4caf50, #ffeb3b, #f44336)' }}></div>
           
           <div style={{ width: '80px', height: '80px', margin: '0 auto 1.5rem auto', backgroundColor: '#333', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', border: '2px solid #555' }}>
              🎱
           </div>
           
           <h1 style={{ fontSize: '2.5rem', margin: '0 0 0.5rem 0', fontWeight: 'bold', color: '#fff' }}>
              {club.club_name}
           </h1>
           <p style={{ color: '#aaa', fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              📍 {club.club_address || 'Chưa cập nhật địa chỉ'}
           </p>

           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', maxWidth: '420px', margin: '2rem auto 0' }}>
              {[
                { label: 'Đang ghi danh', value: registeringCount, color: '#38bdf8' },
                { label: 'Đang diễn ra', value: activeCount, color: '#4caf50' },
                { label: 'Đã kết thúc', value: completedCount, color: '#fff' },
              ].map((stat, i) => (<div key={stat.label} style={{ textAlign: 'center', padding: '0 0.4rem', borderLeft: i > 0 ? '1px solid #444' : 'none' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: stat.color }}>{stat.value}</div>
                  <div style={{ fontSize: '0.78rem', color: '#888', textTransform: 'uppercase', lineHeight: 1.3 }}>{stat.label}</div>
              </div>))}
           </div>
        </div>

        {/* Bảng Xếp Hạng (Leaderboard) */}
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', borderLeft: '4px solid #FFD700', paddingLeft: '1rem', color: '#FFD700' }}>
            🏆 Bảng Phong Thần (Top Cơ Thủ)
        </h2>
        
        {(async () => {
            const topPlayers = (await (await db.prepare('SELECT * FROM player_profiles WHERE club_id = ? ORDER BY elo_rating DESC LIMIT 50').all(club.id))) as LeaderboardPlayerRow[];
            if (topPlayers.length === 0) {
                return (<div className="glass-panel" style={{ textAlign: 'center', padding: '2rem', marginBottom: '3rem' }}>
                    <p style={{ color: '#888' }}>Chưa có cơ thủ nào được xếp hạng tại Câu lạc bộ này.</p>
                 </div>);
            }
            return (<div className="glass-panel" style={{ marginBottom: '3rem', padding: 0, overflow: 'hidden' }}>
                 <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                       <tr style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid #333' }}>
                          <th style={{ padding: '1rem', width: '60px', textAlign: 'center' }}>Hạng</th>
                          <th style={{ padding: '1rem' }}>Cơ Thủ</th>
                          <th style={{ padding: '1rem' }}>Xếp Hạng (Elo)</th>
                          <th style={{ padding: '1rem', textAlign: 'center' }}>Trận Thắng</th>
                       </tr>
                    </thead>
                    <tbody>
                       {topPlayers.map((p, index) => {
                    const badge = getRankBadge(p.elo_rating);
                    return (<tr key={p.id} style={{ borderBottom: '1px solid #333', background: index < 3 ? 'rgba(255, 215, 0, 0.05)' : 'transparent' }}>
                                <td style={{ padding: '1rem', textAlign: 'center', fontWeight: 'bold', fontSize: index < 3 ? '1.2rem' : '1rem', color: index === 0 ? '#FFD700' : index === 1 ? '#C0C0C0' : index === 2 ? '#CD7F32' : '#888' }}>
                                   #{index + 1}
                                </td>
                                <td style={{ padding: '1rem', fontWeight: 600, color: '#fff' }}>
                                   {p.name}
                                   {index === 0 && <span style={{ marginLeft: '0.5rem' }}>👑</span>}
                                </td>
                                <td style={{ padding: '1rem' }}>
                                   <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: badge.bg, border: `1px solid ${badge.color}40`, padding: '0.3rem 0.8rem', borderRadius: '50px' }}>
                                      <span style={{ color: badge.color, fontWeight: 'bold' }}>{badge.name}</span>
                                      <span style={{ color: '#fff', fontSize: '0.9rem' }}>({p.elo_rating})</span>
                                   </div>
                                </td>
                                <td style={{ padding: '1rem', textAlign: 'center', color: '#aaa' }}>
                                   <strong style={{ color: '#4caf50' }}>{p.wins}</strong> / {p.matches_played}
                                </td>
                             </tr>);
                })}
                    </tbody>
                 </table>
              </div>);
        })()}

        {/* Danh sách giải đấu */}
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', borderLeft: '4px solid #4caf50', paddingLeft: '1rem' }}>Danh sách giải đấu</h2>
        
        {tournaments.length === 0 ? (<div className="glass-panel" style={{ textAlign: 'center', padding: '3rem' }}>
               <p style={{ color: '#888', fontSize: '1.1rem' }}>Câu lạc bộ này chưa tổ chức giải đấu nào.</p>
            </div>) : (<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1.5rem' }}>
                {tournaments.map(t => (<div key={t.id} className="glass-panel" style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem',
                    transition: 'transform 0.2s, border-color 0.2s',
                    border: t.status === 'active' ? '1px solid rgba(220, 38, 38, 0.45)' : '1px solid rgba(255, 255, 255, 0.08)'
                }}>
                        <div
                          className={`kudo-card-thumb ${t.status === 'completed' ? 'is-completed' : ''}`}
                          style={{
                            backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.08), rgba(15,23,42,0.52)), url("${t.thumbnail_url || DEFAULT_TOURNAMENT_THUMBNAIL}")`,
                          }}
                        >
                          <span className={`kudo-status-badge is-${t.status}`}>
                            {getTournamentStatusLabel(t.status)}
                          </span>
                        </div>

                        <div>
                          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, wordBreak: 'break-word', color: '#f8fafc', margin: 0, minWidth: 0, lineHeight: 1.35 }}>
                            {t.name}
                          </h3>
                        </div>

                        <div className="kudo-card-meta">
                          <div className="kudo-card-meta-row">
                            <span className="kudo-card-meta-label">
                              <Trophy size={14} aria-hidden="true" />
                              Thể lệ
                            </span>
                            <span className="kudo-card-meta-value">{getTournamentFormatLabel(t.format)}</span>
                          </div>
                          <div className="kudo-card-meta-row">
                            <span className="kudo-card-meta-label">
                              <Users size={14} aria-hidden="true" />
                              Cơ thủ
                            </span>
                            <span className="kudo-card-meta-value">
                              {t.max_players ? `${t.player_count || 0}/${t.max_players}` : (t.player_count ?? 0)}
                            </span>
                          </div>
                          <CompetitionLabel tournament={t} fontSize="0.78rem" />
                          <TournamentScheduleInfo tournament={t} color="#9ca3af" fontSize="0.82rem" />
                        </div>

                        {t.status === 'completed' && championMap.get(t.id) && (<div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.25)', borderRadius: '6px', padding: '0.35rem 0.7rem', fontSize: '0.85rem' }}>
                                <span>🏆</span>
                                <span style={{ color: '#FFD700', fontWeight: 700 }}>Quán quân: {championMap.get(t.id)}</span>
                            </div>)}
                        
                        <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                            <Link href={`/tournament/${t.id}/view`} className={t.status === 'active' ? "btn btn-primary" : "btn btn-secondary"} style={{ width: '100%', textAlign: 'center', display: 'block', padding: '0.65rem 0' }}>
                                Xem sơ đồ nhánh
                            </Link>
                        </div>
                    </div>))}
            </div>)}
    </div>);
}
