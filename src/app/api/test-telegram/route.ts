import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
export async function GET() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    // Kiểm tra biến môi trường
    if (!token || !chatId) {
        return NextResponse.json({ success: false, error: 'Thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong .env.local' }, { status: 500 });
    }
    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text: '🚀 Kudo Billiards: Test Telegram Bot thành công!',
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            return NextResponse.json({ success: false, error: data.description || 'Telegram API trả về lỗi' }, { status: 500 });
        }
        return NextResponse.json({ success: true, message: 'Tin nhắn đã được gửi tới Telegram!' });
    }
    catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Lỗi kết nối mạng';
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
