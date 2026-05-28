import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        const sessionCookie = req.cookies.get('conversion_king_session')?.value;
        const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
        
        const user = await verifySession(sessionCookie, secret);

        if (user) {
            return NextResponse.json({ authenticated: true, user });
        }

        return NextResponse.json({ authenticated: false }, { status: 401 });
    } catch (e: any) {
        return NextResponse.json({ error: "Failed to fetch user state" }, { status: 500 });
    }
}
