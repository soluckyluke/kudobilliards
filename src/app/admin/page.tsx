import { getUsers, getVipRequests, approveVipRequest, rejectVipRequest, deleteUser } from './actions';
import { getCurrentUser, logout } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { CreateUserForm } from './components/CreateUserForm';
import { ResetPasswordButton } from './components/ResetPasswordButton';

function fmtDate(dt: string) {
    return new Date(dt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtAmount(n: number) {
    return n.toLocaleString('vi-VN') + ' ₫';
}

const STATUS_STYLE: Record<string, React.CSSProperties> = {
    pending:  { background: 'rgba(251,191,36,0.12)',  color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)'  },
    approved: { background: 'rgba(76,175,80,0.12)',   color: '#4caf50', border: '1px solid rgba(76,175,80,0.3)'   },
    rejected: { background: 'rgba(239,68,68,0.12)',   color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)'   },
};

const STATUS_LABEL: Record<string, string> = {
    pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối',
};

export default async function AdminDashboard() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') redirect('/login');

    const [users, vipRequests] = await Promise.all([getUsers(), getVipRequests()]);
    const pendingCount = vipRequests.filter(r => r.status === 'pending').length;

    async function handleLogout() {
        'use server';
        await logout();
        redirect('/login');
    }

    return (
        <div className="kudo-m-flat" style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif', color: '#fff' }}>
            {/* Header */}
            <div className="kudo-admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div>
                        <h1 className="title" style={{ marginBottom: '0.2rem' }}>Quản Trị Hệ Thống</h1>
                        <p className="subtitle" style={{ margin: 0 }}>Super Admin Console</p>
                    </div>
                    {pendingCount > 0 && (
                        <span style={{ background: '#fbbf24', color: '#000', fontWeight: 700, fontSize: '0.78rem', padding: '0.2rem 0.6rem', borderRadius: '999px', lineHeight: 1 }}>
                            {pendingCount} VIP chờ duyệt
                        </span>
                    )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem 1.5rem', minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', color: '#ccc', overflowWrap: 'anywhere', minWidth: 0 }}>Xin chào, <strong style={{ color: '#4caf50' }}>{user.email}</strong></div>
                    <Link href="/dashboard" className="btn btn-primary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem', textDecoration: 'none' }}>
                        Vào Trang Tournament
                    </Link>
                    <form action={handleLogout}>
                        <button type="submit" className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>Đăng xuất</button>
                    </form>
                </div>
            </div>

            {/* Users section */}
            <div className="kudo-two-col" style={{ alignItems: 'stretch', marginBottom: '2rem' }}>
                <div className="glass-panel" style={{ alignSelf: 'flex-start' }}>
                    <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600 }}>Cấp/Tạo Tài Khoản</h2>
                    <CreateUserForm />
                </div>

                <div className="glass-panel">
                    <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600 }}>Danh Sách Quản Trị Viên</h2>
                    <div style={{ background: '#1e1e1e', borderRadius: '8px', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <thead>
                                <tr style={{ background: '#333', color: '#aaa', fontSize: '0.85rem' }}>
                                    <th style={{ padding: '0.85rem 1rem' }}>CLB / Email</th>
                                    <th style={{ padding: '0.85rem 1rem' }}>Vai trò</th>
                                    <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(u => (
                                    <tr key={u.id} style={{ borderBottom: '1px solid #333' }}>
                                        <td style={{ padding: '0.85rem 1rem' }}>
                                            <div style={{ fontWeight: 600, color: '#f1f5f9' }}>{u.club_name || '—'}</div>
                                            <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '0.15rem' }}>{u.email}</div>
                                        </td>
                                        <td style={{ padding: '0.85rem 1rem' }}>
                                            <span style={{ padding: '0.25rem 0.65rem', borderRadius: '4px', fontSize: '0.8rem', background: u.role === 'super_admin' ? 'rgba(76,175,80,0.12)' : 'rgba(59,130,246,0.12)', color: u.role === 'super_admin' ? '#4CAF50' : '#38bdf8', fontWeight: 600 }}>
                                                {u.role.toUpperCase()}
                                            </span>
                                            {u.subscription_tier === 'vip' && (
                                                <span style={{ marginLeft: '0.4rem', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', background: 'rgba(255,215,0,0.15)', color: '#FFD700', fontWeight: 700 }}>
                                                    VIP
                                                </span>
                                            )}
                                        </td>
                                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem' }}>
                                                {u.role !== 'super_admin' && (
                                                    <>
                                                        <ResetPasswordButton userId={u.id} userEmail={u.email} clubName={u.club_name} />
                                                        <form action={async () => {
                                                            'use server';
                                                            await deleteUser(u.id);
                                                        }}>
                                                            <button className="btn" style={{ padding: '0.3rem 0.8rem', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '4px', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                                Xóa
                                                            </button>
                                                        </form>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* VIP Requests panel */}
            <div className="glass-panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 600, margin: 0 }}>Yêu Cầu Nâng Cấp VIP</h2>
                    {pendingCount > 0 && (
                        <span style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.35)', fontWeight: 700, fontSize: '0.78rem', padding: '0.2rem 0.65rem', borderRadius: '999px' }}>
                            {pendingCount} chờ duyệt
                        </span>
                    )}
                </div>

                {vipRequests.length === 0 ? (
                    <p style={{ color: '#666', fontSize: '0.9rem', margin: 0 }}>Chưa có yêu cầu nào.</p>
                ) : (
                    <div style={{ background: '#1e1e1e', borderRadius: '8px', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <thead>
                                <tr style={{ background: '#2a2a2a', color: '#888', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    <th style={{ padding: '0.75rem 1rem' }}>CLB / Email</th>
                                    <th style={{ padding: '0.75rem 1rem' }}>Số tiền</th>
                                    <th style={{ padding: '0.75rem 1rem' }}>Trạng thái</th>
                                    <th style={{ padding: '0.75rem 1rem' }}>Ngày tạo</th>
                                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {vipRequests.map(req => (
                                    <tr key={req.id} style={{ borderBottom: '1px solid #2a2a2a' }}>
                                        <td style={{ padding: '0.875rem 1rem' }}>
                                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{req.club_name || '—'}</div>
                                            <div style={{ color: '#888', fontSize: '0.78rem', marginTop: '0.15rem' }}>{req.email || '—'}</div>
                                        </td>
                                        <td style={{ padding: '0.875rem 1rem', fontWeight: 600, color: '#4caf50' }}>
                                            {fmtAmount(req.amount)}
                                        </td>
                                        <td style={{ padding: '0.875rem 1rem' }}>
                                            <span style={{ ...STATUS_STYLE[req.status], padding: '0.2rem 0.65rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                {STATUS_LABEL[req.status] ?? req.status}
                                            </span>
                                        </td>
                                        <td style={{ padding: '0.875rem 1rem', color: '#777', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                            {fmtDate(req.created_at)}
                                        </td>
                                        <td style={{ padding: '0.875rem 1rem', textAlign: 'right' }}>
                                            {req.status === 'pending' && (
                                                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                                    <form action={async () => {
                                                        'use server';
                                                        await approveVipRequest(req.id);
                                                    }}>
                                                        <button type="submit" style={{ padding: '0.3rem 0.85rem', background: 'rgba(76,175,80,0.15)', color: '#4caf50', border: '1px solid rgba(76,175,80,0.35)', borderRadius: '4px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                                            ✓ Duyệt
                                                        </button>
                                                    </form>
                                                    <form action={async () => {
                                                        'use server';
                                                        await rejectVipRequest(req.id);
                                                    }}>
                                                        <button type="submit" style={{ padding: '0.3rem 0.85rem', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '4px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                                            ✗ Từ chối
                                                        </button>
                                                    </form>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
