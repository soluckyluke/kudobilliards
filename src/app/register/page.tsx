'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerUser } from '@/app/actions';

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

        if (password !== confirm) {
            setError('Mật khẩu xác nhận không khớp.');
            return;
        }
        if (password.length < 8) {
            setError('Mật khẩu phải có ít nhất 8 ký tự.');
            return;
        }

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

    const card: React.CSSProperties = {
        background: '#1e1e1e',
        padding: '3rem',
        borderRadius: '12px',
        width: '100%',
        maxWidth: '420px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
    };

    const inputStyle: React.CSSProperties = {
        width: '100%',
        padding: '0.75rem',
        borderRadius: '6px',
        border: '1px solid #333',
        background: '#2a2a2a',
        color: '#fff',
        outline: 'none',
        boxSizing: 'border-box',
    };

    const labelStyle: React.CSSProperties = {
        display: 'block',
        marginBottom: '0.5rem',
        color: '#ccc',
        fontSize: '0.9rem',
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#121212', color: '#fff', fontFamily: 'sans-serif', padding: '1rem' }}>
            <div style={card}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: '#4CAF50' }}>Kudo Billiards</h1>
                    <p style={{ color: '#888', margin: 0 }}>Tạo tài khoản mới</p>
                </div>

                {error && (
                    <div style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', padding: '0.75rem', borderRadius: '6px', marginBottom: '1.5rem', textAlign: 'center', border: '1px solid rgba(239,68,68,0.3)' }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                        <label style={labelStyle}>Tên Câu Lạc Bộ</label>
                        <input
                            type="text"
                            required
                            value={clubName}
                            onChange={e => setClubName(e.target.value)}
                            style={inputStyle}
                            placeholder="CLB Billiards Sài Gòn"
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Email</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            style={inputStyle}
                            placeholder="club@email.com"
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Mật Khẩu</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            style={inputStyle}
                            placeholder="Tối thiểu 8 ký tự"
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Xác Nhận Mật Khẩu</label>
                        <input
                            type="password"
                            required
                            value={confirm}
                            onChange={e => setConfirm(e.target.value)}
                            style={inputStyle}
                            placeholder="Nhập lại mật khẩu"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            marginTop: '0.5rem',
                            width: '100%',
                            padding: '0.85rem',
                            background: loading ? '#2e7d32' : '#4CAF50',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            fontWeight: 600,
                            cursor: loading ? 'not-allowed' : 'pointer',
                            transition: 'background 0.2s',
                            fontSize: '0.95rem',
                        }}
                    >
                        {loading ? 'Đang tạo tài khoản...' : 'ĐĂNG KÝ'}
                    </button>

                    <p style={{ textAlign: 'center', color: '#888', margin: 0, fontSize: '0.875rem' }}>
                        Đã có tài khoản?{' '}
                        <Link href="/login" style={{ color: '#4CAF50', textDecoration: 'none' }}>
                            Đăng nhập ngay
                        </Link>
                    </p>
                </form>
            </div>
        </div>
    );
}
