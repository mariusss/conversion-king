import { NextRequest, NextResponse } from 'next/server';
import { getUsers, saveUsers, hashPassword, User } from '@/lib/userStore';
import { signSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
    try {
        const { username, email, password } = await req.json();

        if (!username || !email || !password) {
            return NextResponse.json({ error: "All fields are required" }, { status: 400 });
        }

        const cleanUsername = username.trim().toLowerCase();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanUsername.length < 3) {
            return NextResponse.json({ error: "Username must be at least 3 characters" }, { status: 400 });
        }

        if (password.length < 6) {
            return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
        }

        const users = await getUsers();

        // Check uniqueness
        const nameExists = users.some(u => u.username.toLowerCase() === cleanUsername);
        if (nameExists) {
            return NextResponse.json({ error: "Username already exists" }, { status: 400 });
        }

        const emailExists = users.some(u => u.email.toLowerCase() === cleanEmail);
        if (emailExists) {
            return NextResponse.json({ error: "Email already exists" }, { status: 400 });
        }

        const passwordHash = await hashPassword(password);

        // First user registered becomes Admin & Approved automatically
        const isFirstUser = users.length === 0;
        const role = isFirstUser ? 'admin' : 'user';
        const approved = isFirstUser; // Approved if admin, else pending

        const newUser: User = {
            username: cleanUsername,
            email: cleanEmail,
            passwordHash,
            role,
            approved
        };

        users.push(newUser);
        await saveUsers(users);

        const response = NextResponse.json({
            success: true,
            approved,
            message: approved 
                ? "Admin account created successfully" 
                : "Account created successfully. Pending admin approval."
        });

        // Automatically log in if approved
        if (approved) {
            const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
            const sessionValue = await signSession({
                username: newUser.username,
                email: newUser.email,
                role: newUser.role,
                approved: newUser.approved
            }, secret);

            response.cookies.set('conversion_king_session', sessionValue, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: 60 * 60 * 24 * 7, // 7 days
                path: '/'
            });
        }

        return response;
    } catch (e: any) {
        console.error('[Registration API] Error:', e);
        return NextResponse.json({ error: "Registration failed" }, { status: 500 });
    }
}
