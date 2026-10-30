import { getCurrentUser } from '@/lib/auth';
import { getClubProfile, getClubVenues } from '@/app/actions';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ProfileForm } from './components/ProfileForm';
import { VenueManager } from './components/VenueManager';
import { ChangePasswordForm } from './components/ChangePasswordForm';
import db from '@/lib/db';

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const profile = await getClubProfile();
  const venues = await getClubVenues();
  const isVip = profile?.subscription_tier === 'vip';

  // Check xem có pending request không
  const pendingRequest = await db
    .prepare("SELECT id, created_at FROM vip_requests WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1")
    .get(user.id) as any;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
        <div>
          <h1 className="title" style={{ marginBottom: '0.2rem' }}>Hồ Sơ Câu Lạc Bộ</h1>
          <p className="subtitle" style={{ margin: 0 }}>Quản lý thông tin và đường dẫn công khai</p>
        </div>
        <Link href="/dashboard" className="btn btn-secondary">
          ← Trở về Bảng điều khiển
        </Link>
      </div>

      {/* Subscription Panel */}
      <div className="glass-panel" style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          Gói cước hiện tại:
          <span style={{
            padding: '0.3rem 0.8rem',
            borderRadius: '50px',
            fontSize: '0.9rem',
            fontWeight: 'bold',
            backgroundColor: isVip ? '#FFD700' : 'rgba(255,255,255,0.1)',
            color: isVip ? '#000' : '#fff',
            border: isVip ? 'none' : '1px solid #555',
          }}>
            {isVip ? '👑 VIP PRO' : 'FREE'}
          </span>
        </h2>

        {isVip ? (
          <p style={{ color: '#ccc', lineHeight: 1.6, margin: 0 }}>
            🎉 Bạn đang sử dụng <strong style={{ color: '#FFD700' }}>quyền lực tối đa</strong>.
            Tạo giải đấu không giới hạn và mở khoá toàn bộ tính năng TV Board cao cấp.
          </p>
        ) : (
          <div>
            <p style={{ color: '#ccc', lineHeight: 1.6, marginBottom: '1.2rem' }}>
              Ở gói Free, bạn chỉ có thể tạo tối đa <strong>3 giải đấu</strong> hoạt động cùng lúc.
              Nâng cấp VIP để tạo không giới hạn và dùng tính năng Màn Hình Lớn (TV Board).
            </p>

            {pendingRequest ? (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.8rem 1.2rem',
                background: 'rgba(255,193,7,0.08)',
                border: '1px solid rgba(255,193,7,0.3)',
                borderRadius: '10px',
                fontSize: '0.9rem',
              }}>
                <span style={{ fontSize: '1.3rem' }}>⏳</span>
                <div>
                  <strong style={{ color: '#ffc107' }}>Đang chờ Admin duyệt</strong>
                  <div style={{ color: '#888', fontSize: '0.82rem', marginTop: '0.2rem' }}>
                    Yêu cầu nâng cấp VIP của bạn đã được gửi. Vui lòng chờ trong vòng 24 giờ.
                  </div>
                </div>
              </div>
            ) : (
              <Link
                href="/dashboard/upgrade"
                id="btn-upgrade-vip"
                className="btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: 'linear-gradient(135deg, #FFD700, #FFA500)',
                  color: '#000',
                  fontWeight: 'bold',
                  padding: '0.65rem 1.8rem',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontSize: '0.95rem',
                }}
              >
                ⭐ Nâng Cấp VIP Ngay →
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Club Profile Form */}
      <div className="glass-panel">
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', fontWeight: 600 }}>Cập nhật thông tin Quán</h2>
        <ProfileForm initialData={profile} />
      </div>

      {/* Các cơ sở khác */}
      <div className="glass-panel" style={{ marginTop: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '0.4rem', fontWeight: 600 }}>Các cơ sở khác</h2>
        <p style={{ color: '#888', fontSize: '0.9rem', margin: '0 0 1.25rem' }}>
          Thêm các chi nhánh khác của quán để chọn nơi tổ chức khi tạo giải. Địa chỉ cơ sở chính nhập ở mục phía trên.
        </p>
        <VenueManager venues={venues} />
      </div>

      {/* Đổi mật khẩu tài khoản CLB */}
      <div id="doi-mat-khau" className="glass-panel" style={{ marginTop: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '0.4rem', fontWeight: 600 }}>Đổi Mật Khẩu</h2>
        <p style={{ color: '#888', fontSize: '0.9rem', margin: '0 0 1.25rem' }}>
          Đổi mật khẩu bảo vệ tài khoản quản trị CLB. Mật khẩu mới cần tối thiểu 8 ký tự.
        </p>
        <ChangePasswordForm userEmail={user.email} />
      </div>
    </div>
  );
}
