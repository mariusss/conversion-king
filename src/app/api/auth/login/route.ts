import { NextRequest, NextResponse } from 'next/server';
import { getUsers, hashPassword } from '@/lib/userStore';
import { signSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
    try {
        const { username, password } = await req.json();

        if (!username || !password) {
            return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
        }

        const cleanUsername = username.trim().toLowerCase();
        const users = await getUsers();

        // Check if user exists
        const user = users.find(u => u.username.toLowerCase() === cleanUsername);

        if (!user) {
            return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
        }

        // Compare password hash
        const inputHash = await hashPassword(password);
        if (inputHash !== user.passwordHash) {
            return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
        }

        // Enforce admin approval check
        if (!user.approved) {
            return NextResponse.json({ 
                error: "Your account is pending admin approval. Please contact Marius." 
            }, { status: 403 });
        }

        const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
        const sessionValue = await signSession({
            username: user.username,
            email: user.email,
            role: user.role,
            approved: user.approved
        }, secret);

        const response = NextResponse.json({ success: true });
        
        // Set the secure session cookie
        response.cookies.set('conversion_king_session', sessionValue, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 7, // 7 days
            path: '/'
        });

        return response;
    } catch (e: any) {
        console.error('[Login API] Error:', e);
        return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
    }
}
