import { NextRequest, NextResponse } from 'next/server';
import { sendVIPRequestDetailed } from '@/lib/telegram';
import { getCurrentUser } from '@/lib/auth';
import db from '@/lib/db';
import { randomUUID } from 'crypto';
import { isSameOriginRequest } from '@/lib/request-security';
const VIP_AMOUNT = 299000;
type VipUserRow = {
    id: string;
    email: string;
    club_name: string | null;
    club_slug: string | null;
    subscription_tier: string | null;
};
type PendingRequestRow = {
    id: string;
};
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
        if (!isSameOriginRequest(req)) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        // 1. Xác thực session
        const user = await getCurrentUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Vui lòng đăng nhập để thực hiện yêu cầu này.' }, { status: 401 });
        }
        // 2. Lấy thông tin user đầy đủ từ DB
        const dbUser = (await (await db
            .prepare('SELECT id, email, club_name, club_slug, subscription_tier FROM users WHERE id = ?')
            .get(user.id))) as VipUserRow | undefined;
        if (!dbUser) {
            return NextResponse.json({ success: false, error: 'Không tìm thấy tài khoản.' }, { status: 404 });
        }
        // 3. Nếu đã VIP rồi thì không cần gửi
        if (dbUser.subscription_tier === 'vip') {
            return NextResponse.json({ success: false, error: 'Tài khoản của bạn đã là VIP!' }, { status: 400 });
        }
        // 4. Anti-spam: check xem có pending request chưa
        const existingPending = (await (await db
            .prepare("SELECT id FROM vip_requests WHERE user_id = ? AND status = 'pending'")
            .get(user.id))) as PendingRequestRow | undefined;
        if (existingPending) {
            return NextResponse.json({
                success: false,
                error: 'Bạn đã có một yêu cầu đang chờ duyệt. Vui lòng đợi Admin xác nhận trước khi gửi lại!',
            }, { status: 429 });
        }
        // 5. Số tiền do server quyết định, không tin giá trị client gửi lên.
        const amount = VIP_AMOUNT;
        // 6. Tạo bản ghi vip_requests
        const requestId = randomUUID();
        (await (await db.prepare(`
      INSERT INTO vip_requests (id, user_id, club_name, club_slug, email, amount, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).run(requestId, user.id, dbUser.club_name, dbUser.club_slug, dbUser.email, amount)));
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
            (await (await db.prepare('UPDATE vip_requests SET telegram_message_id = ? WHERE id = ?').run(messageId, requestId)));
        }
        if (!messageId) {
            // Rollback: xoá request vừa tạo nếu Telegram không gửi được
            (await (await db.prepare('DELETE FROM vip_requests WHERE id = ?').run(requestId)));
            return NextResponse.json({
                success: false,
                error: 'Không thể gửi thông báo tới Admin. Vui lòng thử lại sau hoặc liên hệ trực tiếp.',
            }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'Yêu cầu VIP đã được gửi thành công! Admin sẽ xét duyệt trong vòng 24 giờ.',
            requestId,
        });
    }
    catch (err: unknown) {
        console.error('❌ request-vip error:', err);
        const message = err instanceof Error ? err.message : 'Lỗi server không xác định';
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
