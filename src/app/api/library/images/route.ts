import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const asin = searchParams.get('asin');

        if (!asin) {
            return NextResponse.json({ error: 'ASIN is required' }, { status: 400 });
        }

        const safeAsin = path.basename(asin);

        const localImagesDir = path.join(process.cwd(), 'public', 'generated', safeAsin);
        const tmpImagesDir = path.join('/tmp', 'generated', safeAsin);

        const fileMap = new Map<string, any>();

        const readDir = (dirPath: string) => {
            if (!fs.existsSync(dirPath)) return;

            const files = fs.readdirSync(dirPath);
            for (const file of files) {
                if (!/\.(png|jpg|jpeg)$/i.test(file)) continue;

                const filePath = path.join(dirPath, file);
                const stat = fs.statSync(filePath);

                // Try to read metadata
                let meta: any = {};
                try {
                    const metaPath = filePath.replace(/\.(png|jpg|jpeg)$/i, '.json');
                    if (fs.existsSync(metaPath)) {
                        const metaContent = fs.readFileSync(metaPath, 'utf-8');
                        meta = JSON.parse(metaContent);
                    }
                } catch (e) {
                    console.warn(`Failed to read metadata for ${file}`, e);
                }

                if (!fileMap.has(file)) {
                    fileMap.set(file, {
                        url: `/api/images/${safeAsin}/${file}`,
                        originalUrl: `/api/images/${safeAsin}/${file}`,
                        title: meta.title || 'Generated Image',
                        prompt: meta.prompt || '',
                        aspectRatio: meta.aspectRatio || '1:1',
                        resolution: meta.resolution || '4K',
                        createdAt: stat.birthtime,
                        slotId: meta.slotId || null // CRITICAL for mapping back to slots
                    });
                }
            }
        };

        readDir(localImagesDir);
        readDir(tmpImagesDir);

        const images = Array.from(fileMap.values())
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return NextResponse.json({ images });

    } catch (error: any) {
        console.error('[LIBRARY] Error fetching images:', error);
        return NextResponse.json({ error: 'Failed to fetch images' }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    try {
        const body = await request.json();
        const { imageUrl } = body;

        if (!imageUrl || typeof imageUrl !== 'string') {
            return NextResponse.json(
                { error: 'Image URL is required' },
                { status: 400 }
            );
        }

        let asin = '';
        let filename = '';

        if (imageUrl.startsWith('/generated/')) {
            const parts = imageUrl.replace(/^\/generated\//, '').split('/');
            asin = parts[0];
            filename = parts[1];
        } else if (imageUrl.startsWith('/api/images/')) {
            const parts = imageUrl.replace(/^\/api\/images\//, '').split('/');
            asin = parts[0];
            filename = parts[1];
        }

        if (!asin || !filename) {
            return NextResponse.json(
                { error: 'Invalid image path format' },
                { status: 400 }
            );
        }

        // Security: Prevent directory traversal
        const safeAsin = path.basename(asin);
        const safeFilename = path.basename(filename);

        const localFilePath = path.join(process.cwd(), 'public', 'generated', safeAsin, safeFilename);
        const tmpFilePath = path.join('/tmp', 'generated', safeAsin, safeFilename);

        let deletedAny = false;

        const deleteFileAndMeta = (filePath: string) => {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                deletedAny = true;
                console.log(`[DELETE] Successfully deleted image: ${filePath}`);
            }
            try {
                const metaPath = filePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.json');
                if (fs.existsSync(metaPath)) {
                    fs.unlinkSync(metaPath);
                    console.log(`[DELETE] Successfully deleted metadata: ${metaPath}`);
                }
            } catch (err) {
                console.warn(`[DELETE] Failed to delete metadata for ${filePath}:`, err);
            }
        };

        deleteFileAndMeta(localFilePath);
        deleteFileAndMeta(tmpFilePath);

        if (!deletedAny) {
            console.warn(`[DELETE] Image not found on local or tmp: ${safeFilename}`);
        }

        return NextResponse.json({ success: true, message: 'Image deleted' });

    } catch (error: any) {
        console.error('[DELETE] Error deleting image:', error);
        return NextResponse.json(
            { error: `Failed to delete image: ${error.message}` },
            { status: 500 }
        );
    }
}
