'use server';
import crypto from 'crypto';
import db from '@/lib/db';
import { cookies, headers } from 'next/headers';
import { createToken, verifyToken } from './session';
// ── Rate limiting ────────────────────────────────────────────────────────────
const RATE_MAX = 5;
const RATE_LOCK_MS = 15 * 60 * 1000; // 15 phút
const RATE_TTL_MS = 60 * 60 * 1000; // dọn dẹp entries cũ hơn 1 giờ
type FailEntry = {
    count: number;
    lockedUntil: number | null;
    lastAttempt: number;
};
type AuthUserRow = {
    id: string;
    email: string;
    password: string;
    role: string;
};
const failMap = new Map<string, FailEntry>();
let lastCleanup = Date.now();
function sweepFailMap() {
    const now = Date.now();
    if (now - lastCleanup < 5 * 60 * 1000)
        return;
    lastCleanup = now;
    const cutoff = now - RATE_TTL_MS;
    for (const [ip, e] of failMap) {
        if (e.lastAttempt < cutoff)
            failMap.delete(ip);
    }
}
async function getClientIP(): Promise<string> {
    try {
        const hdrs = await headers();
        return (hdrs.get('x-forwarded-for')?.split(',')[0].trim() ??
            hdrs.get('x-real-ip') ??
            'unknown');
    }
    catch {
        return 'unknown';
    }
}
// ─────────────────────────────────────────────────────────────────────────────
export async function hashPassword(password: string) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}
export async function verifyPassword(password: string, storedHash: string) {
    if (!storedHash)
        return false;
    const [salt, key] = storedHash.split(':');
    if (!salt || !key)
        return false;
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const stored = Buffer.from(key, 'hex');
    const candidate = Buffer.from(hash, 'hex');
    return stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate);
}
export async function login(email: string, password: string) {
    sweepFailMap();
    const ip = await getClientIP();
    const now = Date.now();
    const entry: FailEntry = failMap.get(ip) ?? { count: 0, lockedUntil: null, lastAttempt: now };
    if (entry.lockedUntil && now < entry.lockedUntil) {
        const mins = Math.ceil((entry.lockedUntil - now) / 60000);
        return { error: `Quá nhiều lần thử. Vui lòng đợi ${mins} phút.` };
    }
    function recordFailure() {
        entry.count++;
        entry.lastAttempt = Date.now();
        if (entry.count >= RATE_MAX)
            entry.lockedUntil = Date.now() + RATE_LOCK_MS;
        failMap.set(ip, entry);
    }
    const user = (await (await db.prepare('SELECT * FROM users WHERE email = ?').get(email))) as AuthUserRow | undefined;
    if (!user) {
        recordFailure();
        return { error: 'Thông tin đăng nhập không chính xác' };
    }
    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
        recordFailure();
        return { error: 'Thông tin đăng nhập không chính xác' };
    }
    failMap.delete(ip);
    // Create session token
    const tokenPayload = {
        id: user.id,
        email: user.email,
        role: user.role
    };
    const token = await createToken(tokenPayload);
    const cookieStore = await cookies();
    cookieStore.set('kudo_auth', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production' && process.env.REQUIRE_HTTPS !== 'false',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7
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
    if (!token)
        return null;
    const payload = await verifyToken(token);
    if (!payload)
        return null;
    const user = (await (await db.prepare('SELECT id, email, role FROM users WHERE id = ?').get(payload.id))) as {
        id: string;
        email: string;
        role: string;
    } | undefined;
    if (!user) {
        cookieStore.delete('kudo_auth');
        return null;
    }
    return {
        id: user.id,
        email: user.email,
        role: user.role
    };
}
