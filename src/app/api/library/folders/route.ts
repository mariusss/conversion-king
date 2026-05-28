import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getDeletedFolders } from '@/lib/deletedFoldersTracker';

export async function GET() {
    const generatedDir = path.join(process.cwd(), 'public', 'generated');
    const tmpGeneratedDir = path.join('/tmp', 'generated');

    try {
        const deletedFolders = getDeletedFolders();
        const folderMap = new Map<string, { asin: string; imageCount: number; lastModified: string; previewImage: string | null }>();

        const processDir = (baseDir: string) => {
            if (!fs.existsSync(baseDir)) return;

            const dirents = fs.readdirSync(baseDir, { withFileTypes: true });
            for (const dirent of dirents) {
                if (!dirent.isDirectory()) continue;
                if (dirent.name.startsWith('.')) continue;
                if (deletedFolders.includes(dirent.name)) continue;

                const asin = dirent.name;
                const folderPath = path.join(baseDir, asin);
                const files = fs.readdirSync(folderPath)
                    .filter(file => /\.(png|jpg|jpeg|webp)$/i.test(file));

                if (files.length === 0) continue;

                const stats = fs.statSync(folderPath);
                const mtime = stats.mtime.toISOString();
                
                // Construct preview URL using the dynamic image route
                const previewImage = `/api/images/${asin}/${files[0]}`;

                if (folderMap.has(asin)) {
                    const existing = folderMap.get(asin)!;
                    const combinedCount = existing.imageCount + files.length;
                    const moreRecentTime = new Date(mtime).getTime() > new Date(existing.lastModified).getTime() ? mtime : existing.lastModified;
                    const updatedPreview = new Date(mtime).getTime() > new Date(existing.lastModified).getTime() ? previewImage : existing.previewImage;

                    folderMap.set(asin, {
                        asin,
                        imageCount: combinedCount,
                        lastModified: moreRecentTime,
                        previewImage: updatedPreview
                    });
                } else {
                    folderMap.set(asin, {
                        asin,
                        imageCount: files.length,
                        lastModified: mtime,
                        previewImage
                    });
                }
            }
        };

        processDir(generatedDir);
        processDir(tmpGeneratedDir);

        const folders = Array.from(folderMap.values())
            .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());

        return NextResponse.json(folders);
    } catch (error) {
        console.error("Error listing library folders:", error);
        return NextResponse.json({ error: "Failed to list folders" }, { status: 500 });
    }
}
