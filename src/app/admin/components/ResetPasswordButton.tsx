'use client';

import { useState } from 'react';
import { resetUserPassword } from '../actions';
import { KeyRound, X, Check, AlertCircle, Copy, Sparkles, Eye, EyeOff, ShieldAlert } from 'lucide-react';

export function ResetPasswordButton({
  userId,
  userEmail,
  clubName,
}: {
  userId: string;
  userEmail: string;
  clubName?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  function generateRandomPassword() {
    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let res = 'Kudo@';
    for (let i = 0; i < 5; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(res);
    setError(null);
    setCopied(false);
  }

  async function handleCopy() {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Mật khẩu mới phải có ít nhất 8 ký tự');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await resetUserPassword(userId, password);
      if (res.error) {
        setError(res.error);
      } else {
        setSuccess(true);
      }
    } catch {
      setError('Đã xảy ra lỗi hệ thống khi reset mật khẩu');
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    setIsOpen(false);
    setError(null);
    setSuccess(false);
    setPassword('');
    setCopied(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setError(null);
          setSuccess(false);
          setPassword('');
          setCopied(false);
        }}
        className="btn"
        title="Admin Reset mật khẩu cho user này"
        style={{
          padding: '0.3rem 0.8rem',
          background: 'rgba(56, 189, 248, 0.12)',
          color: '#38bdf8',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          borderRadius: '4px',
          fontSize: '0.85rem',
          cursor: 'pointer',
          marginRight: '0.5rem',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          fontWeight: 500,
        }}
      >
        <KeyRound size={14} />
        Reset MK
      </button>

      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(5px)',
            WebkitBackdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '480px',
              background: '#131e2f',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              padding: '1.6rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              textAlign: 'left',
              color: '#f8fafc',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', borderBottom: '1px solid rgba(148, 163, 184, 0.15)', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(56, 189, 248, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#38bdf8',
                }}>
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#f8fafc', fontWeight: 650 }}>
                    Quyền Admin: Reset Mật Khẩu User CLB
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Quyền cấp cao nhất (Super Admin)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Target User Info */}
            <div style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(148, 163, 184, 0.15)',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              marginBottom: '1.25rem',
              fontSize: '0.86rem',
            }}>
              {clubName && (
                <div style={{ marginBottom: '0.3rem', display: 'flex', gap: '0.5rem' }}>
                  <span style={{ color: '#94a3b8', minWidth: '85px' }}>Câu lạc bộ:</span>
                  <strong style={{ color: '#38bdf8' }}>{clubName}</strong>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <span style={{ color: '#94a3b8', minWidth: '85px' }}>Tài khoản:</span>
                <strong style={{ color: '#f1f5f9' }}>{userEmail}</strong>
              </div>
            </div>

            {error && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.75rem 1rem',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '8px',
                  color: '#f87171',
                  fontSize: '0.86rem',
                  marginBottom: '1.25rem',
                }}
              >
                <AlertCircle size={17} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {success ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                    padding: '0.85rem 1rem',
                    background: 'rgba(34, 197, 94, 0.15)',
                    border: '1px solid rgba(34, 197, 94, 0.35)',
                    borderRadius: '8px',
                    color: '#4ade80',
                    fontSize: '0.88rem',
                  }}
                >
                  <Check size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Reset mật khẩu thành công!</strong>
                    <div style={{ color: '#cbd5e1', fontSize: '0.82rem', marginTop: '0.25rem' }}>
                      Mật khẩu của tài khoản <strong>{userEmail}</strong> đã được cập nhật ngay lập tức.
                    </div>
                  </div>
                </div>

                <div style={{
                  background: 'rgba(0,0,0,0.4)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderRadius: '8px',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block' }}>Mật khẩu mới đã đặt:</span>
                    <strong style={{ fontSize: '1.1rem', color: '#38bdf8', letterSpacing: '0.05em' }}>{password}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="btn"
                    style={{
                      padding: '0.4rem 0.85rem',
                      fontSize: '0.82rem',
                      background: copied ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.15)',
                      color: copied ? '#4ade80' : '#38bdf8',
                      border: `1px solid ${copied ? 'rgba(34, 197, 94, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Đã sao chép' : 'Sao chép MK'}
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="btn btn-primary"
                    style={{ padding: '0.5rem 1.4rem', fontSize: '0.88rem' }}
                  >
                    Hoàn tất & Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                    <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 500 }}>
                      Mật khẩu mới cho user <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#38bdf8',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        textDecoration: 'underline',
                        padding: 0,
                      }}
                    >
                      <Sparkles size={13} />
                      Tạo ngẫu nhiên
                    </button>
                  </div>

                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập hoặc tạo mật khẩu mới (tối thiểu 8 ký tự)"
                      className="input-field"
                      style={{ width: '100%', fontSize: '0.92rem', padding: '0.7rem 4.5rem 0.7rem 0.85rem' }}
                    />
                    <div style={{ position: 'absolute', right: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      {password && (
                        <button
                          type="button"
                          onClick={handleCopy}
                          title="Sao chép mật khẩu"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: copied ? '#4ade80' : '#94a3b8',
                            cursor: 'pointer',
                            padding: '0.3rem',
                            display: 'flex',
                          }}
                        >
                          {copied ? <Check size={16} /> : <Copy size={16} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '0.3rem',
                          display: 'flex',
                        }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.4rem', fontSize: '0.78rem', color: password.length >= 8 ? '#4ade80' : '#94a3b8' }}>
                    <span>{password.length >= 8 ? '✓' : '○'}</span>
                    <span>Tối thiểu 8 ký tự ({password.length}/8)</span>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.65rem 0.85rem',
                  background: 'rgba(234, 179, 8, 0.08)',
                  border: '1px solid rgba(234, 179, 8, 0.25)',
                  borderRadius: '6px',
                  color: '#facc15',
                  fontSize: '0.8rem',
                  marginBottom: '1.25rem',
                }}>
                  <ShieldAlert size={16} style={{ flexShrink: 0 }} />
                  <span>Mật khẩu sẽ có hiệu lực ngay mà không cần mật khẩu cũ của user.</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="btn btn-secondary"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={loading || password.length < 8}
                    className="btn btn-primary"
                    style={{
                      padding: '0.5rem 1.35rem',
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <KeyRound size={15} />
                    {loading ? 'Đang cập nhật...' : 'Xác Nhận Reset'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
