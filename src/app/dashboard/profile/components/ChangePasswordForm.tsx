'use client';

import { useState } from 'react';
import { changePassword } from '@/app/actions';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

export function ChangePasswordForm({ userEmail }: { userEmail?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword) {
      setError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append('current_password', currentPassword);
    formData.append('new_password', newPassword);
    formData.append('confirm_password', confirmPassword);

    try {
      const res = await changePassword(formData);
      if (res.error) {
        setError(res.error);
      } else {
        setSuccess('Đổi mật khẩu thành công! Hãy lưu lại mật khẩu mới của bạn.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  const isMinLength = newPassword.length >= 8;
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '640px' }}>
      {userEmail && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.65rem 0.9rem',
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          borderRadius: '8px',
          color: '#bae6fd',
          fontSize: '0.86rem',
        }}>
          <ShieldCheck size={18} color="#38bdf8" style={{ flexShrink: 0 }} />
          <span>
            Tài khoản đăng nhập: <strong style={{ color: '#fff' }}>{userEmail}</strong>
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            color: '#f87171',
            borderRadius: '8px',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            fontSize: '0.9rem',
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(34, 197, 94, 0.12)',
            color: '#4ade80',
            borderRadius: '8px',
            border: '1px solid rgba(34, 197, 94, 0.35)',
            fontSize: '0.9rem',
          }}
        >
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{success}</span>
        </div>
      )}

      {/* Mật khẩu hiện tại */}
      <div>
        <label htmlFor="current_password" style={{ display: 'block', marginBottom: '0.45rem', fontWeight: 500, color: '#cbd5e1', fontSize: '0.9rem' }}>
          Mật khẩu hiện tại <span style={{ color: '#ef4444' }}>*</span>
        </label>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            id="current_password"
            name="current_password"
            type={showCurrent ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Nhập mật khẩu đang dùng"
            className="input-field"
            style={{ width: '100%', paddingRight: '2.75rem', fontSize: '0.95rem' }}
          />
          <button
            type="button"
            onClick={() => setShowCurrent(!showCurrent)}
            title={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            style={{
              position: 'absolute',
              right: '0.75rem',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.2rem',
            }}
          >
            {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {/* Mật khẩu mới */}
      <div>
        <label htmlFor="new_password" style={{ display: 'block', marginBottom: '0.45rem', fontWeight: 500, color: '#cbd5e1', fontSize: '0.9rem' }}>
          Mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
        </label>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            id="new_password"
            name="new_password"
            type={showNew ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            className="input-field"
            style={{ width: '100%', paddingRight: '2.75rem', fontSize: '0.95rem' }}
          />
          <button
            type="button"
            onClick={() => setShowNew(!showNew)}
            title={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            style={{
              position: 'absolute',
              right: '0.75rem',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.2rem',
            }}
          >
            {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {/* Xác nhận mật khẩu mới */}
      <div>
        <label htmlFor="confirm_password" style={{ display: 'block', marginBottom: '0.45rem', fontWeight: 500, color: '#cbd5e1', fontSize: '0.9rem' }}>
          Xác nhận mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
        </label>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            id="confirm_password"
            name="confirm_password"
            type={showConfirm ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            className="input-field"
            style={{ width: '100%', paddingRight: '2.75rem', fontSize: '0.95rem' }}
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            title={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            style={{
              position: 'absolute',
              right: '0.75rem',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.2rem',
            }}
          >
            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {/* Password criteria checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.55rem', fontSize: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: isMinLength ? '#4ade80' : '#94a3b8' }}>
            <span style={{ fontSize: '0.9rem' }}>{isMinLength ? '✓' : '○'}</span>
            <span>Độ dài tối thiểu 8 ký tự ({newPassword.length}/8)</span>
          </div>
          {confirmPassword.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: isMatch ? '#4ade80' : '#f87171' }}>
              <span style={{ fontSize: '0.9rem' }}>{isMatch ? '✓' : '✕'}</span>
              <span>{isMatch ? 'Mật khẩu xác nhận đã khớp' : 'Mật khẩu xác nhận chưa khớp'}</span>
            </div>
          )}
        </div>
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={loading || (newPassword.length > 0 && (!isMinLength || !isMatch))}
        style={{
          alignSelf: 'flex-start',
          padding: '0.65rem 1.8rem',
          fontSize: '0.95rem',
          marginTop: '0.5rem',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <Lock size={16} />
        {loading ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
      </button>
    </form>
  );
}
