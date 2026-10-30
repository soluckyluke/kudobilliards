'use server';
import db from '@/lib/db';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
async function requireSuperAdmin() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin')
        throw new Error('Unauthorized');
}
export async function getUsers() {
    await requireSuperAdmin();
    const stmnt = db.prepare('SELECT id, email, role, club_name, subscription_tier, created_at FROM users ORDER BY created_at DESC');
    return await stmnt.all() as {
        id: string;
        email: string;
        role: string;
        club_name: string | null;
        subscription_tier: string | null;
        created_at: string;
    }[];
}
export async function createUser(formData: FormData) {
    await requireSuperAdmin();
    const email = ((formData.get('email') as string) || '').trim().toLowerCase();
    const password = formData.get('password') as string;
    const role = formData.get('role') as string;
    const allowedRoles = new Set(['organizer']);
    if (!email || !password || !role)
        return { error: 'Vui lòng điền đủ thông tin' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return { error: 'Email không hợp lệ' };
    if (password.length < 8)
        return { error: 'Mật khẩu phải có ít nhất 8 ký tự' };
    if (!allowedRoles.has(role))
        return { error: 'Vai trò tài khoản không hợp lệ' };
    try {
        const id = randomUUID();
        const hashedP = await hashPassword(password);
        (await (await db.prepare('INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)').run(id, email, hashedP, role)));
        revalidatePath('/admin');
        return { success: true };
    }
    catch (e: unknown) {
        if (e instanceof Error && e.message.includes('UNIQUE'))
            return { error: 'Email/Tên đăng nhập đã tồn tại' };
        return { error: 'Đã xảy ra lỗi hệ thống' };
    }
}
export async function deleteUser(id: string) {
    await requireSuperAdmin();
    await db.prepare("DELETE FROM users WHERE id = ? AND role != 'super_admin'").run(id);
    revalidatePath('/admin');
    return { success: true };
}
export async function resetUserPassword(userId: string, newPassword: string) {
    await requireSuperAdmin();
    const trimmed = (newPassword || '').trim();
    if (!userId) return { error: 'Thiếu mã người dùng' };
    if (!trimmed || trimmed.length < 8) {
        return { error: 'Mật khẩu mới phải có ít nhất 8 ký tự' };
    }
    const targetUser = (await db.prepare('SELECT id, role, email FROM users WHERE id = ?').get(userId)) as { id: string; role: string; email: string } | undefined;
    if (!targetUser) {
        return { error: 'Không tìm thấy người dùng' };
    }
    if (targetUser.role === 'super_admin') {
        return { error: 'Không thể reset mật khẩu của tài khoản Super Admin qua tính năng này' };
    }
    try {
        const hashedP = await hashPassword(trimmed);
        await db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedP, userId);
        revalidatePath('/admin');
        return { success: true };
    } catch {
        return { error: 'Đã xảy ra lỗi hệ thống khi cập nhật mật khẩu' };
    }
}
export type VipRequest = {
    id: string;
    user_id: string;
    club_name: string | null;
    email: string | null;
    amount: number;
    status: 'pending' | 'approved' | 'rejected';
    created_at: string;
    resolved_at: string | null;
};
export async function getVipRequests(): Promise<VipRequest[]> {
    await requireSuperAdmin();
    return (await (await db.prepare(`
        SELECT vr.id, vr.user_id, vr.amount, vr.status, vr.created_at, vr.resolved_at,
               COALESCE(vr.club_name, u.club_name) AS club_name,
               COALESCE(vr.email, u.email) AS email
        FROM vip_requests vr
        LEFT JOIN users u ON vr.user_id = u.id
        ORDER BY vr.created_at DESC
    `).all())) as VipRequest[];
}
export async function approveVipRequest(requestId: string) {
    await requireSuperAdmin();
    const req = (await (await db.prepare('SELECT user_id FROM vip_requests WHERE id = ?').get(requestId))) as {
        user_id: string;
    } | undefined;
    if (!req)
        return { error: 'Không tìm thấy yêu cầu.' };
    (await (await db.transaction(async () => {
        (await db.prepare(`UPDATE users SET subscription_tier = 'vip', subscription_expiry = datetime('now', '+30 days') WHERE id = ?`).run(req.user_id));
        (await db.prepare(`UPDATE vip_requests SET status = 'approved', resolved_at = CURRENT_TIMESTAMP WHERE id = ?`).run(requestId));
    })()));
    revalidatePath('/admin');
    return { success: true };
}
export async function rejectVipRequest(requestId: string) {
    await requireSuperAdmin();
    (await (await db.prepare(`UPDATE vip_requests SET status = 'rejected', resolved_at = CURRENT_TIMESTAMP WHERE id = ?`).run(requestId)));
    revalidatePath('/admin');
    return { success: true };
}
