import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;
    const safeAsin = path.basename(asin);

    const localImagesDir = path.join(process.cwd(), 'public', 'generated', safeAsin);
    const tmpImagesDir = path.join('/tmp', 'generated', safeAsin);

    try {
        const fileMap = new Map<string, any>();

        const readDir = (dirPath: string) => {
            if (!fs.existsSync(dirPath)) return;

            const rawFiles = fs.readdirSync(dirPath);
            for (const file of rawFiles) {
                if (!/\.(png|jpg|jpeg|webp)$/i.test(file)) continue;

                const filePath = path.join(dirPath, file);
                const stats = fs.statSync(filePath);

                // Try to read sidecar metadata
                let meta = {};
                try {
                    const metaPath = filePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.json');
                    if (fs.existsSync(metaPath)) {
                        const metaContent = fs.readFileSync(metaPath, 'utf-8');
                        meta = JSON.parse(metaContent);
                    }
                } catch (e) {
                    // Ignore metadata read errors
                }

                // Deduplicate by filename (keeping local if both exist)
                if (!fileMap.has(file)) {
                    fileMap.set(file, {
                        name: file,
                        // URL points to the dynamic image serving route
                        url: `/api/images/${safeAsin}/${file}`,
                        createdAt: stats.birthtime.toISOString(),
                        prompt: (meta as any).prompt,
                        aspectRatio: (meta as any).aspectRatio,
                        resolution: (meta as any).resolution,
                        style: (meta as any).style,
                        slotId: (meta as any).slotId,
                        variantId: (meta as any).variantId,
                        model: (meta as any).model
                    });
                }
            }
        };

        readDir(localImagesDir);
        readDir(tmpImagesDir);

        const files = Array.from(fileMap.values())
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return NextResponse.json(files);
    } catch (error) {
        console.error("Error listing images:", error);
        return NextResponse.json({ error: "Failed to list images" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');

    if (!filename) {
        return NextResponse.json({ error: "Filename required" }, { status: 400 });
    }

    const safeAsin = path.basename(asin);
    const safeFilename = path.basename(filename);

    const localImagesDir = path.join(process.cwd(), 'public', 'generated', safeAsin);
    const tmpImagesDir = path.join('/tmp', 'generated', safeAsin);

    const localFilePath = path.join(localImagesDir, safeFilename);
    const localMetaPath = localFilePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.json');

    const tmpFilePath = path.join(tmpImagesDir, safeFilename);
    const tmpMetaPath = tmpFilePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.json');

    try {
        if (fs.existsSync(localFilePath)) {
            fs.unlinkSync(localFilePath);
        }
        if (fs.existsSync(localMetaPath)) {
            fs.unlinkSync(localMetaPath);
        }
        if (fs.existsSync(tmpFilePath)) {
            fs.unlinkSync(tmpFilePath);
        }
        if (fs.existsSync(tmpMetaPath)) {
            fs.unlinkSync(tmpMetaPath);
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Delete failed:", error);
        return NextResponse.json({ error: "Failed to delete file" }, { status: 500 });
    }
}
