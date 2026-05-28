import { NextResponse } from 'next/server';
import { VisionInterpreter } from '@/lib/VisionInterpreter';
import fs from 'fs';
import path from 'path';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { imageUrl } = body;

        if (!imageUrl) {
            return NextResponse.json({ error: "Image URL required" }, { status: 400 });
        }

        let processableUrl = imageUrl;

        // If it's a local file path (not base64/http), convert to Base64
        if (!imageUrl.startsWith('http') && !imageUrl.startsWith('data:')) {
            try {
                // Remove file:// prefix if present
                const cleanPath = imageUrl.replace('file://', '');

                if (fs.existsSync(cleanPath)) {
                    const fileBuffer = fs.readFileSync(cleanPath);
                    const mimeType = cleanPath.endsWith('.png') ? 'image/png' : 'image/jpeg';
                    const base64Data = fileBuffer.toString('base64');
                    processableUrl = `data:${mimeType};base64,${base64Data}`;
                } else {
                    console.error("File not found:", cleanPath);
                }
            } catch (fsError) {
                console.error("Failed to read local file:", fsError);
                // Continue, maybe it's accessible another way or will fail downstream
            }
        }

        const description = await VisionInterpreter.describeStyle(processableUrl);

        if (!description) {
            return NextResponse.json({ error: "Failed to analyze image" }, { status: 500 });
        }

        return NextResponse.json(description);

    } catch (error) {
        console.error("Error in describe-reference API:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
