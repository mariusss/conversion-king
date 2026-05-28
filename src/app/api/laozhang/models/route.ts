import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
    try {
        // Authenticate the request
        const sessionCookie = req.cookies.get('conversion_king_session')?.value;
        const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
        const user = await verifySession(sessionCookie, secret);

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const apiKey = process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ success: false, error: "Missing API Key" });
        }

        const baseUrl = process.env.GOOGLE_BASE_URL || 'https://api.laozhang.ai/v1';

        // Fetch models list from LaoZhang AI
        const res = await fetch(`${baseUrl}/models`, {
            headers: {
                'Authorization': `Bearer ${apiKey}`
            }
        });

        if (!res.ok) {
            throw new Error(`Failed to fetch models list. Status: ${res.status}`);
        }

        const data = await res.json();
        const availableModelIds = (data.data || []).map((m: any) => m.id);

        return NextResponse.json({
            success: true,
            models: availableModelIds
        });
    } catch (e: any) {
        console.error("Failed to query LaoZhang models:", e);
        return NextResponse.json({ success: false, error: e.message || "Failed to fetch models list" });
    }
}
