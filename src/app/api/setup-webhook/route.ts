import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isSameOriginRequest } from '@/lib/request-security';
// ------------------------------------------------
// POST /api/setup-webhook
// Đăng ký Telegram webhook với server hiện tại
// Chỉ Super Admin mới được gọi
// ------------------------------------------------
export async function GET() {
    return NextResponse.json({
        success: false,
        error: 'Endpoint này chỉ nhận POST để tránh thao tác nhạy cảm qua đường dẫn GET.',
    }, { status: 405 });
}
export async function POST(req: NextRequest) {
    if (!isSameOriginRequest(req)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    // Xác thực: chỉ super_admin
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (!BOT_TOKEN) {
        return NextResponse.json({ success: false, error: 'TELEGRAM_BOT_TOKEN chưa được cấu hình trong .env.local' }, { status: 500 });
    }
    if (!WEBHOOK_SECRET || WEBHOOK_SECRET.length < 16) {
        return NextResponse.json({ success: false, error: 'TELEGRAM_WEBHOOK_SECRET chưa được cấu hình đủ an toàn.' }, { status: 500 });
    }
    // Lấy base URL từ request headers
    const host = req.headers.get('host') || '';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;
    const webhookUrl = `${baseUrl}/api/telegram-webhook`;
    try {
        // Gọi Telegram setWebhook
        const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url: webhookUrl,
                allowed_updates: ['callback_query', 'message'],
                drop_pending_updates: true,
                secret_token: WEBHOOK_SECRET,
            }),
        });
        const data = await res.json();
        if (!data.ok) {
            return NextResponse.json({ success: false, error: data.description, webhookUrl }, { status: 500 });
        }
        // Lấy thông tin webhook hiện tại để xác nhận
        const infoRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
        const infoData = await infoRes.json();
        return NextResponse.json({
            success: true,
            message: `✅ Webhook đã được đăng ký thành công!`,
            webhookUrl,
            telegramResponse: data,
            webhookInfo: infoData?.result,
        });
    }
    catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Lỗi server không xác định';
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
// ------------------------------------------------
// DELETE /api/setup-webhook
// Xoá webhook (dùng khi test local với polling)
// ------------------------------------------------
export async function DELETE(req: NextRequest) {
    if (!isSameOriginRequest(req)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    if (!BOT_TOKEN) {
        return NextResponse.json({ error: 'TELEGRAM_BOT_TOKEN missing' }, { status: 500 });
    }
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook`, {
        method: 'POST',
    });
    const data = await res.json();
    return NextResponse.json({ success: data.ok, telegramResponse: data });
}
