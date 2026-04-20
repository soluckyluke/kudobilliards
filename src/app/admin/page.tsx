import { getUsers, deleteUser } from './actions';
import { getCurrentUser, logout } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { CreateUserForm } from './components/CreateUserForm';

export default async function AdminDashboard() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') redirect('/login');
    
    const users = await getUsers();

    async function handleLogout() {
        'use server';
        await logout();
        redirect('/login');
    }

    return (
        <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif', color: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
                <div>
                    <h1 className="title" style={{ marginBottom: '0.2rem' }}>Quản Trị Hệ Thống</h1>
                    <p className="subtitle" style={{ margin: 0 }}>Super Admin Console</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                    <div style={{ fontSize: '0.9rem', color: '#ccc' }}>Xin chào, <strong style={{ color: '#4caf50' }}>{user.email}</strong></div>
                    <Link href="/dashboard" className="btn btn-primary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem', textDecoration: 'none' }}>
                       Vào Trang Tournament
                    </Link>
                    <form action={handleLogout}>
                        <button type="submit" className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>Đăng xuất</button>
                    </form>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: '2rem' }}>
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
                                    <th style={{ padding: '1rem' }}>Tên đăng nhập / Email</th>
                                    <th style={{ padding: '1rem' }}>Vai trò</th>
                                    <th style={{ padding: '1rem', textAlign: 'right' }}>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(u => (
                                    <tr key={u.id} style={{ borderBottom: '1px solid #333' }}>
                                        <td style={{ padding: '1rem', fontWeight: 500 }}>{u.email}</td>
                                        <td style={{ padding: '1rem' }}>
                                            <span style={{
                                                padding: '0.25rem 0.75rem',
                                                borderRadius: '4px',
                                                fontSize: '0.85rem',
                                                background: u.role === 'super_admin' ? 'rgba(76, 175, 80, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                                                color: u.role === 'super_admin' ? '#4CAF50' : '#3b82f6'
                                            }}>
                                                {u.role.toUpperCase()}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                                            {u.role !== 'super_admin' && (
                                                <form action={async () => {
                                                    'use server';
                                                    await deleteUser(u.id);
                                                }}>
                                                    <button className="btn" style={{ padding: '0.3rem 0.8rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '4px', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                        Xóa
                                                    </button>
                                                </form>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    )
}
