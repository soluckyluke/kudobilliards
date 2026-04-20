'use client';

import { useState } from 'react';
import { createUser } from '../actions';

export function CreateUserForm() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(formData: FormData) {
        setLoading(true);
        setError('');
        
        try {
            const res = await createUser(formData);
            if (res.error) {
                setError(res.error);
            } else {
                // Clear inputs
                const form = document.getElementById('createUserForm') as HTMLFormElement;
                if (form) form.reset();
            }
        } catch (e) {
            setError('Đã xảy ra lỗi kết nối');
        } finally {
            setLoading(false);
        }
    }

    return (
        <form id="createUserForm" action={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && <div style={{ color: '#ef4444', fontSize: '0.85rem', background: 'rgba(239, 68, 68, 0.1)', padding: '0.5rem', borderRadius: '4px' }}>{error}</div>}
            
            <div>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: '#ccc', fontSize: '0.85rem' }}>Tên đăng nhập (Email/ID)</label>
                <input 
                    type="text" 
                    name="email" 
                    required
                    placeholder="organizer@billiards.com"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid #444', background: '#1e1e1e', color: '#fff', outline: 'none' }}
                />
            </div>
            
            <div>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: '#ccc', fontSize: '0.85rem' }}>Mật khẩu tạm thời</label>
                <input 
                    type="text" 
                    name="password" 
                    required
                    placeholder="Nhập Password cấp cho người dùng"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid #444', background: '#1e1e1e', color: '#fff', outline: 'none' }}
                />
            </div>

            <div>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: '#ccc', fontSize: '0.85rem' }}>Vai trò Quyền</label>
                <select 
                    name="role" 
                    required
                    defaultValue="organizer"
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid #444', background: '#1e1e1e', color: '#fff', outline: 'none' }}
                >
                    <option value="organizer">Organizer (Ban tổ chức)</option>
                    <option value="super_admin">Super Admin (Quản trị hệ thống)</option>
                </select>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary" style={{ marginTop: '0.5rem', opacity: loading ? 0.7 : 1 }}>
                {loading ? 'Đang tạo...' : 'Tạo Tài Khoản'}
            </button>
        </form>
    );
}
