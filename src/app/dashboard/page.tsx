import { getTournaments } from '../actions';
import Link from 'next/link';
import { CreateTournamentForm } from '../components/CreateTournamentForm';
import { DeleteTournamentButton } from './components/DeleteTournamentButton';
import { getCurrentUser, logout } from '@/lib/auth';
import { redirect } from 'next/navigation';
import db from '@/lib/db';

export default async function Dashboard() {
  const tournaments = await getTournaments();
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  // Lấy thông tin subscription của user
  const dbUser = db
    .prepare('SELECT subscription_tier FROM users WHERE id = ?')
    .get(user.id) as any;
  const isFree = dbUser?.subscription_tier !== 'vip';

  // Check pending VIP request
  const pendingRequest = isFree
    ? db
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
        <div>
          <h1 className="title" style={{ marginBottom: '0.2rem' }}>Bảng điều khiển</h1>
          <p className="subtitle" style={{ margin: 0 }}>
            Quản lý giải đấu ({user.role === 'super_admin' ? 'Quyền Admin' : 'Ban Tổ Chức'})
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ fontSize: '0.9rem', color: '#ccc' }}>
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
                : '· Giới hạn 1 giải đấu. Nâng cấp VIP để tạo không giới hạn!'}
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

      {/* Tournament Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        <div className="glass-panel">
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600 }}>Tạo giải đấu</h2>
          <CreateTournamentForm />
        </div>

        {tournaments.map(t => (
          <div key={t.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, wordBreak: 'break-word' }}>{t.name}</h3>
              <span className={`badge badge-${t.status}`}>{t.status.toUpperCase()}</span>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)', display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
              <Link href={`/tournament/${t.id}`} className="btn btn-secondary" style={{ width: '100%' }}>
                {t.status === 'draft' ? 'Quản lý cài đặt' : 'Xem sơ đồ nhánh'}
              </Link>
              {user.role === 'super_admin' && (
                <DeleteTournamentButton tournamentId={t.id} />
              )}
            </div>
          </div>
        ))}

        {tournaments.length === 0 && (
          <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px', gridColumn: '1 / -1' }}>
            <p style={{ color: 'var(--text-muted)' }}>Không tìm thấy giải đấu. Hãy tạo một giải để bắt đầu.</p>
          </div>
        )}
      </div>
    </div>
  );
}
