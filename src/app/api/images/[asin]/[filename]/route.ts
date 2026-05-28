import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(
    request: NextRequest,
    props: { params: Promise<{ asin: string; filename: string }> }
) {
    try {
        const { asin, filename } = await props.params;

        // Security: Prevent directory traversal
        const safeAsin = path.basename(asin);
        const safeFilename = path.basename(filename);

        const localPath = path.join(process.cwd(), 'public', 'generated', safeAsin, safeFilename);
        const tmpPath = path.join('/tmp', 'generated', safeAsin, safeFilename);

        let filePath = '';
        if (fs.existsSync(localPath)) {
            filePath = localPath;
        } else if (fs.existsSync(tmpPath)) {
            filePath = tmpPath;
        } else {
            return new NextResponse('Image not found', { status: 404 });
        }

        const fileBuffer = fs.readFileSync(filePath);
        
        // Detect MIME Type
        let mimeType = 'image/png';
        if (safeFilename.endsWith('.jpg') || safeFilename.endsWith('.jpeg')) {
            mimeType = 'image/jpeg';
        } else if (safeFilename.endsWith('.webp')) {
            mimeType = 'image/webp';
        } else if (safeFilename.endsWith('.svg')) {
            mimeType = 'image/svg+xml';
        }

        return new NextResponse(fileBuffer, {
            headers: {
                'Content-Type': mimeType,
                'Cache-Control': 'public, max-age=31536000, immutable'
            }
        });
    } catch (e: any) {
        console.error("[IMAGE SERVE ERROR]", e);
        return new NextResponse('Internal Server Error', { status: 500 });
    }
}
