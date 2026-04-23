'use client';

import { useState } from 'react';
import styles from '../upgrade.module.css';

interface UpgradeFormProps {
  amount: number;
}

export function UpgradeForm({ amount }: UpgradeFormProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'duplicate'>('idle');
  const [message, setMessage] = useState('');

  async function handleSubmit() {
    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch('/api/request-vip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus('success');
        setMessage(data.message);
      } else {
        if (res.status === 429) {
          setStatus('duplicate');
        } else {
          setStatus('error');
        }
        setMessage(data.error || 'Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } catch {
      setStatus('error');
      setMessage('Lỗi kết nối. Vui lòng kiểm tra mạng và thử lại.');
    }
  }

  if (status === 'success') {
    return (
      <div className={styles.successBox}>
        <div className={styles.successIcon}>🎉</div>
        <h3>Yêu Cầu Đã Được Gửi!</h3>
        <p>{message}</p>
        <p className={styles.successNote}>
          Admin sẽ kiểm tra thanh toán và kích hoạt VIP cho bạn trong vòng <strong>24 giờ</strong>.
          Bạn sẽ thấy badge VIP xuất hiện trên trang Hồ Sơ sau khi được duyệt.
        </p>
      </div>
    );
  }

  if (status === 'duplicate') {
    return (
      <div className={styles.warningBox}>
        <div className={styles.warningIcon}>⏳</div>
        <h3>Đang Chờ Duyệt</h3>
        <p>{message}</p>
      </div>
    );
  }

  return (
    <div>
      {status === 'error' && (
        <div className={styles.errorBox}>
          <span>❌ {message}</span>
        </div>
      )}

      <p className={styles.confirmText}>
        Sau khi chuyển khoản thành công, bấm nút bên dưới để thông báo cho Admin xét duyệt.
      </p>

      <button
        id="btn-confirm-payment"
        className={styles.submitBtn}
        onClick={handleSubmit}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <span className={styles.loadingSpinner}>
            <span className={styles.spinner} />
            Đang gửi yêu cầu...
          </span>
        ) : (
          '✅ Tôi Đã Thanh Toán — Gửi Yêu Cầu Duyệt'
        )}
      </button>

      <p className={styles.disclaimer}>
        * Hệ thống sẽ thông báo ngay cho Admin qua Telegram để kiểm tra giao dịch của bạn.
      </p>
    </div>
  );
}
