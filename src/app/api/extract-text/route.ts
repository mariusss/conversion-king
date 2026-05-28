import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
    try {
        // FALLBACK STRATEGY: Use OpenAI (GPT-4o) since Google Proxy is Image-Only and Direct Google is blocked.
        const apiKey = process.env.OPENAI_API_KEY;
        const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";

        if (!apiKey) {
            return NextResponse.json({ error: "Missing OPENAI_API_KEY" }, { status: 401 });
        }

        const body = await req.json();
        const { imageUrl, imageBase64, mimeType: inputMimeType } = body;

        console.log("[Extract Text] Request received (OpenAI). URL:", imageUrl ? "Yes" : "No", "Base64:", imageBase64 ? "Yes" : "No");

        if (!imageUrl && !imageBase64) {
            return NextResponse.json({ error: "Missing imageUrl or imageBase64" }, { status: 400 });
        }

        let base64Image = imageBase64;
        let mimeType = inputMimeType || 'image/jpeg';
        let debugInfo = { source: 'base64', size: base64Image ? base64Image.length : 0 };

        if (imageUrl) {
            // 1. Fetch the image
            let fetchUrl = imageUrl;
            if (imageUrl.startsWith('/')) {
                const host = req.headers.get('host');
                const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
                fetchUrl = `${protocol}://${host}${imageUrl}`;
                console.log("[Extract Text] Resolved relative URL to:", fetchUrl);
            }

            debugInfo.source = fetchUrl;

            const imageRes = await fetch(fetchUrl);
            if (!imageRes.ok) {
                console.error(`[Extract Text] Failed to fetch image: ${imageRes.status} ${imageRes.statusText}`);
                throw new Error(`Failed to fetch image: ${imageRes.statusText}`);
            }

            const arrayBuffer = await imageRes.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            base64Image = buffer.toString('base64');
            mimeType = imageRes.headers.get('content-type') || 'image/jpeg';
            debugInfo.size = buffer.length;
        }

        console.log(`[Extract Text] Processing Image for GPT-4o. Size: ${debugInfo.size} bytes. Mime: ${mimeType}`);

        // 2. Construct Payload for OpenAI
        const payload = {
            model: "gpt-4o",
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: "Extract all text visible in this image. Return ONLY the text, with no markdown formatting or commentary. If there is no text, return empty string." },
                        {
                            type: "image_url",
                            image_url: {
                                url: `data:${mimeType};base64,${base64Image}`
                            }
                        }
                    ]
                }
            ],
            max_tokens: 1000
        };

        // 3. Call OpenAI API
        console.log(`[Extract Text] Sending request to OpenAI: ${baseUrl}/chat/completions...`);

        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[Extract Text] OpenAI API Error ${response.status}:`, errorText);
            throw new Error(`OpenAI API Error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        // Parse OpenAI Response
        const content = data.choices?.[0]?.message?.content;
        let text = content ? content.trim() : "";

        // Common "No Text" Hallucinations from VLM
        const lower = text.toLowerCase().replace(/[^a-z]/g, '');
        if (lower === 'notext' || lower === 'none' || lower === 'notextfound' || lower === 'thereisnotextinthisimage' || text.length < 2) {
            console.log("[Extract Text] Filtered out trivial response:", text);
            text = "";
        }

        console.log("[Extract Text] Extraction result:", text ? `"${text.substring(0, 50)}..."` : "Empty string");

        return NextResponse.json({ text, debug: { ...debugInfo, mime: mimeType, model: "gpt-4o", provider: "OpenAI" } });

    } catch (error: any) {
        console.error("Text Extraction Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
