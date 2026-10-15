import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import crypto from 'crypto';
import { escapeTelegramHtml } from '@/lib/request-security';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
function secureCompare(a: string, b: string) {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && crypto.timingSafeEqual(left, right);
}
// ------------------------------------------------
// Hàm nội bộ: Chỉnh sửa tin nhắn Telegram
// Dùng để cập nhật kết quả DUYỆT / HỦY trực tiếp trên tin nhắn gốc
// ------------------------------------------------
async function editTelegramMessage(chatId: number, messageId: number, text: string) {
    if (!BOT_TOKEN)
        return;
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            message_id: messageId,
            text,
            parse_mode: 'HTML',
        }),
    });
}
// ------------------------------------------------
// Hàm nội bộ: Xác nhận Telegram đã nhận callback
// ------------------------------------------------
async function answerCallback(callbackQueryId: string, text?: string) {
    if (!BOT_TOKEN)
        return;
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            callback_query_id: callbackQueryId,
            text: text || '',
            show_alert: false,
        }),
    });
}
// ------------------------------------------------
// POST — Nhận lệnh từ Telegram khi admin bấm nút
// ------------------------------------------------
export async function POST(req: NextRequest) {
    try {
        if (!WEBHOOK_SECRET || WEBHOOK_SECRET.length < 16) {
            return NextResponse.json({ ok: false, error: 'Webhook secret is not configured' }, { status: 500 });
        }
        const headerSecret = req.headers.get('x-telegram-bot-api-secret-token') || '';
        if (!secureCompare(headerSecret, WEBHOOK_SECRET)) {
            return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
        }
        const body = await req.json();
        // Chỉ xử lý khi có callback_query (admin bấm nút inline keyboard)
        if (!body.callback_query) {
            return NextResponse.json({ ok: true });
        }
        const callbackQueryId = body.callback_query.id;
        const callbackData = body.callback_query.data as string;
        const chatId = body.callback_query.message.chat.id;
        const messageId = body.callback_query.message.message_id;
        // ──────────────────────────────────────────
        // Parse callback data: chỉ chấp nhận callback có requestId để tránh duyệt VIP theo userId trôi nổi.
        // ──────────────────────────────────────────
        const parseCallback = (data: string): {
            action: 'approve' | 'reject';
            userId: string;
            requestId: string;
        } | null => {
            if (data.startsWith('approve_')) {
                const rest = data.replace('approve_', '');
                const parts = rest.split('_');
                if (parts.length > 1 && /^[0-9a-f]{8}-/.test(parts[parts.length - 1])) {
                    const requestId = parts[parts.length - 1];
                    const userId = parts.slice(0, -1).join('_');
                    return { action: 'approve', userId, requestId };
                }
                return null;
            }
            if (data.startsWith('reject_')) {
                const rest = data.replace('reject_', '');
                const parts = rest.split('_');
                if (parts.length > 1 && /^[0-9a-f]{8}-/.test(parts[parts.length - 1])) {
                    const requestId = parts[parts.length - 1];
                    const userId = parts.slice(0, -1).join('_');
                    return { action: 'reject', userId, requestId };
                }
                return null;
            }
            return null;
        };
        const parsed = parseCallback(callbackData);
        if (!parsed) {
            await answerCallback(callbackQueryId, '⚠️ Lệnh không hợp lệ');
            return NextResponse.json({ ok: true });
        }
        const { action, userId, requestId } = parsed;
        const now = new Date().toISOString();
        if (!requestId) {
            await answerCallback(callbackQueryId, '⚠️ Callback cũ thiếu mã yêu cầu, vui lòng tạo lại yêu cầu VIP.');
            return NextResponse.json({ ok: true });
        }
        const pendingRequest = (await (await db.prepare(`
      SELECT vr.id, vr.user_id, COALESCE(vr.club_name, u.club_name) AS club_name, COALESCE(vr.email, u.email) AS email
      FROM vip_requests vr
      LEFT JOIN users u ON vr.user_id = u.id
      WHERE vr.id = ? AND vr.user_id = ? AND vr.status = 'pending'
    `).get(requestId, userId))) as {
            id: string;
            user_id: string;
            club_name: string | null;
            email: string | null;
        } | undefined;
        if (!pendingRequest) {
            await answerCallback(callbackQueryId, '⚠️ Yêu cầu VIP không hợp lệ hoặc đã xử lý.');
            return NextResponse.json({ ok: true });
        }
        if (action === 'approve') {
            // ── DUYỆT VIP ──────────────────────────
            // 1. Nâng cấp tài khoản user
            const userResult = (await (await db
                .prepare("UPDATE users SET subscription_tier = 'vip' WHERE id = ?")
                .run(userId)));
            if (userResult.changes === 0) {
                await editTelegramMessage(chatId, messageId, `⚠️ <b>KHÔNG TÌM THẤY USER!</b>\n🆔 ID: <code>${userId}</code>\nKiểm tra lại userId trong database.`);
                await answerCallback(callbackQueryId, '⚠️ Không tìm thấy user!');
                return NextResponse.json({ ok: true });
            }
            (await (await db.prepare("UPDATE vip_requests SET status = 'approved', resolved_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'").run(now, requestId, userId)));
            const displayName = escapeTelegramHtml(pendingRequest.club_name || pendingRequest.email || userId);
            const safeUserId = escapeTelegramHtml(userId);
            // 4. Edit Telegram message
            await editTelegramMessage(chatId, messageId, `✅ <b>ĐÃ DUYỆT VIP THÀNH CÔNG!</b>\n\n👤 <b>Quán:</b> ${displayName}\n🆔 <b>User ID:</b> <code>${safeUserId}</code>\n🎉 Tài khoản đã được nâng cấp VIP!`);
            await answerCallback(callbackQueryId, '✅ Đã duyệt VIP thành công!');
            console.log(`✅ VIP activated for userId: ${userId}`);
        }
        else if (action === 'reject') {
            // ── HỦY YÊU CẦU ────────────────────────
            (await (await db.prepare("UPDATE vip_requests SET status = 'rejected', resolved_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'").run(now, requestId, userId)));
            const displayName = escapeTelegramHtml(pendingRequest.club_name || pendingRequest.email || userId);
            const safeUserId = escapeTelegramHtml(userId);
            // 3. Edit Telegram message
            await editTelegramMessage(chatId, messageId, `❌ <b>ĐÃ TỪ CHỐI YÊU CẦU VIP</b>\n\n👤 <b>Quán:</b> ${displayName}\n🆔 <b>User ID:</b> <code>${safeUserId}</code>\nYêu cầu VIP này đã bị Admin từ chối.`);
            await answerCallback(callbackQueryId, '❌ Đã từ chối yêu cầu VIP.');
            console.log(`❌ VIP request rejected for userId: ${userId}`);
        }
        return NextResponse.json({ ok: true });
    }
    catch (err) {
        console.error('❌ Webhook error:', err);
        // Luôn trả về 200 để Telegram không retry liên tục
        return NextResponse.json({ ok: true });
    }
}
