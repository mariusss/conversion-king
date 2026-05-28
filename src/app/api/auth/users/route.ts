import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/auth';
import { getUsers, saveUsers, hashPassword } from '@/lib/userStore';

const SECRET = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';

async function authenticate(req: NextRequest) {
    const sessionCookie = req.cookies.get('conversion_king_session')?.value;
    return await verifySession(sessionCookie, SECRET);
}

export async function GET(req: NextRequest) {
    const currentUser = await authenticate(req);
    if (!currentUser || currentUser.role !== 'admin') {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const users = await getUsers();
    const sanitizedUsers = users.map(({ username, email, role, approved }) => ({
        username,
        email,
        role,
        approved
    }));

    return NextResponse.json({ users: sanitizedUsers });
}

export async function PUT(req: NextRequest) {
    const currentUser = await authenticate(req);
    if (!currentUser || currentUser.role !== 'admin') {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    try {
        const { username, approved, role } = await req.json();
        if (!username) {
            return NextResponse.json({ error: "Username is required" }, { status: 400 });
        }

        if (username.toLowerCase() === currentUser.username.toLowerCase()) {
            return NextResponse.json({ error: "You cannot change your own admin/approval status" }, { status: 400 });
        }

        const users = await getUsers();
        const userIndex = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());

        if (userIndex === -1) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        if (approved !== undefined) {
            users[userIndex].approved = approved;
        }
        if (role !== undefined) {
            users[userIndex].role = role;
        }

        await saveUsers(users);
        return NextResponse.json({ success: true, user: { username, approved: users[userIndex].approved, role: users[userIndex].role } });
    } catch (e: any) {
        return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    const currentUser = await authenticate(req);
    if (!currentUser || currentUser.role !== 'admin') {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const usernameToDelete = searchParams.get('username');

        if (!usernameToDelete) {
            return NextResponse.json({ error: "Username is required" }, { status: 400 });
        }

        if (usernameToDelete.toLowerCase() === currentUser.username.toLowerCase()) {
            return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
        }

        const users = await getUsers();
        const updatedUsers = users.filter(u => u.username.toLowerCase() !== usernameToDelete.toLowerCase());

        if (users.length === updatedUsers.length) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        await saveUsers(updatedUsers);
        return NextResponse.json({ success: true, message: "User deleted successfully" });
    } catch (e: any) {
        return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const currentUser = await authenticate(req);
    if (!currentUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { action, currentPassword, newPassword } = body;

        if (action === 'change-password') {
            if (!currentPassword || !newPassword) {
                return NextResponse.json({ error: "Current and new passwords are required" }, { status: 400 });
            }

            if (newPassword.length < 6) {
                return NextResponse.json({ error: "New password must be at least 6 characters" }, { status: 400 });
            }

            const users = await getUsers();
            const userIndex = users.findIndex(u => u.username.toLowerCase() === currentUser.username.toLowerCase());

            if (userIndex === -1) {
                return NextResponse.json({ error: "User not found" }, { status: 404 });
            }

            const currentHash = await hashPassword(currentPassword);
            if (currentHash !== users[userIndex].passwordHash) {
                return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
            }

            users[userIndex].passwordHash = await hashPassword(newPassword);
            await saveUsers(users);

            return NextResponse.json({ success: true, message: "Password updated successfully" });
        }

        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
    }
}
