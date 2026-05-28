import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getProductData } from '@/lib/data';

// GET /api/products/[asin]
export async function GET(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;
    const data = await getProductData(asin);

    if (!data) {
        return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(data);
}

// DELETE /api/products/[asin]
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;

    const baseDir = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data";
    const filesToDelete = [
        path.join(baseDir, `${asin}.csv`),
        path.join(baseDir, `${asin}_meta.json`),
        path.join(baseDir, `${asin}_status.json`),
    ];

    try {
        filesToDelete.forEach(file => {
            if (fs.existsSync(file)) {
                fs.unlinkSync(file);
            }
        });
        return NextResponse.json({ success: true, message: `Deleted ${asin}` });
    } catch (error) {
        console.error("Delete error:", error);
        return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
    }
}
