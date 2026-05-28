import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    const statusFile = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data/auth_status.json";

    if (fs.existsSync(statusFile)) {
        return NextResponse.json({ connected: true });
    } else {
        return NextResponse.json({ connected: false });
    }
}
