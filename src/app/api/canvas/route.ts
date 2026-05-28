import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getCanvasDir, listCanvasFiles } from '@/lib/canvasStore';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const asin = searchParams.get('asin') || 'global';

        const filePaths = listCanvasFiles(asin);

        const files = filePaths
            .map(filePath => {
                try {
                    const f = path.basename(filePath);
                    const stats = fs.statSync(filePath);
                    const fileContent = fs.readFileSync(filePath, 'utf-8');
                    const data = JSON.parse(fileContent);

                    // Reconstruct a simplified metadata object for the gallery
                    return {
                        id: f.replace('.json', ''),
                        title: data.title || "Untitled Canvas",
                        updatedAt: stats.mtime.toISOString(),
                        thumbnailUrl: data.thumbnailUrl || null,
                        nodeCount: data.nodes?.length || 0
                    };
                } catch (e) {
                    console.warn(`Failed to parse canvas file:`, e);
                    return null;
                }
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()); // Newest first

        return NextResponse.json({ canvases: files });
    } catch (e: any) {
        console.error("[CANVAS API] List Error:", e);
        return NextResponse.json({ error: "Failed to list canvases" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const asin = body.asin || 'global';
        const title = body.title;

        const canvasId = `canvas_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const projectDir = getCanvasDir(asin);
        const filePath = path.join(projectDir, `${canvasId}.json`);

        // Create empty canvas schema
        const newCanvasData = {
            id: canvasId,
            asin,
            title: title || "New Canvas",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            thumbnailUrl: null,
            nodes: [],
            edges: []
        };

        fs.writeFileSync(filePath, JSON.stringify(newCanvasData, null, 2));

        return NextResponse.json({ success: true, canvasId, canvas: newCanvasData });
    } catch (e: any) {
        console.error("[CANVAS API] Create Error:", e);
        return NextResponse.json({ error: "Failed to create canvas" }, { status: 500 });
    }
}
