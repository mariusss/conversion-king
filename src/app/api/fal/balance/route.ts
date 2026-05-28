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

        const apiKey = process.env.FAL_KEY || '589dc03d-77fa-4a6f-9115-69c8abd638ae:8c68d608f201c26ed05b02e5ca72578d';
        
        // Fetch billing info from Fal.ai platform API
        const res = await fetch('https://api.fal.ai/v1/account/billing?expand=credits', {
            headers: {
                'Authorization': `Key ${apiKey}`
            }
        });

        if (res.status === 403) {
            // Key is valid for generation, but lacks admin/billing permissions
            return NextResponse.json({
                success: true,
                remaining: 999999,
                currency: 'USD',
                detail: "Active (Standard Key)"
            });
        }

        if (!res.ok) {
            try {
                const errData = await res.json();
                const errMsg = errData?.error?.message || '';
                const errType = errData?.error?.type || '';
                if (
                    res.status === 401 && 
                    (errMsg.includes('not permitted') || 
                     errMsg.includes('not authorized') || 
                     errMsg.includes('privilege') ||
                     errType === 'authorization_error' && !errMsg.includes('Invalid API key'))
                ) {
                    return NextResponse.json({
                        success: true,
                        remaining: 999999,
                        currency: 'USD',
                        detail: "Active (Standard Key)"
                    });
                }
            } catch (err) {
                // Ignore parse error, proceed to throw
            }
            throw new Error(`Failed to fetch Fal.ai billing. Status: ${res.status}`);
        }

        const data = await res.json();
        
        if (data.credits && typeof data.credits.current_balance === 'number') {
            return NextResponse.json({
                success: true,
                remaining: data.credits.current_balance,
                currency: data.credits.currency || 'USD',
                username: data.username
            });
        } else {
            return NextResponse.json({ success: false, error: "Invalid response structure from Fal.ai billing" });
        }
    } catch (e: any) {
        console.error("Failed to query Fal.ai balance:", e);
        return NextResponse.json({ success: false, error: e.message || "Failed to fetch Fal.ai balance" });
    }
}
