// ================================================
// src/lib/telegram.ts
// Thư viện gửi tin nhắn Telegram cho hệ thống VIP
// ================================================

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID   = process.env.TELEGRAM_CHAT_ID;

function escapeTelegramHtml(value: string | null | undefined) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ------------------------------------------------
// Hàm nội bộ: Gửi tin nhắn tới Telegram API
// Trả về message_id để có thể edit sau
// ------------------------------------------------
async function sendTelegramMessage(payload: object): Promise<number | null> {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.warn('⚠️ Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID');
    return null;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        parse_mode: 'HTML',
        ...payload,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      console.error('❌ Telegram API lỗi:', err.description);
      return null;
    }

    const data = await res.json();
    return data?.result?.message_id ?? null;
  } catch (err) {
    console.error('❌ Lỗi kết nối Telegram:', err);
    return null;
  }
}

// ------------------------------------------------
// Hàm mới: Gửi yêu cầu VIP chi tiết — dùng từ giờ
// Trả về message_id để lưu DB và edit khi cần
// ------------------------------------------------
interface VIPRequestDetailed {
  requestId: string;
  userId: string;
  email: string;
  clubName: string;
  clubSlug?: string | null;
  amount: number;
}

export async function sendVIPRequestDetailed(data: VIPRequestDetailed): Promise<number | null> {
  const { requestId, userId, email, clubName, clubSlug, amount } = data;

  const now = new Date().toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const amountFormatted = amount.toLocaleString('vi-VN') + ' VNĐ';

  const safeClubName = escapeTelegramHtml(clubName || 'Chưa cập nhật');
  const safeClubSlug = escapeTelegramHtml(clubSlug ? `/c/${clubSlug}` : 'Chưa có');
  const safeEmail = escapeTelegramHtml(email);
  const safeUserId = escapeTelegramHtml(userId);
  const safeRequestId = escapeTelegramHtml(requestId);

  const message = `
🔔 <b>YÊU CẦU NÂNG CẤP VIP MỚI!</b>

👤 <b>Tên quán:</b> ${safeClubName}
🔗 <b>Đường dẫn:</b> ${safeClubSlug}
📧 <b>Email:</b> <code>${safeEmail}</code>
🆔 <b>User ID:</b> <code>${safeUserId}</code>
💰 <b>Số tiền:</b> ${amountFormatted}
🕐 <b>Thời gian:</b> ${now}
📋 <b>Request ID:</b> <code>${safeRequestId}</code>

<i>⚠️ Kiểm tra tài khoản ngân hàng trước khi duyệt!</i>
`;

  return sendTelegramMessage({
    text: message,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✅ DUYỆT VIP', callback_data: `approve_${userId}_${requestId}` },
          { text: '❌ TỪ CHỐI',   callback_data: `reject_${userId}_${requestId}` },
        ],
      ],
    },
  });
}

// ------------------------------------------------
// Hàm tiện ích: Gửi tin nhắn văn bản đơn giản
// ------------------------------------------------
export async function sendTelegramText(text: string): Promise<boolean> {
  const msgId = await sendTelegramMessage({ text });
  return msgId !== null;
}
