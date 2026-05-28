import { NextRequest, NextResponse } from "next/server";
const heicConvert = require('heic-convert');

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get('file');

        if (!file || !(file instanceof Blob)) {
            return NextResponse.json({ error: "No file uploaded or invalid file type" }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());

        const outputBuffer = await heicConvert({
            buffer: buffer, // the HEIC file buffer
            format: 'JPEG', // output format
            quality: 0.85   // the jpeg compression quality, between 0 and 1
        });

        const base64Str = outputBuffer.toString('base64');
        const dataUrl = `data:image/jpeg;base64,${base64Str}`;

        return NextResponse.json({ success: true, url: dataUrl });

    } catch (error: any) {
        console.error("[API] HEIC Conversion Error:", error);
        return NextResponse.json({ error: error?.message || "Internal Server Error" }, { status: 500 });
    }
}
