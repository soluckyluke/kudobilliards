// ================================================
// src/lib/telegram.ts
// Thư viện gửi tin nhắn Telegram cho hệ thống VIP
// ================================================

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID   = process.env.TELEGRAM_CHAT_ID;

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

  const message = `
🔔 <b>YÊU CẦU NÂNG CẤP VIP MỚI!</b>

👤 <b>Tên quán:</b> ${clubName || 'Chưa cập nhật'}
🔗 <b>Đường dẫn:</b> ${clubSlug ? `/c/${clubSlug}` : 'Chưa có'}
📧 <b>Email:</b> <code>${email}</code>
🆔 <b>User ID:</b> <code>${userId}</code>
💰 <b>Số tiền:</b> ${amountFormatted}
🕐 <b>Thời gian:</b> ${now}
📋 <b>Request ID:</b> <code>${requestId}</code>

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
// Hàm cũ: Gửi yêu cầu VIP đơn giản (backward compat)
// ------------------------------------------------
export async function sendVipRequestToTelegram(
  clubName: string,
  clubSlug: string,
  userId: string
) {
  const message = `
🔔 <b>CÓ YÊU CẦU NÂNG CẤP VIP!</b>
👤 Tên quán: <b>${clubName || 'Chưa cập nhật'}</b>
🔗 Đường dẫn: /c/${clubSlug}
🆔 User ID: <code>${userId}</code>
💰 Gói: VIP Pro

<i>Kiểm tra tài khoản ngân hàng. Nếu đã nhận được tiền, bấm Duyệt bên dưới!</i>
`;

  return sendTelegramMessage({
    text: message,
    reply_markup: {
      inline_keyboard: [
        [{ text: '✅ Kích hoạt VIP', callback_data: `APPROVE_VIP_${userId}` }],
        [{ text: '❌ Hủy / Bỏ qua',  callback_data: `REJECT_VIP_${userId}` }],
      ],
    },
  });
}

// ------------------------------------------------
// Backward compat wrapper
// ------------------------------------------------
interface VIPRequestData {
  userId: string;
  clubName: string;
  plan: 'vip';
}

export async function sendTelegramVIPRequest(data: VIPRequestData): Promise<boolean> {
  const { userId, clubName } = data;
  const msgId = await sendTelegramMessage({
    text: `🔔 <b>YÊU CẦU NÂNG CẤP VIP</b>\n👤 Quán: <b>${clubName}</b>\n🆔 ID: <code>${userId}</code>`,
    reply_markup: {
      inline_keyboard: [
        [{ text: '✅ DUYỆT', callback_data: `approve_${userId}` }],
        [{ text: '❌ HỦY',   callback_data: `reject_${userId}` }],
      ],
    },
  });
  return msgId !== null;
}

// ------------------------------------------------
// Hàm tiện ích: Gửi tin nhắn văn bản đơn giản
// ------------------------------------------------
export async function sendTelegramText(text: string): Promise<boolean> {
  const msgId = await sendTelegramMessage({ text });
  return msgId !== null;
}
