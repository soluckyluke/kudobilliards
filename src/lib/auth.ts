'use server';

import crypto from 'crypto';
import db from '@/lib/db';
import { cookies } from 'next/headers';
import { createToken, verifyToken } from './session';

export async function hashPassword(password: string) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

export async function verifyPassword(password: string, storedHash: string) {
    if (!storedHash) return false;
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return false;
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return key === hash;
}

export async function login(email: string, password: string) {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user) return { error: 'Tài khoản không tồn tại' };

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) return { error: 'Mật khẩu không chính xác' };

    // Create session token
    const tokenPayload = {
       id: user.id,
       email: user.email,
       role: user.role
    };

    const token = await createToken(tokenPayload);

    // Using Awaited Cookies for Next.js 15+ properly
    const cookieStore = await cookies();
    cookieStore.set('kudo_auth', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
    });

    return { success: true, role: user.role };
}

export async function logout() {
    const cookieStore = await cookies();
    cookieStore.delete('kudo_auth');
}

export async function getCurrentUser() {
    const cookieStore = await cookies();
    const token = cookieStore.get('kudo_auth')?.value;
    if (!token) return null;

    const payload = await verifyToken(token);
    if (!payload) return null;

    return {
       id: payload.id as string,
       email: payload.email as string,
       role: payload.role as string
    };
}
