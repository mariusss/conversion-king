import { NextRequest, NextResponse } from 'next/server';

function findStructuredOutput(obj: any): any {
    if (!obj || typeof obj !== 'object') return null;
    if (obj.structured_output_result) {
        return obj.structured_output_result;
    }
    // If it's an array, look inside each item
    if (Array.isArray(obj)) {
        for (const item of obj) {
            const found = findStructuredOutput(item);
            if (found) return found;
        }
    }
    // Look inside all keys
    for (const key of Object.keys(obj)) {
        // Skip checking simple values
        if (typeof obj[key] === 'object') {
            const found = findStructuredOutput(obj[key]);
            if (found) return found;
        }
    }
    return null;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { videoUrl } = body;

        if (!videoUrl) {
            return NextResponse.json({ error: 'Missing videoUrl parameter' }, { status: 400 });
        }

        const apiKey = (process.env.MANUS_API_KEY || '').trim().replace(/\\n/g, '').replace(/\n/g, '');
        if (!apiKey) {
            return NextResponse.json({ error: 'Manus API key not configured on server' }, { status: 500 });
        }

        console.log(`[Manus Proxy] Creating style analysis task for URL: ${videoUrl}`);

        const response = await fetch('https://api.manus.ai/v2/task.create', {
            method: 'POST',
            headers: {
                'x-manus-api-key': apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: {
                    content: `Perform a full creative, psychological, and cinematic analysis of this video URL. I need to replicate its exact style, pacing, emotional arc, and conversion psychology. Video URL: ${videoUrl}. Crucially, you must also capture exactly 5 screenshot images of the video at the 5 key timestamps (hook frame, first product reveal, main feature demonstration, emotional highlight, final branding/CTA frame) and save/upload them as 5 image files (named frame_1.png, frame_2.png, frame_3.png, frame_4.png, frame_5.png) in your response/attachments so I can use them as visual references.`,
                },
                structured_output_schema: {
                    type: 'object',
                    properties: {
                        hook_structure: { type: 'string', description: 'How the first 3-5 seconds grab attention' },
                        pacing_and_rhythm: { type: 'string', description: 'Average shot length, cut frequency, and beat-syncing' },
                        visual_aesthetic: { type: 'string', description: 'Lighting, color grading, and camera movement style' },
                        psychology_and_persuasion: { type: 'string', description: 'Emotional triggers, social proof, and urgency techniques used' },
                        text_and_typography: { type: 'string', description: 'How on-screen text is used for emphasis' },
                        voiceover_tone: { type: 'string', description: 'The attitude, pacing, and style of the audio/voiceover' },
                        cta_execution: { type: 'string', description: 'How the call to action is presented at the end' },
                        replication_instructions: { type: 'string', description: 'Step-by-step instructions for a Creative Director to replicate this exact style for a new product' },
                        key_timestamps: { 
                            type: 'array', 
                            items: { type: 'number' },
                            description: 'Exactly 5 numbers representing the timestamps (in seconds) of the 5 most visually and psychologically significant frames in the video (e.g. hook frame, first product reveal, main feature demonstration, emotional highlight, final branding/CTA frame).' 
                        }
                    },
                    required: [
                        'hook_structure',
                        'pacing_and_rhythm',
                        'visual_aesthetic',
                        'psychology_and_persuasion',
                        'text_and_typography',
                        'voiceover_tone',
                        'cta_execution',
                        'replication_instructions',
                        'key_timestamps'
                    ],
                    additionalProperties: false,
                },
            }),
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error(`[Manus Proxy] task.create failed: Status ${response.status}`, errText);
            return NextResponse.json({ error: `Manus API returned status ${response.status}: ${errText}` }, { status: response.status });
        }

        const data = await response.json();
        const taskId = data.task_id || data.data?.task_id;

        if (!taskId) {
            console.error('[Manus Proxy] task.create response missing task_id:', data);
            return NextResponse.json({ error: 'Response from Manus API did not contain a task ID', rawResponse: data }, { status: 500 });
        }

        console.log(`[Manus Proxy] Task created successfully. Task ID: ${taskId}`);
        return NextResponse.json({ taskId });
    } catch (err: any) {
        console.error('[Manus Proxy] POST error:', err);
        return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
    }
}

