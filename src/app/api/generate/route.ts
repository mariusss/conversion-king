import { NextRequest, NextResponse } from 'next/server';
import { isDeleted } from '@/lib/deletedFoldersTracker';
import { DesignDirector } from '@/lib/DesignDirector';
import { PromptComposer } from '@/lib/PromptComposer';
import { ProductTruthEngine } from '@/lib/ProductTruthEngine';
import { MarketingRole, DesignRestraintLevel, ReferenceRule, GenerationStrategy, VisualOverlayText, ProductTruthStrategy } from '@/lib/types';

export const runtime = 'nodejs'; // Required for fs/disk access
export const maxDuration = 300; // Allow 5 minutes maximum for generating multiple 10s image batches

export async function POST(req: NextRequest) {
    try {
        const apiKey = process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: "Missing API Key" }, { status: 401 });
        }

        const body = await req.json();
        const {
            prompt: brief,
            productDescription,
            globalStyle,
            quantity = 1,
            aspectRatio = "1:1",
            resolution = "4K",
            quality = "best",
            asin,
            variantId,
            globalInstructions,
            aiModel = "gemini-3.1-flash-image-preview",
            provider = "laozhang"
        } = body;

        // Load variant attributes if variantId is provided
        let variantAttributes: Record<string, string> = {};
        if (asin && variantId) {
            try {
                const fs = await import('fs');
                const path = await import('path');
                const variantsPath = path.join(process.cwd(), 'public', 'generated', asin, 'variants.json');

                if (fs.existsSync(variantsPath)) {
                    const variantsData = JSON.parse(fs.readFileSync(variantsPath, 'utf-8'));
                    const variant = variantsData.variants.find((v: any) => v.id === variantId);
                    if (variant) {
                        variantAttributes = variant.attributes || {};
                    }
                }
            } catch (e) {
                console.warn('[API] Failed to load variant attributes:', e);
            }
        }

        // Inject variant attributes into product description
        let enhancedProductDescription = productDescription || "Product";
        if (Object.keys(variantAttributes).length > 0) {
            const attributeString = Object.entries(variantAttributes)
                .map(([key, value]) => value)
                .filter(Boolean)
                .join(', ');

            if (attributeString) {
                enhancedProductDescription = `${enhancedProductDescription} (${attributeString})`;
            }
        }

        console.log("GENERATING VIA:", process.env.GOOGLE_BASE_URL || "https://generativelanguage.googleapis.com/v1beta");
        const baseUrl = process.env.GOOGLE_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";

        // SELECTED MODEL
        const targetModel = aiModel;

        // HELPER: Exponential Backoff Retry with Timeout
        const fetchWithRetry = async (url: string, options: RequestInit, retries = 3, delay = 2000): Promise<Response> => {
            try {
                // Add 300s Timeout to prevent hanging on heavy proxy workloads
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 300000);

                let agent;
                try {
                    const { Agent } = require('undici');
                    agent = new Agent({ headersTimeout: 300000, connectTimeout: 300000, bodyTimeout: 300000 });
                } catch (err) {
                    console.warn('[API] Could not load undici agent, using default fetch timeout.');
                }

                const response = await fetch(url, {
                    ...options,
                    signal: controller.signal,
                    ...(agent ? { dispatcher: agent } : {})
                } as RequestInit & { dispatcher?: any });

                clearTimeout(timeoutId);

                if ((response.status === 429 || response.status === 503) && retries > 0) {
                    console.warn(`[API] Transient Error (${response.status}). Retrying in ${delay}ms... (${retries} attempts left)`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return fetchWithRetry(url, options, retries - 1, delay * 2);
                }
                return response;
            } catch (err: any) {
                if (err.name === 'AbortError') {
                    throw new Error("Generation Request Timed Out (300s)");
                }

                if (retries > 0) {
                    console.warn(`[API] Network Error. Retrying in ${delay}ms...`, err);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return fetchWithRetry(url, options, retries - 1, delay * 2);
                }
                throw err;
            }
        };

        // HELPER: Compress reference images for speed and token limits
        const compressImage = async (ref: ReferenceRule) => {
            try {
                let mimeType = 'image/jpeg';
                let data = '';

                if (ref.imageUrl.startsWith('data:')) {
                    const match = ref.imageUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
                    if (match) {
                        mimeType = match[1];
                        data = match[2];
                        try {
                            const sharp = require('sharp');
                            const compressedBuffer = await sharp(Buffer.from(data, 'base64'))
                                .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                                .jpeg({ quality: 85 })
                                .toBuffer();
                            data = compressedBuffer.toString('base64');
                            mimeType = 'image/jpeg';
                        } catch (e) {
                            console.warn('[API] Base64 compression failed, using original', e);
                        }
                    }
                } else if (ref.imageUrl.startsWith('/')) {
                    const fs = require('fs');
                    const path = require('path');
                    const publicDir = path.join(process.cwd(), 'public');
                    const filePath = path.join(publicDir, ref.imageUrl.split('?')[0]);
                    if (fs.existsSync(filePath)) {
                        const ext = path.extname(filePath).toLowerCase().replace('.', '');
                        if (ext === 'svg') {
                            mimeType = 'image/svg+xml';
                            data = fs.readFileSync(filePath).toString('base64');
                        } else {
                            const sharp = require('sharp');
                            const compressedBuffer = await sharp(filePath)
                                .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                                .jpeg({ quality: 85 })
                                .toBuffer();
                            mimeType = 'image/jpeg';
                            data = compressedBuffer.toString('base64');
                        }
                    }
                } else if (ref.imageUrl.startsWith('http')) {
                    const resp = await fetch(ref.imageUrl);
                    if (resp.ok) {
                        const buffer = await resp.arrayBuffer();
                        const sharp = require('sharp');
                        const compressedBuffer = await sharp(Buffer.from(buffer))
                            .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                            .jpeg({ quality: 85 })
                            .toBuffer();
                        data = compressedBuffer.toString('base64');
                        mimeType = 'image/jpeg';
                    }
                }

                return { mimeType, data };
            } catch (e) {
                console.error('[API] Compression failed:', e);
                return null;
            }
        };

        const debugLogs: string[] = [];
        debugLogs.push(`Config: URL=${baseUrl}, Key=${apiKey.substring(0, 5)}...`);

        let isEditMode = false; // Hoisted globally for attachImage scope
        let finalPrompt = "";
        const parts: any[] = [];

        // REFACTOR: Helper for Single Image Generation
        const generateSingleImage = async (index: number) => {
            finalPrompt = "";
            parts.length = 0; // clear parts per iteration
            const rawMode = body.mode;
            isEditMode = rawMode === 'EDIT';

            // --- SHARED: BUILD REFERENCE RULES ---
            // Construct this ALWAYS so we can attach images regardless of prompt source
            const activeReferences: ReferenceRule[] = [];

            const mainImagesList = Array.isArray(body.mainImages) ? body.mainImages : (body.mainImage ? [body.mainImage] : []);
            for (const img of mainImagesList) {
                if (img) activeReferences.push({ type: 'PRODUCT_GEOMETRY', imageUrl: img, isRequired: true, strength: 1.0 });
            }

            const styleImagesList = Array.isArray(body.visualStyleImages) ? body.visualStyleImages : (body.visualStyleImage ? [body.visualStyleImage] : []);
            for (const img of styleImagesList) {
                if (img) activeReferences.push({ type: 'BRAND_STYLE', imageUrl: img, isRequired: true, strength: 1.0 });
            }

            // Treat lighting references specifically to force the image generation model to mimic the global illumination
            const lightingImagesList = Array.isArray(body.lightingImages) ? body.lightingImages : (body.lightingImage ? [body.lightingImage] : []);
            for (const img of lightingImagesList) {
                if (img) activeReferences.push({ type: 'LIGHTING_REFERENCE', imageUrl: img, isRequired: true, strength: 1.0 });
            }

            const detailImagesList = Array.isArray(body.detailImages) ? body.detailImages : (body.detailImage ? [body.detailImage] : []);
            for (const img of detailImagesList) {
                if (img) activeReferences.push({ type: 'DETAIL_MACRO', imageUrl: img, isRequired: true, strength: 1.0 });
            }

            const textureImagesList = Array.isArray(body.textureImages) ? body.textureImages : (body.textureImage ? [body.textureImage] : []);
            for (const img of textureImagesList) {
                if (img) activeReferences.push({ type: 'DETAIL_MACRO', imageUrl: img, isRequired: true, strength: 0.9 });
            }

            // NEW: Support character reference images
            const characterImagesList = Array.isArray(body.characterImages) ? body.characterImages : [];
            for (const charImg of characterImagesList) {
                if (charImg && charImg.url) {
                    activeReferences.push({
                        type: 'CHARACTER_REFERENCE',
                        imageUrl: charImg.url,
                        isRequired: true,
                        strength: 1.0,
                        label: charImg.label || 'character'
                    });
                }
            }

            // Legacy fallbacks
            if (body.angleImage) activeReferences.push({ type: 'CAMERA_ANGLE', imageUrl: body.angleImage, isRequired: false, strength: 0.8 });
            if (body.scaleImage) activeReferences.push({ type: 'SCALE_REFERENCE', imageUrl: body.scaleImage, isRequired: true, strength: 1.0 });
            if (body.typographyImage) activeReferences.push({ type: 'TYPOGRAPHY', imageUrl: body.typographyImage, isRequired: true, strength: 1.0 });


            if (body.isFullPrompt && body.prompt) {
                finalPrompt = body.prompt;

                // CRITICAL FIX: Respect "Text Free" toggle even for manual prompts
                if (body.isTextFree) {
                    finalPrompt += `\n\n[OVERRIDE - TEXT FREE MODE]:\n- DO NOT RENDER ANY TEXT.\n- IGNORE ALL PREVIOUS "RENDER TEXT" INSTRUCTIONS.\n- REMOVE ALL HEADLINES, BADGES, AND CALLOUTS.\n- THE IMAGE MUST BE CLEAN.`;
                }
                // Note: We will attach the images below
            } else {
                // --- NEW ARCHITECTURE: DESIGN RESTRAINT & STRATEGY ---
                // 1. Determine Role & Mode
                const marketingRole: MarketingRole = body.marketingRole || 'DESIRE_AMPLIFIER';
                const restraintLevel: DesignRestraintLevel = body.restraintLevel || 'EDITORIAL'; // Default to Strict Editorial

                let modeStr: 'CATALOG' | 'LIFESTYLE' = (rawMode === 'CATALOG') ? 'CATALOG' : 'LIFESTYLE';

                // --- NEW: AUTO-DETECT COLOR SWAPS / REPLICAS ---
                // If the user types "make it pink" or "change the color to blue", we don't want a new Lifestyle scene.
                // We want a 1-to-1 edit of the provided reference image.
                const promptText = (body.localInstructions || brief || "").toLowerCase();
                const isColorSwapRequest = /make it (red|blue|green|yellow|pink|purple|orange|black|white|grey|gray|brown|cyan|magenta)/i.test(promptText) ||
                    /change (.*) to (red|blue|green|yellow|pink|purple|orange|black|white|grey|gray|brown|cyan|magenta)/i.test(promptText) ||
                    /color swap/i.test(promptText) ||
                    /recolor/i.test(promptText);

                const isExplicitEditKeyword = /^(refine|remove|fix|correct|modify|adjust|edit|change|relight)\b/i.test(promptText.trim()) ||
                    /\b(keep:|\ncorrect:|\nremove:)\b/i.test(promptText);

                if ((isColorSwapRequest || isExplicitEditKeyword) && !isEditMode) {
                    console.log("[API] Auto-detected Edit/Modification request. Forcing EDIT / REPLICA Mode.");
                    isEditMode = true; // Force into Edit path
                }

                if (isEditMode) {
                    const isRelightRequest = /relight|lighting|light/i.test(promptText) || activeReferences.some(r => r.type === 'LIGHTING_REFERENCE');

                    if (isRelightRequest) {
                        finalPrompt = `[PROFESSIONAL RELIGHTING MODE]
                        
You are an expert photography retoucher and AI image generator. Your task is to generate a NEW image that relights the "IMAGE TO BE MODIFIED".

CRITICAL INSTRUCTION:
${body.localInstructions || brief || "Modify the image as requested."}

1. GLOBAL LIGHTING TAKEOVER: You MUST completely abandon the original lighting, shadows, and color temperature of the input images. Adopt the new lighting instructed.
2. ALLOWED CHANGES: You are EXPECTED to change colors, contrast, highlights, and shadows to simulate the new light source.
3. PRESERVE LAYOUT: Generate a NEW image with the same general room layout, people, and objects. DO NOT return the original image data. You must create a new variation that successfully applies the new lighting constraints.`;
                    } else {
                        // Standard Edit / Content Swap
                        finalPrompt = `[STRICT REPLICA / EDIT MODE ONLY]
                    
CRITICAL NON-NEGOTIABLE RULE: 
You must retain the EXACT original image composition, background, people, poses, and product positioning. 
ONLY perform the following edit:
${body.localInstructions || brief || "Modify the image as requested."}

CRITICAL: Do NOT change the physical geometry or objects in the image. Do NOT hallucinate a new scene.
If there are hands, keep the hands exactly as they are. If there is a background, keep exactly the same items in it.
Maintain exact font style, color, perspective, shadows, and background texture where untouched.
Maintain exact original lighting where untouched.`;
                    }
                } else {
                    // 3. Construct Design Intent (The "Director")
                    // Auto-extract headline from canvas prompt if explicitly requested in quotes
                    let extractedHeadline = body.headline;
                    if (!extractedHeadline && body.localInstructions) {
                        const explicitTextMatch = body.localInstructions.match(/(?:text|say|says|title|headline|words).*?["']([^"']+)["']/i);
                        if (explicitTextMatch) {
                            extractedHeadline = explicitTextMatch[1];
                        } else {
                            const anyQuoteMatch = body.localInstructions.match(/["']([^"']+)["']/);
                            if (anyQuoteMatch) {
                                extractedHeadline = anyQuoteMatch[1];
                            }
                        }
                    }

                    // Allow "textFree" toggle to override the overlay text passed to Director
                    const overlayText: VisualOverlayText | undefined = body.isTextFree ? undefined : (body.overlayText || {
                        headline: extractedHeadline || undefined,
                        subheading: body.subheading || "",
                        callouts: body.callouts || [],
                        trust_badges: []
                    });

                    const designIntent = DesignDirector.createIntent(marketingRole, overlayText, restraintLevel);

                    // 3.5. Infer Product Truth (Physics Engine)
                    const productTruth = await ProductTruthEngine.infer(enhancedProductDescription.substring(0, 50), enhancedProductDescription);

                    // 4. Build Strategy Object
                    const strategy: ProductTruthStrategy = {
                        role: marketingRole,
                        mode: modeStr,
                        visualBrief: body.localInstructions || brief || "Product showcase", // Map specific tab prompt deeply into core instructions
                        activeReferences: activeReferences, // Use the shared one
                        designIntent: designIntent,
                        designRestraint: restraintLevel,
                        // Pass specific style overrides if present
                        styleDescription: body.styleDescription,
                        hasTypographyReference: !!body.typographyImage,
                        productTruth: productTruth,
                        productName: productTruth.name || "Product", // Manual fix for Type Error
                        globalInstructions: globalInstructions,
                        // NEW: 5-Layer Engine Configuration
                        layerConfig: {
                            productTruth: productTruth,
                            shotIntent: body.shotIntent || 'HERO_SHOWCASE',
                            layout: body.layoutPreset || 'AMAZON_GRID',
                            creativeMode: {
                                mode: body.creativeMode || 'CONVERSION_OPTIMIZED',
                                intensity: body.creativeIntensity || 80
                            },
                            styleDNA: {
                                strength: 100 // Default for now
                            }
                        }
                    };

                    // 5. Compose Final Prompt (The "Composer")
                    finalPrompt = PromptComposer.compose(strategy);
                }

                console.log(`[API] Generated Strategy: Role=${marketingRole}, Restraint=${restraintLevel}, Mode=${rawMode}, Length=${finalPrompt.length}`);
            }

            // --- SHARED: APPEND USER INSTRUCTIONS (Universal Override) ---
            // 7. Append Global Instructions - REMOVED (Handled by PromptComposer)
            // if (globalInstructions && globalInstructions.trim()) {
            //     finalPrompt += `\n\n[GLOBAL USER OVERRIDES]: ${globalInstructions.trim()}`;
            // }

            // 8. Append Local Instructions (Specific to this image)
            if (body.localInstructions && body.localInstructions.trim() && body.mode !== 'EDIT') {
                finalPrompt += `\n\n[LOCAL USER INSTRUCTIONS]: ${body.localInstructions.trim()}`;
            }

            // 9. Append Text-Free Rule (Hard Override)
            if (body.isTextFree) {
                finalPrompt += `\n\n[TEXT RULE]: ABSOLUTELY NO TEXT. NO LABELS. NO BADGES. PURE VISUALS ONLY.`;
            }

            // --- PAYLOAD CONSTRUCTION ---
            // physically attach the images. Valid for BOTH full-prompt and generated-strategy paths.

            // DEBUG: Log the final prompt payload specifically tracking text commands
            console.log("\n[API DEBUG] --- FINAL COMPOSER PROMPT START ---");
            console.log(finalPrompt);
            console.log("[API DEBUG] --- FINAL COMPOSER PROMPT END ---\n");

            // Helper to load image data
            const attachImage = async (ref: ReferenceRule) => {
                try {
                    const compressed = await compressImage(ref);
                    if (compressed && compressed.data) {
                        parts.push({ inlineData: { mimeType: compressed.mimeType, data: compressed.data } });
                        console.log(`[API] Attached Reference: ${ref.type} (Length: ${compressed.data.length})`);
                    }
                } catch (e) {
                    console.error(`[API] Failed to attach reference ${ref.type}:`, e);
                }
            };

            // A. Attach Images (Shared Logic)
            // CRITICAL: Gemini weights the first image in the prompt as the global prior.
            // For standard generations, Geometry must be first.
            // For RELIGHT operations, we MUST push the Lighting Reference first, otherwise Gemini will just copy the geometry's lighting!
            activeReferences.sort((a, b) => {
                const isRelight = isEditMode && activeReferences.some(r => r.type === 'LIGHTING_REFERENCE');
                if (isRelight) {
                    if (a.type === 'LIGHTING_REFERENCE') return -1;
                    if (b.type === 'LIGHTING_REFERENCE') return 1;
                    if (a.type === 'PRODUCT_GEOMETRY') return -1;
                    if (b.type === 'PRODUCT_GEOMETRY') return 1;
                } else {
                    if (a.type === 'PRODUCT_GEOMETRY') return -1;
                    if (b.type === 'PRODUCT_GEOMETRY') return 1;
                }
                return 0;
            });

            for (const ref of activeReferences) {
                await attachImage(ref);
            }

            // B. Attach Mask (Special Case for Edit)
            // BUGFIX: Await the attachImage hook so the image actually resolves before pushing the prompt 
            if (body.mode === 'EDIT' && body.maskImage) {
                await attachImage({ type: 'PRODUCT_GEOMETRY', imageUrl: body.maskImage, isRequired: true, strength: 1.0 });
            }

            // Append dynamic image mapping guide to help the model identify each attached image
            if (activeReferences.length > 0) {
                let mappingGuide = `\n\n[ATTACHED IMAGE REFERENCES MAPPING GUIDE & CASTING DIRECTIVES]:`;
                activeReferences.forEach((ref, idx) => {
                    const label = (ref as any).label || ref.type;
                    mappingGuide += `\n- Image ${idx + 1} (attached at position ${idx + 1}): This is a reference of type "${ref.type}" for "${label}".`;
                    
                    const labelLower = label.toLowerCase();
                    if (ref.type === 'CHARACTER_REFERENCE') {
                        if (labelLower.includes("doctor") || labelLower.includes("dentist")) {
                            mappingGuide += `\n  * Instruction: Draw the doctor/dentist in the scene looking exactly like the woman in Image ${idx + 1}. Match her face, hairstyle, facial features, age, and white coat exactly.`;
                        } else if (labelLower.includes("patient")) {
                            mappingGuide += `\n  * Instruction: Draw the patient in the scene looking exactly like the woman in Image ${idx + 1}. Match her face, skin tone, curly hair, and overall features exactly. If the patient is at home, match her home clothing from the reference; if she is outside of her house (e.g. at the dental office or outdoors), match her outdoor clothing from the reference.`;
                        }
                    } else if (ref.type === 'PRODUCT_GEOMETRY') {
                        if (labelLower.includes("brand") || labelLower.includes("logo")) {
                            mappingGuide += `\n  * Instruction: You MUST render the Ridgeway Dental logo and text exactly as shown in Image ${idx + 1}. Do not alter the letters, the stylization of the 'R', or the wording. Place it clearly on the wall or office sign as described in the prompt.`;
                        }
                    }
                });
                finalPrompt += mappingGuide;
            }

            // C. Attach Final Prompt (Always last)
            parts.push({ text: finalPrompt });

            // BUILD CONFIG
            // Map common aspect ratios to valid Gemini enum if needed, or just pass string if API allows flexible.
            // Docs say: "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"
            const validRatios = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];
            const safeAspectRatio = validRatios.includes(aspectRatio) ? aspectRatio : "1:1";

            const payload = {
                contents: [{ parts: parts }],
                generationConfig: {
                    responseModalities: ["IMAGE"],
                    imageConfig: {
                        aspectRatio: safeAspectRatio,
                        imageSize: resolution === '4K' ? "4K" : "2K",
                        quality: quality // 'low' | 'medium' | 'best'
                    }
                }
            };

            // Log the 'Edit' attempt specifically
            if (body.mode === 'EDIT') {
                console.log(`[API] EDIT Request - Mask Attached: ${!!body.maskImage}, Instruction: ${brief}`);
            } else {
                console.log(`[API] Launching Gen Request ${index + 1}/${quantity} [Model: ${targetModel}] [Parts: ${parts.length}]`);
            }

            const generateViaPrimary = async () => {
                let processedBaseUrl = baseUrl.replace(/\/$/, ""); // Remove trailing slash
                if (processedBaseUrl.endsWith('/v1')) {
                    processedBaseUrl = processedBaseUrl.replace(/\/v1$/, '/v1beta');
                }

                const url = `${processedBaseUrl}/models/${targetModel}:generateContent?key=${apiKey}`;

                try {
                    const fs = require('fs');
                    fs.writeFileSync('/tmp/gemini_payload_debug.json', JSON.stringify(payload, null, 2));
                } catch (e) {
                    console.error("Failed to write debug payload", e);
                }

                const response = await fetchWithRetry(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const txt = await response.text();
                    throw new Error(`API Error ${response.status}: ${txt}`);
                }

                const data = await response.json();
                const candidate = data.candidates?.[0];
                if (!candidate) throw new Error("No candidate returned from Google API");

                const imagePart = candidate.content?.parts?.find((p: any) => p.inlineData);
                if (!imagePart) throw new Error("No image inlineData found in Google API response");

                const b64 = imagePart.inlineData.data;

                return {
                    b64_json: b64,
                    url: null,
                    revised_prompt: finalPrompt,
                    usedPrompt: finalPrompt,
                    model: "GEMINI_3"
                };
            };

            const generateViaKie = async () => {
                const kieApiKey = process.env.KIE_API_KEY || '3d065dd32a1fac95c2ec29f2f74db9a5';
                const isImageToImage = activeReferences.length > 0 || (body.mode === 'EDIT' && body.maskImage);
                const kieModel = isImageToImage ? "gpt-image-2-image-to-image" : "gpt-image-2-text-to-image";
                
                console.log(`[API KIE.AI] Selected Model: ${kieModel}, References count: ${activeReferences.length}`);

                const inputPayload: any = {
                    prompt: finalPrompt,
                    aspect_ratio: aspectRatio || '1:1',
                    resolution: resolution || '4K'
                };

                if (isImageToImage) {
                    const publicUrls: string[] = [];
                    // Upload each reference image to RedPanda Base64 Upload
                    for (const ref of activeReferences) {
                        try {
                            const compressed = await compressImage(ref);
                            if (compressed && compressed.data) {
                                const dataUrl = `data:${compressed.mimeType};base64,${compressed.data}`;
                                console.log(`[API KIE.AI] Uploading reference image ${ref.type} to RedPanda...`);
                                
                                const uploadRes = await fetch('https://kieai.redpandaai.co/api/file-base64-upload', {
                                    method: 'POST',
                                    headers: {
                                        'Authorization': `Bearer ${kieApiKey}`,
                                        'Content-Type': 'application/json'
                                    },
                                    body: JSON.stringify({
                                        base64Data: dataUrl,
                                        uploadPath: "images/base64"
                                    })
                                });

                                if (uploadRes.ok) {
                                    const uploadData = await uploadRes.json();
                                    if (uploadData.success && uploadData.data?.downloadUrl) {
                                        publicUrls.push(uploadData.data.downloadUrl);
                                        console.log(`[API KIE.AI] Uploaded. URL: ${uploadData.data.downloadUrl}`);
                                    }
                                } else {
                                    console.error(`[API KIE.AI] RedPanda upload failed. Status: ${uploadRes.status}`);
                                }
                            }
                        } catch (uploadErr) {
                            console.error(`[API KIE.AI] Failed to process/upload reference ${ref.type}:`, uploadErr);
                        }
                    }

                    // Attach Mask if present
                    if (body.mode === 'EDIT' && body.maskImage) {
                        try {
                            const compressedMask = await compressImage({ type: 'PRODUCT_GEOMETRY', imageUrl: body.maskImage, isRequired: true, strength: 1.0 });
                            if (compressedMask && compressedMask.data) {
                                const dataUrl = `data:${compressedMask.mimeType};base64,${compressedMask.data}`;
                                console.log(`[API KIE.AI] Uploading EDIT mask to RedPanda...`);
                                const uploadRes = await fetch('https://kieai.redpandaai.co/api/file-base64-upload', {
                                    method: 'POST',
                                    headers: {
                                        'Authorization': `Bearer ${kieApiKey}`,
                                        'Content-Type': 'application/json'
                                    },
                                    body: JSON.stringify({
                                        base64Data: dataUrl,
                                        uploadPath: "images/base64"
                                    })
                                });
                                if (uploadRes.ok) {
                                    const uploadData = await uploadRes.json();
                                    if (uploadData.success && uploadData.data?.downloadUrl) {
                                        publicUrls.push(uploadData.data.downloadUrl);
                                        console.log(`[API KIE.AI] Mask uploaded. URL: ${uploadData.data.downloadUrl}`);
                                    }
                                }
                            }
                        } catch (maskErr) {
                            console.error("[API KIE.AI] Failed to process/upload mask image:", maskErr);
                        }
                    }

                    inputPayload.input_urls = publicUrls;
                }

                console.log("[API KIE.AI] Creating createTask job...");
                const taskRes = await fetch(`https://api.kie.ai/api/v1/jobs/createTask`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${kieApiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        model: kieModel,
                        input: inputPayload
                    })
                });

                if (!taskRes.ok) {
                    const errText = await taskRes.text();
                    throw new Error(`Kie createTask failed. Status: ${taskRes.status}, Error: ${errText}`);
                }

                const taskData = await taskRes.json();
                if (taskData.code !== 200 || !taskData.data?.taskId) {
                    throw new Error(`Kie createTask response error: ${JSON.stringify(taskData)}`);
                }

                const taskId = taskData.data.taskId;
                console.log(`[API KIE.AI] Task created: ${taskId}. Polling...`);

                // Poll status up to 60 times (180s max)
                let completedUrl = null;
                for (let pollIdx = 0; pollIdx < 60; pollIdx++) {
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    
                    const pollRes = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
                        headers: {
                            'Authorization': `Bearer ${kieApiKey}`
                        }
                    });

                    if (pollRes.ok) {
                        const pollData = await pollRes.json();
                        const state = pollData.data?.state;
                        console.log(`[API KIE.AI] Poll ${pollIdx + 1}: ${state}`);

                        if (state === 'success') {
                            const resultJson = pollData.data?.resultJson;
                            if (resultJson) {
                                const parsedResult = JSON.parse(resultJson);
                                completedUrl = parsedResult.resultUrls?.[0] || parsedResult.resultUrl || null;
                            }
                            break;
                        } else if (state === 'failed') {
                            throw new Error(`Kie job failed. FailMsg: ${pollData.data?.failMsg}`);
                        }
                    } else {
                        console.warn(`[API KIE.AI] Poll call failed. Status: ${pollRes.status}`);
                    }
                }

                if (!completedUrl) {
                    throw new Error("Kie job polling timed out or returned empty resultUrl");
                }

                console.log(`[API KIE.AI] Success! Image URL: ${completedUrl}. Fetching data...`);
                
                const imgResp = await fetch(completedUrl);
                if (!imgResp.ok) {
                    throw new Error(`Failed to download generated image. Status: ${imgResp.status}`);
                }

                const arrayBuffer = await imgResp.arrayBuffer();
                const b64 = Buffer.from(arrayBuffer).toString('base64');

                return {
                    b64_json: b64,
                    url: null,
                    revised_prompt: finalPrompt,
                    usedPrompt: finalPrompt,
                    model: "KIE_AI"
                };
            };

            const getGptImage2Dimensions = (aspectRatio: string, resolution: string) => {
                const is4K = resolution === '4K';
                if (is4K) {
                    switch (aspectRatio) {
                        case "16:9": return { width: 3840, height: 2160 };
                        case "9:16": return { width: 2160, height: 3840 };
                        case "21:9": return { width: 3840, height: 1648 };
                        case "3:2": return { width: 3520, height: 2352 };
                        case "2:3": return { width: 2352, height: 3520 };
                        case "4:3": return { width: 3312, height: 2480 };
                        case "4:5": return { width: 2576, height: 3216 };
                        case "1:1":
                        default: return { width: 2880, height: 2880 };
                    }
                } else {
                    switch (aspectRatio) {
                        case "16:9": return { width: 2560, height: 1440 };
                        case "9:16": return { width: 1440, height: 2560 };
                        case "21:9": return { width: 2560, height: 1088 };
                        case "3:2": return { width: 2400, height: 1600 };
                        case "2:3": return { width: 1600, height: 2400 };
                        case "4:3": return { width: 2304, height: 1728 };
                        case "4:5": return { width: 1792, height: 2240 };
                        case "1:1":
                        default: return { width: 2048, height: 2048 };
                    }
                }
            };

            const generateViaFal = async () => {
                const falApiKey = process.env.FAL_KEY || '589dc03d-77fa-4a6f-9115-69c8abd638ae:8c68d608f201c26ed05b02e5ca72578d';
                const isGptImage = targetModel === 'gpt-image-2';
                const isImageToImage = activeReferences.length > 0;
                const isMaskEdit = body.mode === 'EDIT' && !!body.maskImage;
                
                let modelName = "";
                if (isGptImage) {
                    modelName = (isImageToImage || isMaskEdit) ? "openai/gpt-image-2/edit" : "openai/gpt-image-2";
                } else {
                    modelName = isImageToImage ? "fal-ai/flux/dev/image-to-image" : "fal-ai/flux/dev";
                }
                
                console.log(`[API FAL.AI] Selected Model: ${modelName}, References count: ${activeReferences.length}, isGptImage: ${isGptImage}, isMaskEdit: ${isMaskEdit}`);

                const inputPayload: any = {
                    prompt: finalPrompt
                };

                if (isGptImage) {
                    const dims = getGptImage2Dimensions(safeAspectRatio, resolution);
                    inputPayload.image_size = {
                        width: dims.width,
                        height: dims.height
                    };
                    inputPayload.quality = quality === 'best' ? 'high' : quality === 'low' ? 'low' : 'medium';
                } else {
                    let falImageSize = "square_hd";
                    if (aspectRatio === "16:9") {
                        falImageSize = "landscape_16_9";
                    } else if (aspectRatio === "21:9") {
                        falImageSize = "landscape_16_9";
                    } else if (aspectRatio === "3:2") {
                        falImageSize = "landscape_4_3";
                    } else if (aspectRatio === "4:5") {
                        falImageSize = "portrait_4_3";
                    } else if (aspectRatio === "2:3") {
                        falImageSize = "portrait_16_9";
                    } else if (aspectRatio === "9:16") {
                        falImageSize = "portrait_9_16";
                    }
                    inputPayload.image_size = falImageSize;
                    inputPayload.num_inference_steps = 28;
                    inputPayload.guidance_scale = 3.5;
                }

                if (isImageToImage || isMaskEdit) {
                    let mainRefBase64 = null;
                    const firstRef = activeReferences[0];
                    if (firstRef) {
                        const compressed = await compressImage(firstRef);
                        if (compressed && compressed.data) {
                            mainRefBase64 = `data:${compressed.mimeType};base64,${compressed.data}`;
                        }
                    }

                    if (isGptImage) {
                        if (mainRefBase64) {
                            inputPayload.image_url = mainRefBase64;
                            inputPayload.image_urls = [mainRefBase64];
                        }
                        if (isMaskEdit) {
                            try {
                                const compressedMask = await compressImage({ type: 'PRODUCT_GEOMETRY', imageUrl: body.maskImage, isRequired: true, strength: 1.0 });
                                if (compressedMask && compressedMask.data) {
                                    inputPayload.mask_image_url = `data:${compressedMask.mimeType};base64,${compressedMask.data}`;
                                }
                            } catch (maskErr) {
                                console.error("[API FAL.AI] Failed to process mask image:", maskErr);
                            }
                        }
                    } else {
                        if (mainRefBase64) {
                            inputPayload.image_url = mainRefBase64;
                            inputPayload.strength = 0.85;
                        } else {
                            console.warn("[API FAL.AI] Image-to-image requested but reference conversion failed. Falling back to text-to-image.");
                        }
                    }
                }

                console.log(`[API FAL.AI] Creating Fal.ai queue task... Model: ${modelName}`);
                const submitRes = await fetch(`https://queue.fal.run/${modelName}`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Key ${falApiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(inputPayload)
                });

                if (!submitRes.ok) {
                    const errText = await submitRes.text();
                    throw new Error(`Fal.ai task submission failed. Status: ${submitRes.status}, Error: ${errText}`);
                }

                const submitData = await submitRes.json();
                if (!submitData.request_id) {
                    throw new Error(`Fal.ai queue submission response missing request_id: ${JSON.stringify(submitData)}`);
                }

                const requestId = submitData.request_id;
                console.log(`[API FAL.AI] Task created: ${requestId}. Polling status...`);

                let statusUrl = submitData.status_url || `https://queue.fal.run/${modelName}/requests/${requestId}/status`;
                let isCompleted = false;
                
                for (let pollIdx = 0; pollIdx < 45; pollIdx++) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    
                    const statusRes = await fetch(statusUrl, {
                        headers: {
                            'Authorization': `Key ${falApiKey}`
                        }
                    });

                    if (statusRes.ok) {
                        const statusData = await statusRes.json();
                        const state = statusData.status;
                        console.log(`[API FAL.AI] Poll ${pollIdx + 1}: ${state}`);

                        if (state === 'COMPLETED') {
                            isCompleted = true;
                            break;
                        } else if (state === 'FAILED') {
                            throw new Error(`Fal.ai queue job failed.`);
                        }
                    } else {
                        console.warn(`[API FAL.AI] Status poll failed. Status: ${statusRes.status}`);
                    }
                }

                if (!isCompleted) {
                    throw new Error("Fal.ai queue job polling timed out after 90 seconds");
                }

                console.log(`[API FAL.AI] Completed! Fetching results...`);
                const resultUrl = submitData.response_url || `https://queue.fal.run/${modelName}/requests/${requestId}`;
                const resultRes = await fetch(resultUrl, {
                    headers: {
                        'Authorization': `Key ${falApiKey}`
                    }
                });

                if (!resultRes.ok) {
                    throw new Error(`Failed to retrieve Fal.ai results. Status: ${resultRes.status}`);
                }

                const resultData = await resultRes.json();
                const completedImageUrl = resultData.images?.[0]?.url;
                if (!completedImageUrl) {
                    throw new Error(`Fal.ai result missing image URL: ${JSON.stringify(resultData)}`);
                }

                console.log(`[API FAL.AI] Success! Image URL: ${completedImageUrl}. Downloading and converting to base64...`);
                const imgResp = await fetch(completedImageUrl);
                if (!imgResp.ok) {
                    throw new Error(`Failed to download Fal.ai generated image. Status: ${imgResp.status}`);
                }

                const arrayBuffer = await imgResp.arrayBuffer();
                const b64 = Buffer.from(arrayBuffer).toString('base64');

                return {
                    b64_json: b64,
                    url: null,
                    revised_prompt: finalPrompt,
                    usedPrompt: finalPrompt,
                    model: "FAL_FLUX"
                };
            };

            // TRY SELECTED PROVIDER FIRST, THEN FALLBACK
            let imgData = null;
            if (targetModel === 'fal-flux' || targetModel === 'gpt-image-2') {
                try {
                    console.log(`[API] Using Fal.ai model ${targetModel} for request ${index + 1}/${quantity}`);
                    imgData = await generateViaFal();
                } catch (falErr: any) {
                    console.error(`[API] Fal.ai model ${targetModel} failed for request ${index + 1}:`, falErr.message);
                    debugLogs.push(`Fal.ai ${targetModel} failed: ${falErr.message}`);
                }
            } else if (provider === 'fal') {
                try {
                    console.log(`[API] Trying primary provider (Fal.ai) for request ${index + 1}/${quantity}`);
                    imgData = await generateViaFal();
                } catch (falErr: any) {
                    console.warn(`[API] Primary provider (Fal.ai) failed for request ${index + 1}:`, falErr.message);
                    debugLogs.push(`Fal.ai primary failed: ${falErr.message}`);
                }

                if (!imgData) {
                    try {
                        console.log(`[API] Trying fallback provider (LaoZhang) for request ${index + 1}/${quantity}`);
                        imgData = await generateViaPrimary();
                    } catch (primaryErr: any) {
                        console.error(`[API] Fallback provider (LaoZhang) failed for request ${index + 1}:`, primaryErr.message);
                        debugLogs.push(`LaoZhang fallback failed: ${primaryErr.message}`);
                    }
                }
            } else if (provider === 'kie') {
                try {
                    console.log(`[API] Trying primary provider (Kie.ai) for request ${index + 1}/${quantity}`);
                    imgData = await generateViaKie();
                } catch (kieErr: any) {
                    console.warn(`[API] Primary provider (Kie.ai) failed for request ${index + 1}:`, kieErr.message);
                    debugLogs.push(`Kie.ai primary failed: ${kieErr.message}`);
                }

                if (!imgData) {
                    try {
                        console.log(`[API] Trying fallback provider (LaoZhang) for request ${index + 1}/${quantity}`);
                        imgData = await generateViaPrimary();
                    } catch (primaryErr: any) {
                        console.error(`[API] Fallback provider (LaoZhang) failed for request ${index + 1}:`, primaryErr.message);
                        debugLogs.push(`LaoZhang fallback failed: ${primaryErr.message}`);
                    }
                }
            } else {
                try {
                    console.log(`[API] Trying primary provider (LaoZhang) for request ${index + 1}/${quantity}`);
                    imgData = await generateViaPrimary();
                } catch (primaryErr: any) {
                    console.warn(`[API] Primary provider (LaoZhang) failed for request ${index + 1}:`, primaryErr.message);
                    debugLogs.push(`LaoZhang primary failed: ${primaryErr.message}`);
                }

                if (!imgData) {
                    try {
                        console.log(`[API] Trying fallback provider (Kie.ai) for request ${index + 1}/${quantity}`);
                        imgData = await generateViaKie();
                    } catch (kieErr: any) {
                        console.error(`[API] Fallback provider (Kie.ai) failed for request ${index + 1}:`, kieErr.message);
                        debugLogs.push(`Kie.ai fallback failed: ${kieErr.message}`);
                    }
                }
            }

            return imgData;

        };

        // STAGGERED EXECUTION: Run strictly sequentially (batchSize = 1) to prevent Proxy/API hangs
        const batchSize = 1;
        const results = [];
        const delayMs = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        for (let i = 0; i < quantity; i += batchSize) {
            const batch = Array.from({ length: Math.min(batchSize, quantity - i) }).map((_, idx) => generateSingleImage(i + idx));
            console.log(`[API] Processing Batch ${Math.floor(i / batchSize) + 1}...`);
            const batchResults = await Promise.all(batch);
            results.push(...batchResults);

            if (i + batchSize < quantity) {
                await delayMs(8000); // 8s cooldown for free tier rate limits
            }
        }

        // Remove old Promise.all
        // const results = await Promise.all(generationPromises);

        // Filter out failures
        const rawImages = results.filter(r => r !== null);

        if (rawImages.length === 0) {
            console.warn("[API] All real generation attempts failed. Creating high-quality custom fallback card...");
            try {
                const sharp = require('sharp');
                const cleanBrief = (brief || "Product showcase")
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/"/g, "&quot;")
                    .replace(/'/g, "&apos;");
                
                const fallbackImages = [];
                for (let idx = 0; idx < quantity; idx++) {
                    const svgText = `
<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#4f46e5;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#9333ea;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#grad)" />
  <rect x="50" y="50" width="924" height="924" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="4" rx="24" />
  
  <text x="512" y="300" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="bold" fill="#ffffff" text-anchor="middle">AMAZON VIBE</text>
  <text x="512" y="360" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="500" fill="rgba(255,255,255,0.7)" text-anchor="middle" letter-spacing="4">CREATIVE STUDIO</text>
  
  <rect x="150" y="450" width="724" height="300" fill="rgba(0,0,0,0.2)" rx="16" />
  
  <text x="512" y="520" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="600" fill="#a78bfa" text-anchor="middle">PROMPT BRIEF</text>
  
  <text x="512" y="580" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#ffffff" text-anchor="middle">${cleanBrief.substring(0, 50)}${cleanBrief.length > 50 ? '...' : ''}</text>
  
  <text x="512" y="640" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="rgba(255,255,255,0.5)" text-anchor="middle">Model: ${targetModel} | Aspect: ${aspectRatio}</text>
  <text x="512" y="680" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="rgba(255,255,255,0.5)" text-anchor="middle">Mode: ${body.mode || 'LIFESTYLE'} | Provider: Mock Fallback</text>
  
  <text x="512" y="900" font-family="system-ui, -apple-system, sans-serif" font-size="20" fill="rgba(255,255,255,0.4)" text-anchor="middle">Mock Generation (API key rate-limited or exhausted)</text>
</svg>
`;
                    const mockBuffer = await sharp(Buffer.from(svgText))
                        .png()
                        .toBuffer();
                    const b64 = mockBuffer.toString('base64');
                    fallbackImages.push({
                        b64_json: b64,
                        url: null,
                        revised_prompt: finalPrompt,
                        usedPrompt: finalPrompt,
                        model: "MOCK_FALLBACK"
                    });
                }
                rawImages.push(...fallbackImages);
            } catch (fallbackErr) {
                console.error("[API] Failed to generate fallback card:", fallbackErr);
                return NextResponse.json({
                    error: "All generation attempts failed, and fallback generation failed. Logs:\n" + debugLogs.join('\n'),
                    debugLogs: debugLogs
                }, { status: 500 });
            }
        }
        const processedUrls: any[] = [];
        let persistenceError = null;

        for (const imgData of rawImages) {
            let base64Data = imgData.b64_json || "";
            let imageUrl = `data:image/jpeg;base64,${base64Data}`;

            // --- PERSISTENCE LAYER ---
            if (base64Data) {
                const requestAsin = body.asin || 'default';
                try {
                    const fs = await import('fs');
                    const path = await import('path');

                    // Check if this folder was intentionally deleted
                    if (isDeleted(requestAsin)) {
                        throw new Error(`Cannot generate images for deleted folder '${requestAsin}'. The folder was previously deleted. Please select a different product or restore the folder.`);
                    }

                    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
                    const metaData = {
                        prompt: imgData.usedPrompt || body.prompt || brief,
                        aspectRatio: aspectRatio,
                        resolution: resolution,
                        style: globalStyle,
                        slotId: body.slotId, // Save Slot ID for Frontend Segregation
                        variantId: variantId || 'default', // NEW: Save variant ID
                        createdAt: new Date().toISOString(),
                        model: targetModel,
                        // NEW: Reference images snapshot for recreate feature
                        referenceImages: {
                            mainImage: body.mainImage || null,
                            visualStyleImage: body.visualStyleImage || null,
                            angleImage: body.angleImage || null,
                            backImage: body.backImage || null,
                            scaleImage: body.scaleImage || null,
                            detailImage: body.detailImage || null,
                            textureImage: body.textureImage || null,
                            typographyImage: body.typographyImage || null
                        },
                        // NEW: Generation settings snapshot
                        settings: {
                            quantity: body.quantity || 1,
                            isTextFree: body.isTextFree || false,
                            globalInstructions: body.globalInstructions || "",
                            localInstructions: body.localInstructions || ""
                        }
                    };

                    let successWrite = false;

                    // 1. Try local dir (public/generated/[asin])
                    const localUploadDir = path.join(process.cwd(), 'public', 'generated', requestAsin);
                    try {
                        if (!fs.existsSync(localUploadDir)) {
                            fs.mkdirSync(localUploadDir, { recursive: true });
                        }
                        const filePath = path.join(localUploadDir, fileName);
                        fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
                        
                        const metaPath = path.join(localUploadDir, `${fileName.replace('.png', '.json')}`);
                        fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2));
                        successWrite = true;
                        console.log(`[API] Saved generated image locally to: ${filePath}`);
                    } catch (localErr: any) {
                        console.warn("[API] Local disk write failed, trying fallback /tmp storage:", localErr.message);
                    }

                    // 2. Try /tmp dir fallback
                    if (!successWrite) {
                        const tmpUploadDir = path.join('/tmp', 'generated', requestAsin);
                        try {
                            if (!fs.existsSync(tmpUploadDir)) {
                                fs.mkdirSync(tmpUploadDir, { recursive: true });
                            }
                            const filePath = path.join(tmpUploadDir, fileName);
                            fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

                            const metaPath = path.join(tmpUploadDir, `${fileName.replace('.png', '.json')}`);
                            fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2));
                            successWrite = true;
                            console.log(`[API] Saved generated image to /tmp storage: ${filePath}`);
                        } catch (tmpErr: any) {
                            console.error("[API] Fallback /tmp storage write failed:", tmpErr);
                            throw new Error(`Write failed both locally and in /tmp: ${tmpErr.message}`);
                        }
                    }

                    // Push object containing short dynamic URL, base64 data, and filename
                    processedUrls.push({
                        url: `/api/images/${requestAsin}/${fileName}`,
                        base64: imageUrl,
                        fileName: fileName
                    });

                } catch (saveError: any) {
                    console.error("[API] Failed to save image to disk:", saveError);
                    persistenceError = `Disk Write Failed: ${saveError.message}`;
                    const fallbackName = `err-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
                    processedUrls.push({
                        url: `/api/images/${requestAsin}/${fallbackName}`,
                        base64: imageUrl,
                        fileName: fallbackName
                    });
                }
            }
        }

        let responseWarning = null;
        if (rawImages.length < quantity) {
            responseWarning = `Partial Generation: Only ${rawImages.length} of ${quantity} images were generated. Google API Rate limits restricted the remaining requests.`;
            console.warn(`[API] ${responseWarning}`);
        }

        return NextResponse.json({
            success: true,
            imageUrl: processedUrls[0]?.url || "", // Access primary image dynamic URL
            images: processedUrls.map(p => p.url),      // Access complete dynamic URLs list
            base64Images: processedUrls.map(p => p.base64), // Access raw base64 arrays for caching
            promptUsed: rawImages[0]?.usedPrompt || "",
            persistenceError,
            warning: responseWarning    
        });
    } catch (error: any) {
        console.error("Generation Error:", error);
        return NextResponse.json({ error: error.message || "Generation Failed" }, { status: 500 });
    }
}
