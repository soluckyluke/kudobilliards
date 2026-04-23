import { NextRequest, NextResponse } from 'next/server';
import { sendVIPRequestDetailed } from '@/lib/telegram';
import { getCurrentUser } from '@/lib/auth';
import db from '@/lib/db';
import { randomUUID } from 'crypto';

// ------------------------------------------------
// GET — Test nhanh trên trình duyệt (chỉ dev)
// ------------------------------------------------
export async function GET() {
  return NextResponse.json({
    message: 'VIP Request API is running. Use POST to submit a request.',
    endpoint: '/api/request-vip',
    method: 'POST',
  });
}

// ------------------------------------------------
// POST — User gửi yêu cầu nâng cấp VIP
// ------------------------------------------------
export async function POST(req: NextRequest) {
  try {
    // 1. Xác thực session
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng đăng nhập để thực hiện yêu cầu này.' },
        { status: 401 }
      );
    }

    // 2. Lấy thông tin user đầy đủ từ DB
    const dbUser = db
      .prepare('SELECT id, email, club_name, club_slug, subscription_tier FROM users WHERE id = ?')
      .get(user.id) as any;

    if (!dbUser) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy tài khoản.' }, { status: 404 });
    }

    // 3. Nếu đã VIP rồi thì không cần gửi
    if (dbUser.subscription_tier === 'vip') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đã là VIP!' },
        { status: 400 }
      );
    }

    // 4. Anti-spam: check xem có pending request chưa
    const existingPending = db
      .prepare("SELECT id FROM vip_requests WHERE user_id = ? AND status = 'pending'")
      .get(user.id) as any;

    if (existingPending) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Bạn đã có một yêu cầu đang chờ duyệt. Vui lòng đợi Admin xác nhận trước khi gửi lại!',
        },
        { status: 429 }
      );
    }

    // 5. Lấy amount từ body (nếu có) hoặc dùng mặc định
    let amount = 299000;
    try {
      const body = await req.json();
      if (body?.amount && typeof body.amount === 'number') {
        amount = body.amount;
      }
    } catch {
      // body rỗng, dùng default
    }

    // 6. Tạo bản ghi vip_requests
    const requestId = randomUUID();
    db.prepare(`
      INSERT INTO vip_requests (id, user_id, club_name, club_slug, email, amount, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).run(requestId, user.id, dbUser.club_name, dbUser.club_slug, dbUser.email, amount);

    // 7. Gửi tin nhắn Telegram chi tiết
    const messageId = await sendVIPRequestDetailed({
      requestId,
      userId: user.id,
      email: dbUser.email,
      clubName: dbUser.club_name || 'Chưa cập nhật',
      clubSlug: dbUser.club_slug,
      amount,
    });

    // 8. Lưu telegram_message_id vào DB (nếu gửi thành công)
    if (messageId) {
      db.prepare('UPDATE vip_requests SET telegram_message_id = ? WHERE id = ?').run(
        messageId,
        requestId
      );
    }

    if (!messageId) {
      // Rollback: xoá request vừa tạo nếu Telegram không gửi được
      db.prepare('DELETE FROM vip_requests WHERE id = ?').run(requestId);
      return NextResponse.json(
        {
          success: false,
          error: 'Không thể gửi thông báo tới Admin. Vui lòng thử lại sau hoặc liên hệ trực tiếp.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Yêu cầu VIP đã được gửi thành công! Admin sẽ xét duyệt trong vòng 24 giờ.',
      requestId,
    });
  } catch (err: any) {
    console.error('❌ request-vip error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Lỗi server không xác định' },
      { status: 500 }
    );
  }
}
