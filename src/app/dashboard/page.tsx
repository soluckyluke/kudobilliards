import { getTournaments } from '../actions';
import Link from 'next/link';
import { CreateTournamentForm } from '../components/CreateTournamentForm';
import { DeleteTournamentButton } from './components/DeleteTournamentButton';
import { getCurrentUser, logout } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function Dashboard() {
  const tournaments = await getTournaments();
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  async function handleLogout() {
      'use server';
      await logout();
      redirect('/login');
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
          <div>
              <h1 className="title" style={{ marginBottom: '0.2rem' }}>Bảng điều khiển</h1>
              <p className="subtitle" style={{ margin: 0 }}>Quản lý giải đấu ({user.role === 'super_admin' ? 'Quyền Admin' : 'Ban Tổ Chức'})</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
              <div style={{ fontSize: '0.9rem', color: '#ccc' }}>Xin chào, <strong style={{ color: '#4caf50' }}>{user.email}</strong></div>
              <form action={handleLogout}>
                  <button type="submit" className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>Đăng xuất</button>
              </form>
          </div>
      </div>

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
