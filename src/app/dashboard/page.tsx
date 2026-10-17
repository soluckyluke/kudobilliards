import { getMyVenueOptions, getTournaments } from '../actions';
import { TournamentScheduleInfo } from '../components/TournamentScheduleInfo';
import { getTournamentStatusLabel, getTournamentFormatLabel } from '@/lib/tournament-status';
import { CompetitionLabel } from '../components/CompetitionLabel';
import Link from 'next/link';
import { Trophy, Users } from 'lucide-react';
import { CreateTournamentForm } from '../components/CreateTournamentForm';
import { DeleteTournamentButton } from './components/DeleteTournamentButton';
import { getCurrentUser, logout } from '@/lib/auth';
import { redirect } from 'next/navigation';
import db from '@/lib/db';

const DEFAULT_TOURNAMENT_THUMBNAIL = '/tournament-default.png';
type SubscriptionRow = { subscription_tier: 'free' | 'vip' | string | null };

export default async function Dashboard() {
  const tournaments = await getTournaments();
  const venueOptions = await getMyVenueOptions();
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  // Lấy thông tin subscription của user
  const dbUser = await db
    .prepare('SELECT subscription_tier FROM users WHERE id = ?')
    .get(user.id) as SubscriptionRow | undefined;
  const isFree = dbUser?.subscription_tier !== 'vip';

  // Check pending VIP request
  const pendingRequest = isFree
    ? await db
        .prepare("SELECT id FROM vip_requests WHERE user_id = ? AND status = 'pending' LIMIT 1")
        .get(user.id)
    : null;

  async function handleLogout() {
    'use server';
    await logout();
    redirect('/login');
  }

  return (
    <div>
      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
        <div>
          <h1 className="title" style={{ marginBottom: '0.2rem' }}>Bảng điều khiển</h1>
          <p className="subtitle" style={{ margin: 0 }}>
            Quản lý giải đấu ({user.role === 'super_admin' ? 'Quyền Admin' : 'Ban Tổ Chức'})
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem 1.5rem', minWidth: 0 }}>
          <div style={{ fontSize: '0.9rem', color: '#ccc', overflowWrap: 'anywhere', minWidth: 0 }}>
            Xin chào, <strong style={{ color: '#4caf50' }}>{user.email}</strong>
          </div>
          <Link href="/dashboard/profile" className="btn btn-primary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>
            Cài Đặt Quán
          </Link>
          <form action={handleLogout}>
            <button type="submit" className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>
              Đăng xuất
            </button>
          </form>
        </div>
      </div>

      {/* VIP Upgrade Banner — chỉ hiện với Free users */}
      {isFree && user.role !== 'super_admin' && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1.5rem',
          padding: '1rem 1.5rem',
          background: 'linear-gradient(135deg, rgba(255,215,0,0.08), rgba(255,165,0,0.05))',
          border: '1px solid rgba(255,215,0,0.25)',
          borderRadius: '12px',
          flexWrap: 'wrap',
        }}>
          <div>
            <strong style={{ color: '#FFD700', fontSize: '0.95rem' }}>
              ⭐ Bạn đang dùng Gói Free
            </strong>
            <span style={{ color: '#888', fontSize: '0.85rem', marginLeft: '0.75rem' }}>
              {pendingRequest
                ? '· Yêu cầu VIP đang chờ Admin duyệt...'
                : '· Giới hạn 3 giải đấu. Nâng cấp VIP để tạo không giới hạn!'}
            </span>
          </div>
          {!pendingRequest && (
            <Link
              href="/dashboard/upgrade"
              className="btn"
              style={{
                background: 'linear-gradient(135deg, #FFD700, #FFA500)',
                color: '#000',
                fontWeight: 'bold',
                padding: '0.45rem 1.3rem',
                fontSize: '0.85rem',
                borderRadius: '8px',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Nâng Cấp VIP →
            </Link>
          )}
        </div>
      )}

      <section style={{ marginBottom: '2rem' }}>
        <div style={{ margin: '0 auto 1rem', maxWidth: '760px', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>Tạo giải đấu</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0.35rem 0 0', fontSize: '0.92rem' }}>
            Khởi tạo thông tin cơ bản, thể lệ thi đấu và ảnh đại diện cho giải.
          </p>
        </div>
        <div className="glass-panel" style={{ maxWidth: '760px', margin: '0 auto' }}>
          <CreateTournamentForm venueOptions={venueOptions} />
        </div>
      </section>

      <section>
        <div style={{ marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>Danh sách giải đấu</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0.35rem 0 0', fontSize: '0.92rem' }}>
            Theo dõi, chỉnh sửa cài đặt và mở sơ đồ các giải đã tạo.
          </p>
        </div>

        {tournaments.length === 0 ? (
          <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}>
            <p style={{ color: 'var(--text-muted)' }}>Không tìm thấy giải đấu. Hãy tạo một giải để bắt đầu.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
        {tournaments.map(t => (
          <div key={t.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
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
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, wordBreak: 'break-word', minWidth: 0, color: '#f8fafc', lineHeight: 1.35 }}>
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
              <TournamentScheduleInfo tournament={t} fontSize="0.82rem" />
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '0.85rem', borderTop: '1px solid var(--glass-border)', display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
              <Link href={`/tournament/${t.id}`} className="btn btn-secondary" style={{ width: '100%' }}>
                {t.status === 'draft' ? 'Quản lý cài đặt' : 'Xem sơ đồ nhánh'}
              </Link>
              {user.role === 'super_admin' && (
                <DeleteTournamentButton tournamentId={t.id} />
              )}
            </div>
          </div>
        ))}
          </div>
        )}
      </section>
    </div>
  );
}
