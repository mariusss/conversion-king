import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
    try {
        // Authenticate session
        const sessionCookie = req.cookies.get('conversion_king_session')?.value;
        const secret = process.env.AUTH_SECRET || 'conversion-king-super-secret-key-12345';
        const user = await verifySession(sessionCookie, secret);

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const apiKey = process.env.KIE_API_KEY || '3d065dd32a1fac95c2ec29f2f74db9a5';
        
        const res = await fetch('https://api.kie.ai/api/v1/chat/credit', {
            headers: {
                'Authorization': `Bearer ${apiKey}`
            }
        });

        if (!res.ok) {
            throw new Error(`Failed to fetch Kie credits. Status: ${res.status}`);
        }

        const data = await res.json();
        
        if (data.code === 200 && typeof data.data === 'number') {
            // Divide by 1000 to display in USD equivalent (e.g. 5960 credits = $5.96)
            const remainingUsd = data.data / 1000;
            return NextResponse.json({
                success: true,
                credits: data.data,
                remaining: remainingUsd
            });
        } else {
            return NextResponse.json({ success: false, error: data.msg || "Invalid response structure" });
        }
    } catch (e: any) {
        console.error("Failed to query Kie balance:", e);
        return NextResponse.json({ success: false, error: e.message || "Failed to fetch credits" });
    }
}
