import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getCanvasFilePath } from '@/lib/canvasStore';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { searchParams } = new URL(req.url);
        const asin = searchParams.get('asin') || 'global';

        if (!id) {
            return NextResponse.json({ error: "Missing ID" }, { status: 400 });
        }

        const filePath = getCanvasFilePath(asin, id);

        if (!fs.existsSync(filePath)) {
            return NextResponse.json({ error: "Canvas not found" }, { status: 404 });
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        return NextResponse.json(data);
    } catch (e: any) {
        console.error("[CANVAS API] Get Error:", e);
        return NextResponse.json({ error: "Failed to load canvas" }, { status: 500 });
    }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await req.json();
        const { nodes, edges, title, thumbnailUrl: bodyThumbnailUrl } = body;
        const asin = body.asin || 'global';

        if (!id) {
            return NextResponse.json({ error: "Missing ID" }, { status: 400 });
        }

        const filePath = getCanvasFilePath(asin, id);

        let existingData = {};
        if (fs.existsSync(filePath)) {
            existingData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        }

        let thumbnailUrl = bodyThumbnailUrl || (existingData as any).thumbnailUrl || null;
        if (!thumbnailUrl && nodes && Array.isArray(nodes)) {
            const genNodesWithImage = nodes.filter((n: any) => n.type === 'generationNode' && n.data?.resultUrl);
            if (genNodesWithImage.length > 0) {
                thumbnailUrl = genNodesWithImage[genNodesWithImage.length - 1].data.resultUrl;
            }
        }

        const updatedData = {
            ...existingData,
            id,
            asin,
            title: title || (existingData as any).title || "Untitled Canvas",
            updatedAt: new Date().toISOString(),
            thumbnailUrl,
            nodes: nodes || (existingData as any).nodes || [],
            edges: edges || (existingData as any).edges || []
        };

        fs.writeFileSync(filePath, JSON.stringify(updatedData, null, 2));

        return NextResponse.json({ success: true, updatedAt: updatedData.updatedAt });
    } catch (e: any) {
        console.error("[CANVAS API] Update Error:", e);
        return NextResponse.json({ error: "Failed to save canvas" }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { searchParams } = new URL(req.url);
        const asin = searchParams.get('asin') || 'global';

        if (!id) {
            return NextResponse.json({ error: "Missing ID" }, { status: 400 });
        }

        const filePath = getCanvasFilePath(asin, id);

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            return NextResponse.json({ success: true });
        } else {
            return NextResponse.json({ error: "Canvas not found" }, { status: 404 });
        }
    } catch (e: any) {
        console.error("[CANVAS API] Delete Error:", e);
        return NextResponse.json({ error: "Failed to delete canvas" }, { status: 500 });
    }
}
