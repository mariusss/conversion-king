import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Next.js 15 Async Params
export async function GET(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;

    const statusFile = `/Users/mariusserban/.gemini/antigravity/scratch/shared_data/${asin}_status.json`;

    if (fs.existsSync(statusFile)) {
        try {
            const content = fs.readFileSync(statusFile, 'utf8');
            const data = JSON.parse(content);
            return NextResponse.json(data);
        } catch (e) {
            return NextResponse.json({ percent: 0, message: "Reading status...", status: "unknown" });
        }
    } else {
        // If file doesn't exist, assume not started or error
        return NextResponse.json({ percent: 0, message: "Waiting to start...", status: "idle" });
    }
}
