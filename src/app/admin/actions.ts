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
