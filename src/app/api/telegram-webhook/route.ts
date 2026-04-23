import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

// ------------------------------------------------
// Hàm nội bộ: Chỉnh sửa tin nhắn Telegram
// Dùng để cập nhật kết quả DUYỆT / HỦY trực tiếp trên tin nhắn gốc
// ------------------------------------------------
async function editTelegramMessage(chatId: number, messageId: number, text: string) {
  if (!BOT_TOKEN) return;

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
  if (!BOT_TOKEN) return;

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
    const body = await req.json();

    // Chỉ xử lý khi có callback_query (admin bấm nút inline keyboard)
    if (!body.callback_query) {
      return NextResponse.json({ ok: true });
    }

    const callbackQueryId = body.callback_query.id;
    const callbackData    = body.callback_query.data as string;
    const chatId          = body.callback_query.message.chat.id;
    const messageId       = body.callback_query.message.message_id;

    // ──────────────────────────────────────────
    // Parse callback data — hỗ trợ 3 format:
    //   approve_{userId}_{requestId}   (mới)
    //   approve_{userId}               (cũ)
    //   APPROVE_VIP_{userId}           (cũ)
    // ──────────────────────────────────────────
    const parseCallback = (data: string): { action: 'approve' | 'reject'; userId: string; requestId: string | null } | null => {
      if (data.startsWith('approve_') || data.startsWith('APPROVE_VIP_')) {
        const rest = data.startsWith('approve_')
          ? data.replace('approve_', '')
          : data.replace('APPROVE_VIP_', '');
        const parts = rest.split('_');
        // UUID có dạng xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx → dài hơn userId
        // userId ví dụ: user_admin_1 hoặc UUID
        // Nếu có request id ở cuối (UUID format)
        if (parts.length > 1 && /^[0-9a-f]{8}-/.test(parts[parts.length - 1])) {
          const requestId = parts[parts.length - 1];
          const userId = parts.slice(0, -1).join('_');
          return { action: 'approve', userId, requestId };
        }
        return { action: 'approve', userId: rest, requestId: null };
      }

      if (data.startsWith('reject_') || data.startsWith('REJECT_VIP_')) {
        const rest = data.startsWith('reject_')
          ? data.replace('reject_', '')
          : data.replace('REJECT_VIP_', '');
        const parts = rest.split('_');
        if (parts.length > 1 && /^[0-9a-f]{8}-/.test(parts[parts.length - 1])) {
          const requestId = parts[parts.length - 1];
          const userId = parts.slice(0, -1).join('_');
          return { action: 'reject', userId, requestId };
        }
        return { action: 'reject', userId: rest, requestId: null };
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

    if (action === 'approve') {
      // ── DUYỆT VIP ──────────────────────────
      // 1. Nâng cấp tài khoản user
      const userResult = db
        .prepare("UPDATE users SET subscription_tier = 'vip' WHERE id = ?")
        .run(userId);

      if (userResult.changes === 0) {
        await editTelegramMessage(
          chatId,
          messageId,
          `⚠️ <b>KHÔNG TÌM THẤY USER!</b>\n🆔 ID: <code>${userId}</code>\nKiểm tra lại userId trong database.`
        );
        await answerCallback(callbackQueryId, '⚠️ Không tìm thấy user!');
        return NextResponse.json({ ok: true });
      }

      // 2. Cập nhật vip_requests nếu có
      if (requestId) {
        db.prepare(
          "UPDATE vip_requests SET status = 'approved', resolved_at = ? WHERE id = ?"
        ).run(now, requestId);
      } else {
        // Tìm pending request của user và resolve
        db.prepare(
          "UPDATE vip_requests SET status = 'approved', resolved_at = ? WHERE user_id = ? AND status = 'pending'"
        ).run(now, userId);
      }

      // 3. Lấy thêm thông tin user để hiển thị
      const resolvedUser = db
        .prepare('SELECT email, club_name FROM users WHERE id = ?')
        .get(userId) as any;

      const displayName = resolvedUser?.club_name || resolvedUser?.email || userId;

      // 4. Edit Telegram message
      await editTelegramMessage(
        chatId,
        messageId,
        `✅ <b>ĐÃ DUYỆT VIP THÀNH CÔNG!</b>\n\n👤 <b>Quán:</b> ${displayName}\n🆔 <b>User ID:</b> <code>${userId}</code>\n🎉 Tài khoản đã được nâng cấp VIP!`
      );

      await answerCallback(callbackQueryId, '✅ Đã duyệt VIP thành công!');
      console.log(`✅ VIP activated for userId: ${userId}`);
    }

    else if (action === 'reject') {
      // ── HỦY YÊU CẦU ────────────────────────
      // 1. Cập nhật vip_requests
      if (requestId) {
        db.prepare(
          "UPDATE vip_requests SET status = 'rejected', resolved_at = ? WHERE id = ?"
        ).run(now, requestId);
      } else {
        db.prepare(
          "UPDATE vip_requests SET status = 'rejected', resolved_at = ? WHERE user_id = ? AND status = 'pending'"
        ).run(now, userId);
      }

      // 2. Lấy thông tin user
      const resolvedUser = db
        .prepare('SELECT email, club_name FROM users WHERE id = ?')
        .get(userId) as any;
      const displayName = resolvedUser?.club_name || resolvedUser?.email || userId;

      // 3. Edit Telegram message
      await editTelegramMessage(
        chatId,
        messageId,
        `❌ <b>ĐÃ TỪ CHỐI YÊU CẦU VIP</b>\n\n👤 <b>Quán:</b> ${displayName}\n🆔 <b>User ID:</b> <code>${userId}</code>\nYêu cầu VIP này đã bị Admin từ chối.`
      );

      await answerCallback(callbackQueryId, '❌ Đã từ chối yêu cầu VIP.');
      console.log(`❌ VIP request rejected for userId: ${userId}`);
    }

    return NextResponse.json({ ok: true });

  } catch (err) {
    console.error('❌ Webhook error:', err);
    // Luôn trả về 200 để Telegram không retry liên tục
    return NextResponse.json({ ok: true });
  }
}
