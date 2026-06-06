'use client';

import { useState } from 'react';
import { login } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleLogin(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await login(email, password);
            if (res?.error) {
                setError(res.error);
                setLoading(false);
            } else {
                if (res?.role === 'super_admin') {
                    router.push('/admin');
                } else {
                    router.push('/dashboard');
                }
            }
        } catch (err) {
            setError('Đã xảy ra lỗi hệ thống');
            setLoading(false);
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#121212', color: '#fff', fontFamily: 'sans-serif' }}>
            <div style={{ background: '#1e1e1e', padding: '3rem', borderRadius: '12px', width: '100%', maxWidth: '400px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: '#4CAF50' }}>Kudo Billiards</h1>
                    <p style={{ color: '#888', margin: 0 }}>Tournament Manager System</p>
                </div>

                {error && <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '0.75rem', borderRadius: '6px', marginBottom: '1.5rem', textAlign: 'center', border: '1px solid rgba(239, 68, 68, 0.3)' }}>{error}</div>}

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: '#ccc', fontSize: '0.9rem' }}>Email / Tên Đăng Nhập</label>
                        <input 
                            type="text" 
                            required
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid #333', background: '#2a2a2a', color: '#fff', outline: 'none' }}
                            placeholder="admin@billiards.com"
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: '#ccc', fontSize: '0.9rem' }}>Mật Khẩu</label>
                        <input 
                            type="password" 
                            required
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid #333', background: '#2a2a2a', color: '#fff', outline: 'none' }}
                            placeholder="••••••••"
                        />
                    </div>

                    <button 
                        type="submit" 
                        disabled={loading}
                        style={{ 
                            marginTop: '1rem',
                            width: '100%', 
                            padding: '0.85rem', 
                            background: loading ? '#2e7d32' : '#4CAF50', 
                            color: '#fff', 
                            border: 'none', 
                            borderRadius: '6px', 
                            fontWeight: 600,
                            cursor: loading ? 'not-allowed' : 'pointer',
                            transition: 'background 0.2s'
                        }}
                    >
                        {loading ? 'Đang Đăng Nhập...' : 'ĐĂNG NHẬP'}
                    </button>
                    <p style={{ textAlign: 'center', color: '#666', marginTop: '1rem', fontSize: '0.8rem' }}>
                        Dành cho Organisers & Admins. Sinh viên/khán giả xem giải <a href="/" onClick={(e) => { e.preventDefault(); alert("Xin hãy xin link trực tiếp của giải đấu bạn quan tâm từ ban tổ chức."); }} style={{ color: '#4CAF50', textDecoration: 'none' }}>nhấn vào đây</a>.
                    </p>
                    <p style={{ textAlign: 'center', color: '#666', marginTop: '0.5rem', fontSize: '0.875rem' }}>
                        Chưa có tài khoản?{' '}
                        <Link href="/register" style={{ color: '#4CAF50', textDecoration: 'none' }}>Đăng ký ngay</Link>
                    </p>
                </form>
            </div>
        </div>
    );
}
