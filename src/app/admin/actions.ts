'use server';

import db from '@/lib/db';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';

async function requireSuperAdmin() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') throw new Error('Unauthorized');
}

export async function getUsers() {
    await requireSuperAdmin();
    const stmnt = db.prepare('SELECT id, email, role, created_at FROM users ORDER BY created_at DESC');
    return stmnt.all() as any[];
}

export async function createUser(formData: FormData) {
    await requireSuperAdmin();
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const role = formData.get('role') as string;

    if (!email || !password || !role) return { error: 'Vui lòng điền đủ thông tin' };

    try {
        const id = randomUUID();
        const hashedP = await hashPassword(password);
        db.prepare('INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)').run(id, email, hashedP, role);
        revalidatePath('/admin');
        return { success: true };
    } catch (e: any) {
        if (e.message.includes('UNIQUE')) return { error: 'Email/Tên đăng nhập đã tồn tại' };
        return { error: 'Đã xảy ra lỗi hệ thống' };
    }
}

export async function deleteUser(id: string) {
    await requireSuperAdmin();
    db.prepare('DELETE FROM users WHERE id = ? AND role != "super_admin"').run(id);
    revalidatePath('/admin');
    return { success: true };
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
}

export async function getVipRequests(): Promise<VipRequest[]> {
    await requireSuperAdmin();
    return db.prepare(`
        SELECT vr.id, vr.user_id, vr.amount, vr.status, vr.created_at, vr.resolved_at,
               COALESCE(vr.club_name, u.club_name) AS club_name,
               COALESCE(vr.email, u.email) AS email
        FROM vip_requests vr
        LEFT JOIN users u ON vr.user_id = u.id
        ORDER BY vr.created_at DESC
    `).all() as VipRequest[];
}

export async function approveVipRequest(requestId: string) {
    await requireSuperAdmin();
    const req = db.prepare('SELECT user_id FROM vip_requests WHERE id = ?').get(requestId) as any;
    if (!req) return { error: 'Không tìm thấy yêu cầu.' };
    db.transaction(() => {
        db.prepare(`UPDATE users SET subscription_tier = 'vip', subscription_expiry = datetime('now', '+30 days') WHERE id = ?`).run(req.user_id);
        db.prepare(`UPDATE vip_requests SET status = 'approved', resolved_at = CURRENT_TIMESTAMP WHERE id = ?`).run(requestId);
    })();
    revalidatePath('/admin');
    return { success: true };
}

export async function rejectVipRequest(requestId: string) {
    await requireSuperAdmin();
    db.prepare(`UPDATE vip_requests SET status = 'rejected', resolved_at = CURRENT_TIMESTAMP WHERE id = ?`).run(requestId);
    revalidatePath('/admin');
    return { success: true };
}