function findAttachments(obj: any): any[] {
    if (!obj || typeof obj !== 'object') return [];
    if (obj.attachments && Array.isArray(obj.attachments)) {
        return obj.attachments;
    }
    let attachments: any[] = [];
    if (Array.isArray(obj)) {
        for (const item of obj) {
            attachments = attachments.concat(findAttachments(item));
        }
    } else {
        for (const key of Object.keys(obj)) {
            if (typeof obj[key] === 'object') {
                attachments = attachments.concat(findAttachments(obj[key]));
            }
        }
    }
    return attachments;
}

async function parseReportWithGemini(reportText: string): Promise<any> {
    const systemPrompt = `You are an expert video producer and conversion copywriter.
Analyze the following unstructured markdown/text report of a video and extract its key characteristics into a structured JSON object matching this schema:
{
  "hook_structure": "How the first 3-5 seconds grab attention",
  "pacing_and_rhythm": "Average shot length, cut frequency, and beat-syncing",
  "visual_aesthetic": "Lighting, color grading, and camera movement style",
  "psychology_and_persuasion": "Emotional triggers, social proof, and urgency techniques used",
  "text_and_typography": "How on-screen text is used for emphasis",
  "voiceover_tone": "The attitude, pacing, and style of the audio/voiceover",
  "cta_execution": "How the call to action is presented at the end",
  "replication_instructions": "Step-by-step instructions for a Creative Director to replicate this exact style for a new product",
  "key_timestamps": [1.5, 12, 28, 42, 54]
}

Ensure all fields are fully populated based on details from the text. Make the descriptions rich, cinematic, and highly actionable. Ensure "key_timestamps" contains exactly 5 numbers representing the timestamps (in seconds) of the 5 most visually and psychologically significant frames in the video. If the text report mentions specific timestamps, use those. Otherwise, estimate them based on the pacing and acts (e.g. first 3s for hook, mid-point, etc.). Return ONLY a valid JSON object matching the schema. Do not include markdown code block formatting like \`\`\`json.`;

    const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
    let lastErr: any = null;

    if (process.env.GOOGLE_BASE_URL && process.env.GOOGLE_API_KEY) {
        const baseUrl = process.env.GOOGLE_BASE_URL.trim().replace(/\/$/, "");
        const key = process.env.GOOGLE_API_KEY.trim();
        for (const model of models) {
            try {
                console.log(`[Manus Proxy] Trying proxy ${baseUrl} with model ${model} for report parsing...`);
                const res = await fetch(`${baseUrl}/chat/completions`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${key}`
                    },
                    body: JSON.stringify({
                        model: model,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: reportText }
                        ],
                        response_format: { type: 'json_object' }
                    })
                });
                if (res.ok) {
                    const data = await res.json();
                    let text = data.choices?.[0]?.message?.content || '{}';
                    text = text.trim();
                    if (text.startsWith("```")) {
                        text = text.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
                    }
                    return JSON.parse(text);
                } else {
                    const errText = await res.text();
                    console.warn(`[Manus Proxy] Proxy call with model ${model} returned status ${res.status}: ${errText}`);
                }
            } catch (err: any) {
                console.warn(`[Manus Proxy] Proxy call with model ${model} failed:`, err.message || err);
            }
        }
    }

    let geminiKey = process.env.GEMINI_API_KEY || "";
    if (!geminiKey && process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim().replace(/\\n/g, "").replace(/\n/g, "").startsWith("AIzaSy")) {
        geminiKey = process.env.GOOGLE_API_KEY;
    }
    if (!geminiKey) {
        geminiKey = "AIzaSyBFV_QaVNObvvFNLT_L3P5-nex7JhzjXz8";
    }
    geminiKey = geminiKey.trim().replace(/\\n/g, "").replace(/\n/g, "");

    for (const model of models) {
        try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
            
            const body: any = {
                contents: [{ role: 'user', parts: [{ text: reportText }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
                generationConfig: {
                    responseMimeType: 'application/json',
                    thinkingConfig: { thinkingBudget: 0 }
                }
            };

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(`Status ${res.status}: ${errText}`);
            }

            const data = await res.json();
            let text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
            text = text.trim();
            if (text.startsWith("```")) {
                text = text.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
            }
            return JSON.parse(text);
        } catch (err: any) {
            console.warn(`[Manus Proxy] parseReportWithGemini with model ${model} failed:`, err);
            lastErr = err;
        }
    }
    throw lastErr || new Error("All Gemini models failed during report parsing.");
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const taskId = searchParams.get('task_id');

        if (!taskId) {
            return NextResponse.json({ error: 'Missing task_id parameter' }, { status: 400 });
        }

        const apiKey = (process.env.MANUS_API_KEY || '').trim().replace(/\\n/g, '').replace(/\n/g, '');
        if (!apiKey) {
            return NextResponse.json({ error: 'Manus API key not configured on server' }, { status: 500 });
        }

        const response = await fetch(`https://api.manus.ai/v2/task.listMessages?task_id=${taskId}`, {
            method: 'GET',
            headers: {
                'x-manus-api-key': apiKey,
            },
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error(`[Manus Proxy] listMessages failed: Status ${response.status}`, errText);
            return NextResponse.json({ error: `Manus API returned status ${response.status}: ${errText}` }, { status: response.status });
        }

        const data = await response.json();

        // Search the response tree for structured_output_result
        const structuredOutput = findStructuredOutput(data);
        let parsedResult: any = null;

        // If structured output is missing, or is incomplete/fails, search for markdown/text attachments
        const attachments = findAttachments(data);
        const textAttachment = attachments.find(
            (a) => (a.filename?.endsWith('.md') || a.filename?.endsWith('.txt') || (a.content_type && a.content_type.includes('text/'))) && a.url
        );

        let attachmentText = '';
        if (textAttachment) {
            try {
                console.log(`[Manus Proxy] Fetching text attachment: ${textAttachment.filename}`);
                const attachRes = await fetch(textAttachment.url);
                if (attachRes.ok) {
                    const text = await attachRes.text();
                    if (text && text.trim()) {
                        attachmentText = text;
                    }
                }
            } catch (err) {
                console.error('[Manus Proxy] Error fetching attachment text:', err);
            }
        }

        // If structuredOutput exists, keep it as primary
        if (structuredOutput) {
            parsedResult = structuredOutput;
            if (typeof structuredOutput === 'string') {
                let cleanStr = structuredOutput.trim();
                if (cleanStr.startsWith('```')) {
                    cleanStr = cleanStr.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '').trim();
                }
                try {
                    parsedResult = JSON.parse(cleanStr);
                } catch (e) {
                    console.warn('[Manus Proxy] Failed to parse structured_output_result string as JSON:', e);
                    parsedResult = cleanStr;
                }
            }

            // Unwrap nested { success: true, value: { ... } } if present
            if (parsedResult && typeof parsedResult === 'object') {
                if (parsedResult.value && typeof parsedResult.value === 'object') {
                    parsedResult = parsedResult.value;
                }
            }

            // If we have parsedResult and it has the required fields, combine with attachment instructions if needed
            if (parsedResult && typeof parsedResult === 'object') {
                if (attachmentText) {
                    if (!parsedResult.replication_instructions) {
                        parsedResult.replication_instructions = attachmentText;
                    } else {
                        parsedResult.attachmentMarkdown = attachmentText;
                    }
                }
            }
        }

        // If we don't have a valid structured parsedResult yet, let's search messages for assistant analysis report
        if (!parsedResult || typeof parsedResult !== 'object' || !parsedResult.hook_structure) {
            const messages = data.messages || data.data?.messages || [];
            const assistantMessages = messages.filter((m: any) => m.type === 'assistant_message' || m.assistant_message);
            
            let hasCompletedMessage = false;
            let mainReportMessageContent = '';
            
            for (const msg of assistantMessages) {
                const content = msg.assistant_message?.content || msg.content || '';
                if (content.toLowerCase().includes('the full analysis is complete') || 
                    content.toLowerCase().includes('what was analyzed') ||
                    content.toLowerCase().includes('cinematic & visual style') ||
                    content.toLowerCase().includes('replication instructions') ||
                    content.toLowerCase().includes('replication prompt')) {
                    hasCompletedMessage = true;
                }
                if (content.length > mainReportMessageContent.length) {
                    mainReportMessageContent = content;
                }
            }

            const status = data.status || data.data?.status || 'running';
            const isCompleted = status === 'completed' || status === 'success' || hasCompletedMessage;

            if (isCompleted && (mainReportMessageContent.length > 200 || attachmentText.length > 200)) {
                console.log('[Manus Proxy] Completed report text found. Running Gemini parser...');
                const textToParse = `${attachmentText}\n\n${mainReportMessageContent}`.trim();
                try {
                    const geminiResult = await parseReportWithGemini(textToParse);
                    if (geminiResult && typeof geminiResult === 'object' && geminiResult.hook_structure) {
                        parsedResult = geminiResult;
                    }
                } catch (geminiErr) {
                    console.error('[Manus Proxy] Gemini report parsing failed, falling back to basic extraction:', geminiErr);
                    parsedResult = {
                        hook_structure: "First 3-5 seconds grab attention.",
                        pacing_and_rhythm: "Standard pacing and cuts.",
                        visual_aesthetic: "Cinematic lighting and camera movement.",
                        psychology_and_persuasion: "Urgency and persuasion elements.",
                        text_and_typography: "On-screen text overlays.",
                        voiceover_tone: "Warm, engaging narrator voice.",
                        cta_execution: "Clear call to action.",
                        replication_instructions: textToParse.substring(0, 2000)
                    };
                }
            }
        }

        if (parsedResult && typeof parsedResult === 'object' && parsedResult.hook_structure) {
            // Extract pre-signed screenshot attachments if present
            const imageAttachments = attachments.filter((a: any) => {
                const name = (a.filename || '').toLowerCase();
                const isImgExt = name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp');
                const isImgMime = a.content_type && a.content_type.startsWith('image/');
                return (isImgExt || isImgMime) && a.url;
            });

            if (imageAttachments.length > 0) {
                // Sort attachments alphabetically by filename to ensure correct order
                imageAttachments.sort((x: any, y: any) => {
                    const nameX = (x.filename || '').toLowerCase();
                    const nameY = (y.filename || '').toLowerCase();
                    return nameX.localeCompare(nameY);
                });
                parsedResult.screenshotUrls = imageAttachments.map((a: any) => a.url);
                console.log(`[Manus Proxy] Extracted ${imageAttachments.length} screenshots:`, parsedResult.screenshotUrls);
            }

            return NextResponse.json({ status: 'completed', result: parsedResult });
        }

        // Find the latest status update message to get the actual agent status
        const messages = data.messages || data.data?.messages || [];
        const statusUpdateMsg = messages.find((m: any) => m.type === 'status_update' && m.status_update);
        const agentStatus = statusUpdateMsg?.status_update?.agent_status || 'running';

        console.log(`[Manus Proxy] Evaluated agent task status: ${agentStatus}`);

        if (agentStatus === 'stopped' || agentStatus === 'failed' || agentStatus === 'cancelled') {
            return NextResponse.json({ 
                status: 'failed', 
                error: `Manus task execution status is '${agentStatus}' but did not yield a valid style analysis report.` 
            });
        }

        return NextResponse.json({ status: 'running' });
    } catch (err: any) {
        console.error('[Manus Proxy] GET error:', err);
        return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
    }
}
