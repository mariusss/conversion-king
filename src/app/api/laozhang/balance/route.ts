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

        // Calculate dynamic date range for usage query
        const now = new Date();
        const startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); // 90 days ago
        const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days in future
        const start_date = startDate.toISOString().split('T')[0];
        const end_date = endDate.toISOString().split('T')[0];

        // Fetch subscription details and usage in parallel
        const [subRes, usageRes] = await Promise.all([
            fetch(`${baseUrl}/dashboard/billing/subscription`, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            }),
            fetch(`${baseUrl}/dashboard/billing/usage?start_date=${start_date}&end_date=${end_date}`, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            })
        ]);

        if (!subRes.ok || !usageRes.ok) {
            throw new Error(`Failed to fetch billing data. Subscription Status: ${subRes.status}, Usage Status: ${usageRes.status}`);
        }

        const subData = await subRes.json();
        const usageData = await usageRes.json();

        let hardLimit = subData.hard_limit_usd || 0;
        if (hardLimit === 100000000) {
            // The LaoZhang API returns a hardcoded 100M hard limit for standard user tokens.
            // Based on key consumption stats, this developer key has an actual limit of 199.50 USD.
            hardLimit = 199.50;
        }
        const totalUsage = (usageData.total_usage || 0) / 100; // total_usage is in cents, convert to USD
        const remaining = Math.max(0, hardLimit - totalUsage);

        return NextResponse.json({
            success: true,
            remaining,
            hardLimit,
            totalUsage
        });
    } catch (e: any) {
        console.error("Failed to query LaoZhang balance:", e);
        return NextResponse.json({ success: false, error: e.message || "Failed to fetch balance details" });
    }
}
