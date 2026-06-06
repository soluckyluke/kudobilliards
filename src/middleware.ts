import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from './lib/session';

export async function middleware(request: NextRequest) {
    const path = request.nextUrl.pathname;

    // Bypass public/asset paths
    if (
        path === '/login' ||
        path === '/register' ||
        path === '/' ||
        path.startsWith('/c/') ||
        (path.startsWith('/tournament/') && path.endsWith('/view')) ||
        path.match(/\.(png|jpg|jpeg|gif|svg|ico)$/)
    ) {
        return NextResponse.next();
    }

    // Retrieve session token via cookie
    const token = request.cookies.get('kudo_auth')?.value;
    const payload = token ? await verifyToken(token) : null;

    // Redirect to login if unauthenticated
    if (!payload) {
        if (path === '/') return NextResponse.redirect(new URL('/login', request.url));
        const url = new URL('/login', request.url);
        url.searchParams.set('callbackUrl', encodeURI(path));
        return NextResponse.redirect(url);
    }

    // Role-based Path Access Control
    if (path.startsWith('/admin')) {
        if (payload.role !== 'super_admin') {
            return NextResponse.redirect(new URL('/dashboard', request.url));
        }
    }

    // Automatic redirect from Root to appropriate Dashboard
    if (path === '/') {
        if (payload.role === 'super_admin') return NextResponse.redirect(new URL('/admin', request.url));
        return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
