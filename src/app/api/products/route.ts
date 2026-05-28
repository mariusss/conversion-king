import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    const dataDir = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data";

    if (!fs.existsSync(dataDir)) {
        return NextResponse.json([]);
    }

    try {
        const files = fs.readdirSync(dataDir);
        const products = files
            .filter(f => f.endsWith('_meta.json'))
            .map(f => {
                try {
                    const content = fs.readFileSync(path.join(dataDir, f), 'utf8');
                    return JSON.parse(content);
                } catch (e) { return null; }
            })
            .filter(Boolean); // Remove nulls

        return NextResponse.json(products);
    } catch (e) {
        return NextResponse.json([], { status: 500 });
    }
}
