'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerUser } from '@/app/actions';
import { KudoBrandLogo } from '@/app/components/KudoBrandLogo';

const S = {
    page: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#121212', color: '#fff', fontFamily: 'sans-serif', padding: '1rem' } as React.CSSProperties,
    card: { background: '#1e1e1e', padding: '2rem', borderRadius: '12px', width: '100%', maxWidth: '380px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' } as React.CSSProperties,
    backHome: { display: 'inline-flex', marginBottom: '1rem', color: '#aaa', textDecoration: 'none', fontSize: '0.82rem', fontWeight: 500 } as React.CSSProperties,
    header: { textAlign: 'center', marginBottom: '1.5rem' } as React.CSSProperties,
    sub: { color: '#777', margin: 0, fontSize: '0.82rem' } as React.CSSProperties,
    error: { background: 'rgba(239,68,68,0.1)', color: '#ef4444', padding: '0.6rem 0.75rem', borderRadius: '6px', marginBottom: '1rem', textAlign: 'center', border: '1px solid rgba(239,68,68,0.25)', fontSize: '0.85rem' } as React.CSSProperties,
    form: { display: 'flex', flexDirection: 'column', gap: '0.85rem' } as React.CSSProperties,
    label: { display: 'block', marginBottom: '0.3rem', color: '#bbb', fontSize: '0.8rem' } as React.CSSProperties,
    input: { width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #2e2e2e', background: '#252525', color: '#fff', outline: 'none', fontSize: '0.875rem', boxSizing: 'border-box' } as React.CSSProperties,
    btn: (loading: boolean): React.CSSProperties => ({ width: '100%', padding: '0.7rem', background: loading ? '#2e7d32' : '#4CAF50', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontSize: '0.875rem', letterSpacing: '0.04em', marginTop: '0.25rem' }),
    note: { textAlign: 'center', color: '#555', margin: 0, fontSize: '0.78rem' } as React.CSSProperties,
    link: { color: '#4CAF50', textDecoration: 'none' } as React.CSSProperties,
};

export default function RegisterPage() {
    const router = useRouter();
    const [clubName, setClubName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        if (password !== confirm) { setError('Mật khẩu xác nhận không khớp.'); return; }
        if (password.length < 8) { setError('Mật khẩu phải có ít nhất 8 ký tự.'); return; }
        setLoading(true);
        try {
            const res = await registerUser(clubName, email, password);
            if (res?.error) {
                setError(res.error);
                setLoading(false);
            } else {
                router.push('/dashboard');
            }
        } catch {
            setError('Đã xảy ra lỗi hệ thống.');
            setLoading(false);
        }
    }

    return (
        <div className="kudo-m-page" style={S.page}>
            <div className="kudo-card" style={S.card}>
                <Link href="/" style={S.backHome}>← Về trang chủ</Link>

                <div style={S.header}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.35rem' }}>
                        <KudoBrandLogo iconSize={22} fontSize="1.45rem" />
                    </div>
                    <p style={S.sub}>Tạo tài khoản mới</p>
                </div>

                {error && <div style={S.error}>{error}</div>}

                <form onSubmit={handleSubmit} style={S.form}>
                    <div>
                        <label style={S.label}>Tên Câu Lạc Bộ</label>
                        <input type="text" required value={clubName} onChange={e => setClubName(e.target.value)} style={S.input} placeholder="CLB Billiards Sài Gòn" />
                    </div>
                    <div>
                        <label style={S.label}>Email</label>
                        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} style={S.input} placeholder="club@email.com" />
                    </div>
                    <div>
                        <label style={S.label}>Mật Khẩu</label>
                        <input type="password" required value={password} onChange={e => setPassword(e.target.value)} style={S.input} placeholder="Tối thiểu 8 ký tự" />
                    </div>
                    <div>
                        <label style={S.label}>Xác Nhận Mật Khẩu</label>
                        <input type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} style={S.input} placeholder="Nhập lại mật khẩu" />
                    </div>

                    <button type="submit" disabled={loading} style={S.btn(loading)}>
                        {loading ? 'Đang tạo tài khoản...' : 'ĐĂNG KÝ'}
                    </button>

                    <p style={S.note}>
                        Đã có tài khoản?{' '}
                        <Link href="/login" style={S.link}>Đăng nhập ngay</Link>
                    </p>
                </form>
            </div>
        </div>
    );
}
