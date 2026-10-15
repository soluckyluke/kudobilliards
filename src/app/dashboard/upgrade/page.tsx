import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import db from '@/lib/db';
import { UpgradeForm } from './components/UpgradeForm';
import styles from './upgrade.module.css';

const VIP_AMOUNT = 299000; // 299,000 VNĐ / tháng

// Danh sách tính năng so sánh Free vs VIP
const FEATURES = [
  { label: 'Số giải đấu hoạt động',    free: '3 giải',        vip: 'Không giới hạn' },
  { label: 'Số cơ thủ / giải',         free: '16 người',      vip: 'Không giới hạn' },
  { label: 'Màn hình TV Board',        free: false,            vip: true },
  { label: 'Live Score (WebSocket)',   free: false,            vip: true },
  { label: 'Trang giới thiệu Câu lạc bộ', free: true,         vip: true },
  { label: 'Lịch sử Elo / Điểm hạng', free: false,            vip: true },
  { label: 'Quản lý nhiều BTC',        free: false,            vip: true },
  { label: 'Hỗ trợ ưu tiên',          free: false,            vip: true },
];

export default async function UpgradePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  // Lấy thông tin user đầy đủ
  const dbUser = await db
    .prepare('SELECT id, email, club_name, club_slug, subscription_tier FROM users WHERE id = ?')
    .get(user.id) as any;

  // Nếu đã VIP rồi → redirect về profile
  if (dbUser?.subscription_tier === 'vip') {
    redirect('/dashboard/profile');
  }

  // Check xem có pending request không
  const pendingRequest = await db
    .prepare("SELECT id, created_at FROM vip_requests WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1")
    .get(user.id) as any;

  // Thông tin ngân hàng từ env
  const bankId      = process.env.BANK_ID      || 'MB';
  const accountNo   = process.env.ACCOUNT_NO   || '';
  const accountName = process.env.ACCOUNT_NAME || 'KUDO BILLIARDS';

  // Tạo QR VietQR
  const transferContent = `KUDOVIP ${dbUser?.email || user.id}`;
  const vietQrUrl = accountNo
    ? `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png?amount=${VIP_AMOUNT}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}`
    : null;

  const amountFormatted = VIP_AMOUNT.toLocaleString('vi-VN') + ' VNĐ';

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="title" style={{ marginBottom: '0.2rem' }}>⭐ Nâng Cấp VIP</h1>
          <p className="subtitle" style={{ margin: 0 }}>Mở khóa toàn bộ tính năng cao cấp</p>
        </div>
        <Link href="/dashboard/profile" className="btn btn-secondary">
          ← Trở về
        </Link>
      </div>

      {/* Pending notice */}
      {pendingRequest && (
        <div className="glass-panel" style={{ marginBottom: '1.5rem', borderColor: 'rgba(255,193,7,0.4)', background: 'rgba(255,193,7,0.05)' }}>
          <p style={{ color: '#ffc107', margin: 0, fontWeight: 600 }}>
            ⏳ Bạn đang có một yêu cầu đang chờ Admin duyệt. Vui lòng đợi trong vòng 24 giờ!
          </p>
        </div>
      )}

      {/* Main grid: QR + Features */}
      <div className={styles.grid}>

        {/* QR Code Panel */}
        <div className="glass-panel" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1.2rem', fontWeight: 700 }}>
            💳 Thông Tin Thanh Toán
          </h2>
          <div className={styles.qrPanel}>
            <div className={styles.priceTag}>{amountFormatted}</div>
            <div className={styles.priceSub}>mỗi tháng · gia hạn bằng cách chuyển lại</div>

            {vietQrUrl ? (
              <Image
                src={vietQrUrl}
                alt="QR Code VietQR thanh toán VIP"
                width={220}
                height={220}
                className={styles.qrImage}
                unoptimized
              />
            ) : (
              <div style={{ width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.05)', borderRadius: 16, border: '2px dashed #555', color: '#666', fontSize: '0.85rem', textAlign: 'center', padding: '1rem' }}>
                ⚠️ Chưa cấu hình thông tin ngân hàng.<br />Liên hệ Admin để biết thêm.
              </div>
            )}

            <div className={styles.bankInfo}>
              <div>🏦 <strong>Ngân hàng:</strong> {bankId}</div>
              <div>💳 <strong>Số TK:</strong> {accountNo || '—'}</div>
              <div>👤 <strong>Chủ TK:</strong> {accountName}</div>
              <div>📝 <strong>Nội dung CK:</strong> <code style={{ fontSize: '0.8rem', background: 'rgba(255,215,0,0.1)', padding: '0.1rem 0.4rem', borderRadius: 4 }}>{transferContent}</code></div>
            </div>
          </div>
        </div>

        {/* Features Comparison */}
        <div className="glass-panel">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1.2rem', fontWeight: 700 }}>
            🚀 So Sánh Gói Cước
          </h2>
          <table className={styles.featuresTable}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Tính năng</th>
                <th>Free</th>
                <th><span className={styles.vipBadge}>VIP 👑</span></th>
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((f, i) => (
                <tr key={i}>
                  <td className={styles.featureLabel}>{f.label}</td>
                  <td>
                    {typeof f.free === 'boolean' ? (
                      f.free
                        ? <span className={styles.checkYes}>✓</span>
                        : <span className={styles.checkNo}>✗</span>
                    ) : (
                      <span style={{ fontSize: '0.82rem', color: '#aaa' }}>{f.free}</span>
                    )}
                  </td>
                  <td>
                    {typeof f.vip === 'boolean' ? (
                      f.vip
                        ? <span className={styles.checkYes}>✓</span>
                        : <span className={styles.checkNo}>✗</span>
                    ) : (
                      <span style={{ fontSize: '0.82rem', color: '#FFD700', fontWeight: 600 }}>{f.vip}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* How to pay - Steps */}
      <div className={`glass-panel ${styles.stepsPanel}`} style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>📋 Hướng Dẫn Thanh Toán</h2>
        <div className={styles.steps}>
          <div className={styles.step}>
            <div className={styles.stepNum}>1</div>
            <div className={styles.stepText}>
              <h4>Quét mã QR hoặc chuyển khoản thủ công</h4>
              <p>Mở app ngân hàng, chọn "Quét QR" và scan mã bên trên. Số tiền và nội dung sẽ tự điền.</p>
            </div>
          </div>
          <div className={styles.step}>
            <div className={styles.stepNum}>2</div>
            <div className={styles.stepText}>
              <h4>Điền đúng nội dung chuyển khoản</h4>
              <p>Nội dung: <strong style={{ color: '#FFD700' }}>{transferContent}</strong> — giúp Admin xác nhận giao dịch nhanh hơn.</p>
            </div>
          </div>
          <div className={styles.step}>
            <div className={styles.stepNum}>3</div>
            <div className={styles.stepText}>
              <h4>Bấm "Tôi Đã Thanh Toán" bên dưới</h4>
              <p>Hệ thống sẽ tự động thông báo cho Admin qua Telegram để xác nhận.</p>
            </div>
          </div>
          <div className={styles.step}>
            <div className={styles.stepNum}>4</div>
            <div className={styles.stepText}>
              <h4>Chờ Admin kích hoạt (trong 24h)</h4>
              <p>Tài khoản sẽ được nâng cấp ngay sau khi Admin xác nhận đã nhận tiền.</p>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Panel */}
      <div className={`glass-panel ${styles.actionPanel}`}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
          ✅ Xác Nhận Đã Chuyển Khoản
        </h2>
        {pendingRequest ? (
          <div className={styles.warningBox}>
            <div className={styles.warningIcon}>⏳</div>
            <h3>Đang Chờ Admin Duyệt</h3>
            <p style={{ color: '#888', fontSize: '0.9rem' }}>
              Yêu cầu của bạn đã được gửi. Admin sẽ xác nhận trong vòng 24 giờ.<br />
              Vui lòng không gửi lại để tránh nhầm lẫn.
            </p>
          </div>
        ) : (
          <UpgradeForm amount={VIP_AMOUNT} />
        )}
      </div>
    </div>
  );
}
