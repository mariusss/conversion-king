import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

/**
 * Magic Edit API Route
 * 
 * Performs in-painting edits using Gemini 3 Pro Image (Nano Banana Pro)
 * Takes an image, a mask, and editing instructions.
 */
export async function POST(req: NextRequest) {
    try {
        const apiKey = process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: "Missing API Key" }, { status: 401 });
        }

        const body = await req.json();
        const { imageUrl, maskImage, instruction, imageSize = "4K", aspectRatio = "1:1" } = body;

        console.log("[Magic Edit] Received request for:", imageUrl);

        if (!imageUrl || !instruction) {
            return NextResponse.json(
                { error: "Missing required fields: imageUrl or instruction" },
                { status: 400 }
            );
        }

        console.log("[Magic Edit] Starting edit with instruction:", instruction);

        // Convert the imageUrl to base64 if it's a local file path
        let mainImageBase64 = imageUrl;
        let mainMimeType = "image/png"; // Default

        if (imageUrl.startsWith('/api/images/') || imageUrl.startsWith('/generated/') || imageUrl.startsWith('/')) {
            try {
                const fs = await import('fs');
                const path = await import('path');

                let filePath = '';
                if (imageUrl.startsWith('/api/images/')) {
                    const parts = imageUrl.replace(/^\/api\/images\//, '').split('/');
                    const asin = parts[0];
                    const filename = parts[1];
                    const localPath = path.join(process.cwd(), 'public', 'generated', asin, filename);
                    const tmpPath = path.join('/tmp', 'generated', asin, filename);
                    if (fs.existsSync(localPath)) {
                        filePath = localPath;
                    } else if (fs.existsSync(tmpPath)) {
                        filePath = tmpPath;
                    }
                } else {
                    filePath = path.join(process.cwd(), 'public', imageUrl);
                }

                if (filePath && fs.existsSync(filePath)) {
                    const buffer = fs.readFileSync(filePath);
                    const ext = path.extname(filePath).toLowerCase();

                    // Specific mime type detection
                    if (ext === '.jpg' || ext === '.jpeg') mainMimeType = "image/jpeg";
                    else if (ext === '.webp') mainMimeType = "image/webp";
                    else if (ext === '.png') mainMimeType = "image/png";

                    mainImageBase64 = `data:${mainMimeType};base64,${buffer.toString('base64')}`;
                    console.log("[Magic Edit] Loaded image from:", filePath, "MIME:", mainMimeType);
                } else {
                    console.error("[Magic Edit] File not found:", filePath || imageUrl);
                    return NextResponse.json(
                        { error: "Source image file not found on server" },
                        { status: 404 }
                    );
                }
            } catch (e) {
                console.error('[Magic Edit] Failed to load local image:', e);
                return NextResponse.json(
                    { error: "Failed to load the source image from disk" },
                    { status: 500 }
                );
            }
        } else if (imageUrl.startsWith('http')) {
            // Fetch remote image and convert to base64
            try {
                const response = await fetch(imageUrl);
                if (!response.ok) {
                    throw new Error(`Failed to fetch image: ${response.statusText}`);
                }
                const contentType = response.headers.get('content-type');
                if (contentType) mainMimeType = contentType;

                const buffer = await response.arrayBuffer();
                mainImageBase64 = `data:${mainMimeType};base64,${Buffer.from(buffer).toString('base64')}`;
                console.log("[Magic Edit] Fetched remote image", mainMimeType);
            } catch (e) {
                console.error('[Magic Edit] Failed to fetch remote image:', e);
                return NextResponse.json(
                    { error: "Failed to fetch the source image from URL" },
                    { status: 500 }
                );
            }
        } else if (imageUrl.startsWith('data:')) {
            // Handle direct base64 input if passed
            mainImageBase64 = imageUrl;
            const match = imageUrl.match(/^data:(image\/[a-zA-Z]+);base64,/);
            if (match) {
                mainMimeType = match[1];
                console.log("[Magic Edit] Used provided base64 image", mainMimeType);
            }
        }

        // Build multimodal content parts
        const parts: any[] = [];

        // Helper to add image with context label
        const addImageReference = (b64AndMime: string, contextLabel: string) => {
            try {
                const match = b64AndMime.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
                if (match) {
                    const mimeType = match[1];
                    const data = match[2];

                    parts.push({ text: `\n${contextLabel}\n` });
                    parts.push({
                        inlineData: {
                            mimeType: mimeType,
                            data: data
                        }
                    });
                    console.log(`[Magic Edit] Attached image with label: ${contextLabel.substring(0, 50)}...`);
                }
            } catch (e) {
                console.error(`[Magic Edit] Failed to attach image:`, e);
            }
        };

        // CRITICAL: Research shows reference anchoring is strongest at the START
        // Add PRIMARY reference image FIRST with maximum grounding strength
        parts.push({
            text: `🔒 PRIMARY SOURCE IMAGE - ABSOLUTE IMMUTABLE REFERENCE 🔒\n\nThis image shows the ONLY valid product that you are allowed to work with.\nYou MUST preserve this exact product's identity in your output.\nDO NOT generate a different product. DO NOT replace this product with another.\n\nYour task is to EDIT this specific product, NOT to generate a new product that matches the description.`
        });

        // Extract raw base64 data without prefix for direct inlineData
        const rawBase64 = mainImageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');

        parts.push({
            inlineData: {
                mimeType: mainMimeType,
                data: rawBase64
            }
        });

        // Conditionally add the mask if provided
        if (maskImage) {
            addImageReference(
                maskImage,
                "[EDITING MASK - FUNCTIONAL GUIDE]\nWHITE pixels = areas to MODIFY/EDIT\nBLACK pixels = areas to PRESERVE EXACTLY\nThis mask is a technical guide only - do NOT render it visible in the output."
            );
        }

        // REPETITION TECHNIQUE: Add reference image AGAIN for stronger grounding
        // Research shows multiple references increase fidelity
        parts.push({
            text: `\n[REFERENCE REINFORCEMENT - This is the same product you must preserve]`
        });
        parts.push({
            inlineData: {
                mimeType: mainMimeType,
                data: rawBase64
            }
        });

        // Build the editing instruction
        let editPrompt: string;

        if (maskImage) {
            // Masked editing: precise in-painting with anti-hallucination constraints
            editPrompt = `═══════════════════════════════════════════════════════════════
📋 EDITING TASK: PRECISION IN-PAINTING (MASKED MODE)
═══════════════════════════════════════════════════════════════

🔒 PRESERVATION REQUIREMENTS (ABSOLUTE - CANNOT BE CHANGED):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
You are looking at a specific product in the reference images above.

WHAT YOU MUST PRESERVE (IDENTITY ONLY, NOT ALL PROPERTIES):
✓ Product TYPE: water bottle must stay water bottle, NOT become cologne
✓ Product BRAND: logos, brand name must stay the same
✓ Core product CATEGORY: don't change what kind of object this is

WHAT YOU CAN FREELY CHANGE (these are NOT part of identity):
✓ Size, scale, proportions (make bigger, smaller, taller, wider - ALL ALLOWED)
✓ Shape modifications (round → square, adding curves, etc. - ALL ALLOWED)
✓ Colors, textures, materials in MASKED areas
✓ Backgrounds, props, accessories
✓ Position, orientation, perspective

⚠️ UNACCEPTABLE OUTPUTS (THESE ARE HALLUCINATIONS):
✗ Changing the product category (e.g., water bottle → cologne bottle)
✗ Changing the brand (MIGHTY VESSEL → different brand)
✗ Replacing the product with a completely different object

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✏️ EDITING INSTRUCTIONS (Apply ONLY to WHITE mask areas with CONFIDENCE):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
User's Edit Request: "${instruction}"

🎯 EDITING CONFIDENCE: Be BOLD with your edits!
- If user says "make bigger", significantly increase the size
- If user says "change color", make a dramatic color change
- If user says "make square", actually make it square, not slightly less round
- DON'T be timid - execute the edit fully and confidently

Your Task:
1. Identify the WHITE masked areas - these are the ONLY areas you can modify
2. Apply the user's edit instruction BOLDLY to those specific areas
3. Keep EVERYTHING in BLACK masked areas completely unchanged
4. Ensure seamless, natural blending at the boundaries

Technical Quality:
- 4K resolution, commercial-grade product photography
- Match the lighting and color grading of the original exactly
- Hyper-realistic, photographic quality
- Sharp focus throughout
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
        } else {
            // Text-only editing: intelligent object identification with strict product preservation
            editPrompt = `═══════════════════════════════════════════════════════════════
📋 EDITING TASK: INTELLIGENT EDITING (TEXT-ONLY MODE)
═══════════════════════════════════════════════════════════════

🔒 PRESERVATION REQUIREMENTS (IDENTITY ONLY, NOT ALL PROPERTIES):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
You are looking at a specific product in the reference images above.

THE CORE PRODUCT IDENTITY IS IMMUTABLE:
✓ Product TYPE/CATEGORY: water bottle must stay water bottle, NOT become cologne
✓ Brand identity: logos and brand names must be preserved
✓ Recognizability: the product must remain recognizable as the SAME product

WHAT YOU CAN (AND SHOULD) FREELY CHANGE:
✓ SIZE & SCALE: making things bigger, smaller, zoomed in/out - FULLY ALLOWED
✓ SHAPE: round → square, adding angles, curves - FULLY ALLOWED  
✓ PROPORTIONS: taller, wider, stretched - FULLY ALLOWED
✓ COLORS & MATERIALS: any color, texture, material changes - FULLY ALLOWED
✓ BACKGROUND: completely replace, change, remove - FULLY ALLOWED
✓ PROPS & ACCESSORIES: add, remove, modify - FULLY ALLOWED
✓ POSITION & ANGLE: reposition, rotate, perspective - FULLY ALLOWED

⚠️ CRITICAL WARNING - THESE ARE HALLUCINATIONS (FORBIDDEN):
✗ Changing product category (water bottle → perfume bottle, water bottle → coffee mug)
✗ Changing the brand (MIGHTY VESSEL → different brand)
✗ Replacing the specific product model with a different product entirely

Think of IDENTITY vs PROPERTIES:
- IDENTITY = what it IS (a MIGHTY VESSEL water bottle)
- PROPERTIES = how it looks (size, shape, color, position)
- You must preserve IDENTITY, but you have FULL FREEDOM to change PROPERTIES

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✏️ EDITING INSTRUCTIONS - EXECUTE BOLDLY:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
User's Edit Request: "${instruction}"

🎯 EDITING CONFIDENCE: Be BOLD and execute edits FULLY!
Don't make timid, barely-visible changes. Execute the user's intent completely:

Examples of CORRECT, CONFIDENT execution:
- "make bigger" → Scale up by 50-100%, fill more of the frame SIGNIFICANTLY
- "change background to blue" → Replace entire background with vibrant blue
- "make square" → Actually make it square-shaped, not just slightly less round
- "remove the lemons" → Completely remove all lemons, fill space naturally
- "add shadow" → Add a clear, visible shadow

Examples of INCORRECT, TIMID execution:
- "make bigger" → Only 5% size increase (TOO TIMID!)
- "change background" → Only slightly tinted background (TOO TIMID!)
- "make square" → Only rounded corners slightly (TOO TIMID!)

Your Task:
1. Analyze the reference images to understand the CURRENT product state
2. Intelligently determine what needs to change based on the instruction
3. Apply that change BOLDLY and COMPLETELY while preserving product identity
4. Ensure the result shows a dramatic, clear fulfillment of the user's request

Technical Quality:
- 4K resolution, commercial-grade product photography
- Match the lighting and color grading style of the original
- Hyper-realistic, photographic quality
- Natural and professional editing
- Dramatic but believable transformations
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
        }

        parts.push({ text: `\n[EDITING INSTRUCTION]:\n${editPrompt}` });

        // Call Gemini API
        const baseUrl = process.env.GOOGLE_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";
        const targetModel = "gemini-3.1-flash-image-preview";

        const payload = {
            contents: [{ parts: parts }],
            generationConfig: {
                responseModalities: ["IMAGE"],
                imageConfig: {
                    aspectRatio: aspectRatio,
                    imageSize: imageSize === '4K' ? "4K" : "2K"
                }
            }
        };

        console.log(`[Magic Edit] Calling Gemini model ${targetModel} with ${parts.length} parts`);

        const url = `${baseUrl}/models/${targetModel}:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[Magic Edit] Gemini API Error Details:', errorText);

            // Try to parse JSON error if possible
            let errorDetails = errorText;
            try {
                const errorJson = JSON.parse(errorText);
                errorDetails = errorJson.error?.message || errorText;
            } catch (e) { }

            return NextResponse.json(
                {
                    error: `Gemini API Error: ${response.status}`,
                    details: errorDetails
                },
                { status: response.status }
            );
        }

        const data = await response.json();

        // Parse response
        const candidate = data.candidates?.[0];
        if (!candidate) {
            console.error('[Magic Edit] No candidate in response', data);
            return NextResponse.json(
                { error: "No result from AI model" },
                { status: 500 }
            );
        }

        const imagePart = candidate.content?.parts?.find((p: any) => p.inlineData);
        if (!imagePart) {
            console.error('[Magic Edit] No image in response parts', candidate.content?.parts);
            return NextResponse.json(
                { error: "No image generated" },
                { status: 500 }
            );
        }

        const b64 = imagePart.inlineData.data;

        // Save to disk
        try {
            const fs = await import('fs');
            const path = await import('path');

            const localUploadDir = path.join(process.cwd(), 'public', 'generated', 'edits');
            const tmpUploadDir = path.join('/tmp', 'generated', 'edits');

            const fileName = `edit-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
            let successWrite = false;
            let finalUrl = '';

            const metaData = {
                instruction: instruction,
                originalImage: imageUrl,
                editMode: maskImage ? "masked" : "text-only",
                createdAt: new Date().toISOString(),
                model: targetModel,
                resolution: imageSize,
                antiHallucinationStrategy: "v2-reference-repetition"
            };

            // 1. Try local write
            try {
                if (!fs.existsSync(localUploadDir)) {
                    fs.mkdirSync(localUploadDir, { recursive: true });
                }
                const filePath = path.join(localUploadDir, fileName);
                fs.writeFileSync(filePath, Buffer.from(b64, 'base64'));
                const metaPath = filePath.replace('.png', '.json');
                fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2));
                successWrite = true;
                finalUrl = `/api/images/edits/${fileName}`;
                console.log('[Magic Edit] Success! Saved locally to:', filePath);
            } catch (localErr: any) {
                console.warn("[Magic Edit] Local write failed, falling back to /tmp storage:", localErr.message);
            }

            // 2. Try tmp write
            if (!successWrite) {
                try {
                    if (!fs.existsSync(tmpUploadDir)) {
                        fs.mkdirSync(tmpUploadDir, { recursive: true });
                    }
                    const filePath = path.join(tmpUploadDir, fileName);
                    fs.writeFileSync(filePath, Buffer.from(b64, 'base64'));
                    const metaPath = filePath.replace('.png', '.json');
                    fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2));
                    successWrite = true;
                    finalUrl = `/api/images/edits/${fileName}`;
                    console.log('[Magic Edit] Success! Saved to /tmp storage:', filePath);
                } catch (tmpErr: any) {
                    console.error("[Magic Edit] Fallback /tmp storage write failed:", tmpErr);
                    throw new Error(`Write failed both locally and in /tmp: ${tmpErr.message}`);
                }
            }

            return NextResponse.json({
                success: true,
                imageUrl: finalUrl,
                promptUsed: instruction
            });

        } catch (saveError: any) {
            console.error('[Magic Edit] Failed to save:', saveError);
            // Return base64 as final fallback
            return NextResponse.json({
                success: true,
                imageUrl: `data:image/png;base64,${b64}`,
                promptUsed: instruction
            });
        }

    } catch (error: any) {
        console.error('[Magic Edit] Error:', error);
        return NextResponse.json(
            { error: error.message || "Magic Edit failed" },
            { status: 500 }
        );
    }
}
