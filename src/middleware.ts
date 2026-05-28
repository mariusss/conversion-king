import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySession } from './lib/auth';

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Exclude static assets, next internal files, and authentication API routes
    if (
        pathname.startsWith('/_next') ||
        pathname.startsWith('/api/auth') ||
        pathname.startsWith('/api/manus') ||
        pathname.startsWith('/favicon.ico') ||
        pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|css|js|ico|woff|woff2|json)$/)
    ) {
        return NextResponse.next();
    }

    // Exclude the login page to prevent redirect loops
    if (pathname === '/login') {
        return NextResponse.next();
    }

    const sessionCookie = request.cookies.get('conversion_king_session')?.value;
    const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
    
    const user = await verifySession(sessionCookie, secret);

    // Ensure session exists AND user is approved by the admin
    if (!user || !user.approved) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = '/login';
        // Preserve original destination path to redirect back after login
        loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
        
        const response = NextResponse.redirect(loginUrl);
        if (sessionCookie && (!user || !user.approved)) {
            // Delete invalid or pending session cookie to avoid reload lockups
            response.cookies.delete('conversion_king_session');
        }
        return response;
    }

    return NextResponse.next();
}

export const config = {
    // Run middleware on all paths
    matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
