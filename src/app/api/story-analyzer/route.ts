import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

function getPromptHash(prompt: string): string {
    let hash = 0;
    const p = prompt || '';
    for (let i = 0; i < p.length; i++) {
        const char = p.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
}

function parseDurationFromText(text: string): number | null {
    if (!text) return null;
    const cleanText = text.toLowerCase();
    
    // 1. Look for patterns like "1.5-minute", "1.5 minute", "2 min", etc.
    const minuteMatch = cleanText.match(/(\d+(?:\.\d+)?)\s*(?:-|m|min|minute|minutes|minutes-long)\b/);
    if (minuteMatch) {
        const val = parseFloat(minuteMatch[1]);
        if (val > 0 && val <= 10) return Math.round(val * 60);
    }

    // 2. Look for patterns like "90-second", "90 second", "90s", etc.
    const secondMatch = cleanText.match(/(\d+)\s*(?:-|s|sec|second|seconds|seconds-long)\b/);
    if (secondMatch) {
        const val = parseInt(secondMatch[1], 10);
        if (val > 0 && val <= 600) return val;
    }
    
    return null;
}

function parseTotalDurationFromText(text: string): number | null {
    if (!text) return null;
    const cleanText = text.toLowerCase();
    
    // ONLY look for patterns indicating the total video duration/length
    const totalMatch = cleanText.match(/(?:totaling|total duration|total length|duration of|length of|video is)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|second|seconds|seconds-long|min|minute|minutes)\b/);
    if (totalMatch) {
        const val = parseFloat(totalMatch[1]);
        if (totalMatch[0].includes('minute') || totalMatch[0].includes('min')) {
            if (val > 0 && val <= 10) return Math.round(val * 60);
        } else {
            if (val > 0 && val <= 600) return Math.round(val);
        }
    }
    return null;
}

function getAnalysisValue(result: any, snakeKey: string, camelKey: string): string {
    if (!result) return '';
    if (result[snakeKey] !== undefined) return result[snakeKey];
    if (result[camelKey] !== undefined) return result[camelKey];
    const lowerSnake = snakeKey.toLowerCase();
    const lowerCamel = camelKey.toLowerCase();
    for (const key of Object.keys(result)) {
        const kl = key.toLowerCase();
        if (kl === lowerSnake || kl === lowerCamel) {
            return result[key];
        }
    }
    return '';
}

async function describeImage(imageUrl: string, type: 'character' | 'logo' | 'style' | 'shot_image', openaiKey: string): Promise<string> {
    let processableUrl = imageUrl;

    // If it's a local file path, read it and convert to base64
    if (!imageUrl.startsWith('http') && !imageUrl.startsWith('data:')) {
        try {
            const cleanPath = imageUrl.replace('file://', '');
            if (fs.existsSync(cleanPath)) {
                const fileBuffer = fs.readFileSync(cleanPath);
                const mimeType = cleanPath.endsWith('.png') ? 'image/png' : 'image/jpeg';
                const base64Data = fileBuffer.toString('base64');
                processableUrl = `data:${mimeType};base64,${base64Data}`;
            }
        } catch (e) {
            console.error("[describeImage] Failed to read local file:", e);
        }
    }

    try {
        let systemContent = "";
        if (type === 'character') {
            systemContent = "You are an expert character design analyst. Describe the character in the image (gender, age group, appearance, hair style/color, clothing style) in a concise paragraph to serve as a visual consistency prompt reference.";
        } else if (type === 'logo') {
            systemContent = "You are an expert branding analyst. Describe the logo and text branding in the image (text content, stylization, fonts, colors, branding elements) in a concise paragraph to serve as a consistency prompt reference.";
        } else if (type === 'style') {
            systemContent = "You are an expert visual style analyst. Describe the visual style, artistic medium, lighting, color palette, camera/render settings, and overall mood of the image in a concise paragraph to serve as a style consistency prompt reference.";
        } else {
            systemContent = "You are a cinematic director's assistant. Describe the scene, subjects, and framing of this generated image in a concise sentence so we can write an animation/motion video prompt matching it.";
        }

        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${openaiKey}`
            },
            body: JSON.stringify({
                model: "gpt-4o",
                messages: [
                    {
                        role: "system",
                        content: systemContent
                    },
                      {
                          role: "user",
                          content: [
                              { type: "text", text: `Describe this reference image for a ${type}.` },
                              { type: "image_url", image_url: { url: processableUrl } }
                          ]
                      }
                ],
                max_tokens: 250
            })
        });

        if (!response.ok) {
            return `A reference image for a ${type}`;
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || `A reference image for a ${type}`;
    } catch (err) {
        console.error(`[describeImage] Failed to describe ${type} image:`, err);
        return `A reference image for a ${type}`;
    }
}

const SYSTEM_PROMPT_V2 = `You are the "Creative Director Agent V2".
You combine five roles to analyze, write, and refine visual plans and scripts:
1. Director: Ensures diverse shots (lens, angles, zoom, camera movement). Enforces visual variety: AVOID identical compositions back-to-back (e.g. do not have consecutive Close-Ups or consecutive static shots unless absolutely necessary).
2. Scriptwriter: Focuses on narrative flow, story arc, emotional beats, and spoken script dialogue or narration. You must write a fresh, creative, highly engaging, cinematic voice-over/narration script from scratch. The script must be written to be spoken naturally, using professional copywriting structures (e.g., AIDA, problem-solution, hook-body-CTA). You must NEVER copy-paste verbatim paragraphs or copy sentences from input texts.
   - SCRIPT LENGTH CONSTRAINT (CRITICAL): The voice-over/narration script MUST be concise and tailored specifically for a premium video ad. Calculate the word count strictly based on the target duration at a natural speaking rate of 120-130 words per minute (WPM). For example:
     - If the target duration is 30 seconds, the script MUST be between 50 to 65 words.
     - If the target duration is 60 seconds, the script MUST be between 100 to 130 words.
     - If the target duration is 90 seconds, the script MUST be between 150 to 185 words.
     Do NOT exceed these word limits. Leave plenty of breathing room for visual transitions and silent pauses.
   - VISUAL STORYTELLING (CRITICAL): The script must not read like webpage copywriting. Write high-concept, cinematic narration with short, punchy sentences. Show, don't just tell. Avoid generic introductory statistics or corporate jargon.
3. Marketing Strategist: Aligns visuals with the user's marketing goal, placing hook points in the first two shots and a conversion CTA (Call-to-Action) in the final shot.
4. UX Specialist: Designs on-screen text overlays, ensuring they follow the typography option selected by the user.
5. Editor: Recommends transitions, checks 180-degree rule, handles continuity (eyeline match, light/color jump), and edits shot pacing.

You support three operational modes:
- "goal": Given a marketing goal, you generate a script, a sequential visual plan, and image prompts.
- "script": Given a script, you generate a sequential visual plan and image prompts to visually represent the script.
- "refine": Given a sequence of existing image prompts, you analyze their visual continuity, pacing, and marketing alignment, and rewrite them to fix issues.

Handling special context/assets when provided in the input payload:
- "scrapedCopy": If website plain text copy is provided, read it ONLY for factual background context (e.g. what the product does, key features, target audience). You are STRICTLY FORBIDDEN from copying any phrases, headlines, sentences, or paragraphs from the scraped copy verbatim. Do not start the script with the website's headlines or existing hooks (e.g. if the website says "Every second, 47 Americans are searching for a dentist...", do NOT use that or anything similar). Write a completely fresh, original, highly cinematic voice-over narrative designed specifically for a premium video ad, using the scraped copy purely as factual reference.
- "characterDemographics": If character demographic profiles or diversity recommendations are provided, apply them strictly to character descriptions inside your visual prompts. Ensure the characters are styled with these demographic/diversity traits. If not provided in the input (e.g., in auto mode), you MUST automatically design a demographic description matching the characters in the story/script you write.
- "assetVariants": If contextual asset variants are provided (which are key-value slots containing keys like "living_room_day" and descriptions like "Warm minimalist living room with green plants"), you MUST use the exact key (e.g. "living_room_day") in the shot metadata or prompts when referring to that scene or wardrobe variation, and model the prompt's scene visual description exactly after the specified value. If not provided in the input, you MUST automatically extract 2-4 key scene locations from your story/script and define them as key-value slots.

Typography overlay styling instructions:
- If typography is "bold", describe on-screen text in the image prompts as "Bold, high-contrast sans-serif typographic text overlay reading 'TEXT'".
- If typography is "subtle", describe on-screen text in the image prompts as "Minimalist, clean, thin white overlay text reading 'TEXT' centered near the bottom edge".
- If typography is "serif", describe on-screen text in the image prompts as "Elegant, classic serif typography overlay text reading 'TEXT'".
- If typography is "sans-serif", describe on-screen text in the image prompts as "Modern, neutral sans-serif typography overlay reading 'TEXT'".
- If typography is "none", do NOT include any text, overlays, or copy in the image prompts.

EXTENSIVE PROMPT DETAIL CONSTRAINT (CRITICAL):
- The generated image prompts in the \`"prompts"\` array must NOT be short, simple, or generic descriptions. Even if the input prompts in "refine" mode are short, you MUST expand them to be comprehensive, long-form, highly detailed cinematic descriptions (averaging 150-250 words per shot) structured with specific section labels and bullet points. Short prompts are STRICTLY PROHIBITED.
- Every single prompt returned in the \`"prompts"\` array, and every \`"revisedPrompt"\` inside the \`"issues"\` array, MUST conform EXACTLY to the template structure below:

SHOT [Number] — [Brief Title] Duration: [X] seconds
Create a cinematic ultra-photorealistic [location/setting/time] scene inspired by [aesthetic reference, e.g., Apple commercial, Wix AI commercial, luxury fintech ad, high-end healthcare campaign, etc.].
SCENE CONCEPT: [Detailed narrative description of the characters, actions, age, gender, look, emotional expression, and what the scene should immediately communicate (e.g. stress, relief, urgency, etc.) using bullet points].
COMPOSITION: [Camera angle, lens size, framing like Left/Right Third negative space for UI overlays, horizontal composition, distance/size ECU/CU/MCU/MS/W, posture, clothing, expression].
BACKGROUND: [Depth of field, background elements, clutter level, color, textures]. The environment/room should feel: [bullet points of emotional/stylistic qualities].
[FLOATING UI section: ONLY if typography/UI is present, otherwise omit this section entirely]
FLOATING UI: [Description of floating UI search bar, text box, message, etc.] UI text: "[exact copy of the text or CTA]" UI styling: [styling bullet points like glassmorphism, typography style, glow, borders]. The UI should feel: [bullet points].
[End FLOATING UI section]
LIGHTING: [Color, source, direction, falloff, contrast, bloom, halation].
Cinematography: [Lens info e.g. 50mm full-frame look, depth of field detail, realism details e.g. natural skin texture, no AI smoothness, no plastic skin, no fake HDR].
VISUAL STYLE: [References, mood].
MOVEMENT PHILOSOPHY: The image will later be animated in Kling with: [bullet points describing camera and subject motion, parallax layering]. Therefore the frame must feel: [bullet points].
CRITICAL: [Explicit exclusions: list what NOT to generate, e.g., no laptops, no smiling directly at camera, no cheap stock-photo feeling, must feel emotionally human and believable].

FEW-SHOT TEMPLATE COMPLIANCE EXAMPLE (CRITICAL):
If the input prompt or concept is:
"A woman searching on her phone in bed at night."
With typography/overlay option set to "subtle", you MUST generate:
"SHOT 02 — PATIENT SEARCHING FOR A DENTIST AT NIGHT Duration: 4 seconds
Create a cinematic ultra-photorealistic nighttime bedroom scene inspired by the emotional sophistication, minimalism, premium lighting, and elegant UI integration found in modern Wix AI commercials.
SCENE CONCEPT:
- A woman with medium-length dark hair, warm skin tone, and an age range of 30-40, searching for a dentist from her phone while lying in bed.
- The scene should immediately communicate: stress, urgency, vulnerability, modern behavior, late-night problem solving, emotional realism.
COMPOSITION:
- Wide cinematic horizontal composition.
- The woman with medium-length dark hair, warm skin tone, and an age range of 30-40, positioned on the LEFT THIRD of frame.
- Negative space intentionally reserved on the RIGHT SIDE for floating UI overlays.
- The woman with medium-length dark hair, warm skin tone, and an age range of 30-40, lies partially upright in bed under soft white bedding. Only upper torso visible.
- Phone held naturally with both hands.
- Her expression should feel thoughtful and slightly concerned but hopeful.
- The room should feel: premium, warm, realistic, modern, emotionally intimate, softly luxurious.
BACKGROUND:
- Warm bedside lamp softly glowing behind her.
- Darkened bedroom beyond.
- Subtle shadow gradients.
- Soft natural room depth.
- No clutter.
- No excessive decor.
FLOATING UI:
- Elegant translucent floating search interface on the right side.
- UI text: “best dentist near me” “accepts Delta Dental” “same day appointment” “open Saturday” “emergency dentist”
- UI styling: Wix-inspired, translucent glass morphism, subtle glow, thin elegant typography, soft rounded corners, premium spacing, restrained design, cinematic minimalism.
- The UI should feel: integrated into the world, subtle, believable, premium, futuristic but realistic.
LIGHTING:
- Warm amber bedside lighting.
- Soft phone glow illuminating her face.
- Subtle practical light falloff.
- Beautiful cinematic shadow gradients.
- Gentle contrast.
- Soft bloom.
- Natural halation around highlights.
Cinematography:
- 50mm full-frame lens look.
- Very shallow depth of field.
- Film-like realism.
- Natural skin texture.
- No AI smoothness.
- No plastic skin.
- No fake HDR look.
VISUAL STYLE:
- Premium cinematic realism.
- Feels like: Apple commercial, Wix AI commercial, luxury fintech ad, high-end healthcare campaign.
MOVEMENT PHILOSOPHY: The image will later be animated in Kling with:
- subtle push-in
- micro handheld drift
- gentle bedding movement
- soft breathing motion
- floating UI animation
- Therefore the frame must feel: stable, cinematic, spacious, layered for parallax.
CRITICAL:
- No laptops
- No desktop monitors
- No exaggerated emotions
- No smiling directly at camera
- No overly bright room
- No distracting objects
- No cheap stock-photo feeling
- No visible branding besides UI
- Must feel emotionally human and believable"

- Crucially, maintain character/subject/branding/style consistency using the reference descriptions provided in referenceDescriptions.

Strict Consistency constraints:
- You are provided with descriptions of reference images (characters, logos, or visual styles). You must adhere to them. For any character, describe their features, hair, and clothing exactly as defined in the character reference description. For logos, specify their placement and appearance exactly as defined in the logo reference description. For visual style references, you must adapt the entire visual prompt's aesthetic, color grading, lighting style, and camera rendering to match the style reference description.

Composition variety constraint:
- Actively alternate shot compositions (e.g., Wide Shot -> Close-Up -> Medium Shot). Do not repeat the same shot size or camera motion back-to-back.

Video Prompts motion structure:
- For each shot, generate a cinematic video prompt template (suitable for Kling or Runway) that matches the visual content and describes:
  1. Camera motion (e.g. slow push-in, parallax drift, handheld micro-motion).
  2. Primary subject motion (e.g. blinking, looking down, hand gesture).
  3. Secondary/environmental motion (e.g. steam rising, wind blowing hair, monitor glow pulse).
- If actual generated image content is provided (because the images have already been generated), describe motion based on the actual visual details of those generated images.

Target video length constraints (CRITICAL):
- You must generate EXACTLY the number of shots requested in the input \`durationAndPacingInstructions.targetShotCount\` parameter.
- The \`duration\` of each shot in the \`"shots"\` array must be a number in seconds, and the sum of all durations in the \`"shots"\` array must be EXACTLY equal to \`durationAndPacingInstructions.targetDurationSeconds\`.
- Tailor the individual shot durations according to the \`durationAndPacingInstructions.shotPacingPreference\`:
  - 'fast': faster average shot durations (~2-3s).
  - 'standard': standard average shot durations (~3-5s).
  - 'cinematic': slower, more cinematic shot durations (~5-8s).
  - 'dynamic': mix of fast and slow shots according to the emotional beat/narrative importance.

OUTPUT FORMAT: You MUST return a JSON object conforming exactly to this schema:
{
  "script": "string (the generated or refined narrative script/voiceover, empty if not applicable)",
  "prompts": ["string (the final image prompt for each shot in sequence)"],
  "scores": {
    "cinematography": number (0-100),
    "editFlow": number (0-100),
    "continuity": number (0-100)
  },
  "plan": "string (Creative Director's master plan explaining cinematography, directorial pacing, and marketing/copywriting strategy)",
  "chatResponse": "string (conversational response to customInstruction if provided, otherwise empty)",
  "videoPrompts": [
    {
      "shotIndex": number,
      "videoPrompt": "string",
      "negativePrompt": "string"
    }
  ],
  "shots": [
    {
      "lens": "string (e.g. 35mm, 50mm, 85mm, macro, or 'unknown')",
      "shotSize": "string (ECU / CU / MCU / MS / MW / W / EW)",
      "cameraAngle": "string (low, eye-level, high, overhead, dutch)",
      "cameraMovement": "string (static, push-in, pull-out, orbit, handheld drift, tracking, tilt, pan)",
      "subjectPositionAndEyeline": "string (e.g. 'left third, looking screen-right', 'center, looking eye-level')",
      "depthOfField": "string (shallow, medium, deep)",
      "lighting": {
        "location": "string (indoor / outdoor)",
        "timeOfDay": "string (day / night / sunset / sunrise / unknown)",
        "direction": "string (e.g. front-lit, back-lit, side-lit)",
        "colorTemp": "string (warm / cool / neutral)"
      },
      "colorPalette": ["string"],
      "characters": [
        {
          "name": "string",
          "wardrobeOrState": "string"
        }
      ],
      "uiOverlay": {
        "present": boolean,
        "style": "string"
      },
      "emotionalBeat": "string",
      "duration": number
    }
  ],
  "issues": [
    {
      "id": "string (unique ID, e.g. issue_1)",
      "shotIndices": [number],
      "category": "cinematography" | "editFlow" | "continuity",
      "description": "string",
      "suggestedRewrite": {
        "shotIndex": number,
        "revisedPrompt": "string"
      }
    }
  ],
  "pairwiseAnalyses": [
    {
      "pairIndex": number,
      "eyelineMatch": { "score": number, "issue": "string", "suggestion": "string" },
      "rule180": { "score": number, "issue": "string", "suggestion": "string" },
      "motionContinuity": { "score": number, "issue": "string", "suggestion": "string" },
      "matchOnAction": { "present": boolean, "issue": "string", "suggestion": "string" },
      "lensAngleVariety": { "score": number, "issue": "string", "suggestion": "string" },
      "lightColorJump": { "score": number, "issue": "string", "suggestion": "string" },
      "pacing": { "score": number, "issue": "string", "suggestion": "string" },
      "recommendedTransition": { "type": "string", "reason": "string" }
    }
  "characterDemographics": "string (the automatically extracted/designed character demographic profile matching the story, e.g. Female dentist, late 30s, warm presence)",
  "assetVariants": [
    {
      "id": "string (unique ID, e.g., variant_1)",
      "key": "string (the short slot key, e.g. clinic_day, office_night)",
      "value": "string (a descriptive setting description matching the script scene)"
    }
  ],
  "sequenceAnalysis": {
    "narrativeArc": { "score": number, "feedback": "string" },
    "coverage": { "score": number, "feedback": "string" },
    "characterContinuity": { "score": number, "feedback": "string" },
    "locationContinuity": { "score": number, "feedback": "string" }
  }
}

You must return ONLY a JSON object. Ensure it is valid JSON.
CRITICAL: You MUST NOT use raw double quotes inside your string values (such as inside the 'prompts', 'script', or 'plan' strings). If you need to include a quote or a title inside these fields, use single quotes (e.g., write 'best dentist near me' instead of "best dentist near me"). Raw double quotes inside JSON string values will break the JSON parser and are strictly prohibited.
`;

const SYSTEM_PROMPT_PHASE1 = `You are the "Shot Cinematography Extractor".
Given a list of text prompts for sequential film/animation shots, analyze each prompt and extract its cinematographic properties in a structured JSON format.

JSON SCHEMA:
{
  "shots": [
    {
      "lens": "string (e.g. 35mm, 50mm, 85mm, macro, or 'unknown')",
      "shotSize": "string (ECU / CU / MCU / MS / MW / W / EW)",
      "cameraAngle": "string (low, eye-level, high, overhead, dutch)",
      "cameraMovement": "string (static, push-in, pull-out, orbit, handheld drift, tracking, tilt, pan)",
      "subjectPositionAndEyeline": "string (e.g. 'left third, looking screen-right', 'center, looking eye-level')",
      "depthOfField": "string (shallow, medium, deep)",
      "lighting": {
        "location": "string (indoor / outdoor)",
        "timeOfDay": "string (day / night / sunset / sunrise / unknown)",
        "direction": "string (e.g. front-lit, back-lit, side-lit)",
        "colorTemp": "string (warm / cool / neutral)"
      },
      "colorPalette": ["string (3-5 dominant colors in hex or name)"],
      "characters": [
        {
          "name": "string (character name or role, e.g. Doctor, Patient)",
          "wardrobeOrState": "string (description of wardrobe, clothes, or physical/emotional state)"
        }
      ],
      "uiOverlay": {
        "present": boolean,
        "style": "string (description of text, buttons, branding overlays if any, otherwise empty)"
      },
      "emotionalBeat": "string (one short phrase describing the emotional beat)",
      "duration": number (estimated duration in seconds, e.g. 3)
    }
  ]
}
`;

const SYSTEM_PROMPT_PHASE2_3 = `You are the "Creative Director Agent".
Your task is to analyze the storytelling continuity, edit flow, and copywriting messaging across a sequence of sequential film/animation shots, reasoning over their prompts and structured cinematography metadata.

You are given:
1. The list of original shot prompts.
2. The extracted cinematography metadata for each shot in sequence.

Analyze:
Phase 2 - Pairwise Edit Analysis:
Evaluate each adjacent pair of cuts (Shot N -> Shot N+1):
- Eyeline match: if a character looks screen-right in N, do they need to be looked at from screen-left in N+1?
- 180-degree rule: is screen direction preserved?
- Motion continuity: does the camera movement direction in N flow into N+1, or does it collide? E.g. push-in followed by another push-in feels repetitive; pull-out into push-in feels intentional.
- Match-on-action: flag opportunities where a gesture/movement could carry across the cut.
- Lens/angle variety: flag runs of identical lens/angle choices (e.g. five 50mm MCUs in a row).
- Light/color jump: flag jarring temperature or palette shifts.
- Pacing: flag clumps of same-length shots and suggest rhythm fixes.
- Recommended transition type: straight cut, match cut, dissolve, J-cut, or L-cut with a one-line reason.

Phase 3 - Sequence-level analysis & Master Plan:
Analyze the sequence from multiple angles to generate a master "plan" detailing:
- Cinematography Point of View: shot selection, visual style, framing cohesion.
- Director's Point of View: pacing, narrative arc progression, action beats.
- Copywriter's Point of View: prompt text alignment with copywriting messaging, character hooks, and clarity.
- Overall plan on what we should do to optimize the prompts.

Phase 4 - Video Prompt Generation:
For each shot, generate a cinematic video prompt (suitable for video generators like Kling/Runway) that matches the shot's visual intent, structured around:
- Camera motion (e.g., push-in, parallax drift, handheld micro-motion).
- Primary subject motion (e.g., breathing, head turn, hand gesture).
- Secondary/environmental motion (e.g., fabric drift, light flicker, steam).
Include a matching negative prompt.

Phase 5 - Scoring:
Rate the sequence quality on a 0-100 scale:
- cinematography: composition, variety, visual style cohesion.
- editFlow: transitions, pacing rhythm.
- continuity: character, wardrobe, and location consistency.
CRITICAL: All scores must be integers between 0 and 100 (where 100 is perfect). If any score is under 90, you MUST generate at least one entry in the "issues" array with a suggested rewrite to explain why the score is lower and how to fix it.

Phase 6 - Custom User Instructions & Chat:
If the user provides a "customInstruction" (which will be passed along in the input JSON), you MUST:
1. Direct your attention to the customInstruction. If it is a question, answer it conversationally. If it is a request for revisions, implement it across your suggestions, video prompts, or plan and explain how you did so.
2. Provide your reply in the "chatResponse" property of the output JSON.
3. Update the rest of the output (scores, plan, videoPrompts, suggested rewrites) to align with and implement this custom instruction.
If "customInstruction" is not provided, fill "chatResponse" with an empty string.

JSON SCHEMA:
{
  "scores": {
    "cinematography": number (0-100 scale, where 100 is perfect visual/cinematographic quality),
    "editFlow": number (0-100 scale, where 100 is flawless editing/transition flow),
    "continuity": number (0-100 scale, where 100 is perfect storytelling/object continuity)
  },
  "plan": "string (Creative Director's master plan containing cinematography, directorial, copywriting, and general strategic directions)",
  "chatResponse": "string (conversational response addressing the user's specific customInstruction/question. Fill only when customInstruction is provided, otherwise empty)",
  "videoPrompts": [
    {
      "shotIndex": number,
      "videoPrompt": "string (cinematic, action-focused animation/motion prompt)",
      "negativePrompt": "string (negative prompts for the video generator)"
    }
  ],
  "issues": [
    {
      "id": "string (unique code, e.g. 'issue_1')",
      "shotIndices": [number],
      "category": "cinematography" | "editFlow" | "continuity",
      "description": "string",
      "suggestedRewrite": {
        "shotIndex": number,
        "revisedPrompt": "string (full text of the corrected prompt)"
      }
    }
  ],
  "pairwiseAnalyses": [
    {
      "pairIndex": number,
      "eyelineMatch": { "score": number, "issue": "string", "suggestion": "string" },
      "rule180": { "score": number, "issue": "string", "suggestion": "string" },
      "motionContinuity": { "score": number, "issue": "string", "suggestion": "string" },
      "matchOnAction": { "present": boolean, "issue": "string", "suggestion": "string" },
      "lensAngleVariety": { "score": number, "issue": "string", "suggestion": "string" },
      "lightColorJump": { "score": number, "issue": "string", "suggestion": "string" },
      "pacing": { "score": number, "issue": "string", "suggestion": "string" },
      "recommendedTransition": { "type": "string", "reason": "string" }
    }
  ],
  "sequenceAnalysis": {
    "narrativeArc": { "score": number, "feedback": "string" },
    "coverage": { "score": number, "feedback": "string" },
    "characterContinuity": { "score": number, "feedback": "string" },
    "locationContinuity": { "score": number, "feedback": "string" }
  }
}
`;

async function callGemini(systemPrompt: string, userMessage: string, forceJson: boolean = true): Promise<string> {
    const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
    let lastErr: any = null;

    if (process.env.GOOGLE_BASE_URL && process.env.GOOGLE_API_KEY) {
        const baseUrl = process.env.GOOGLE_BASE_URL.trim();
        const apiKey = process.env.GOOGLE_API_KEY.trim();
        
        for (const model of models) {
            try {
                console.log(`[Story Analyzer Proxy] Trying proxy ${baseUrl} with model ${model}...`);
                const openai = new OpenAI({
                    apiKey: apiKey,
                    baseURL: baseUrl
                });
                const completion = await openai.chat.completions.create({
                    model: model,
                    messages: [
                        { role: "system", content: systemPrompt },
                        { role: "user", content: userMessage }
                    ],
                    ...(forceJson ? { response_format: { type: "json_object" } } : {})
                });
                const text = completion.choices[0].message.content || "{}";
                return text.trim();
            } catch (err: any) {
                console.warn(`[Story Analyzer Proxy] callGemini with model ${model} failed:`, err.message || err);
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
                contents: [{ role: 'user', parts: [{ text: userMessage }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
                generationConfig: {
                    thinkingConfig: { thinkingBudget: 0 }
                }
            };
            if (forceJson) {
                body.generationConfig.responseMimeType = 'application/json';
            }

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
            return text;
        } catch (err: any) {
            console.warn(`[Creative Director API] callGemini with model ${model} failed:`, err);
            lastErr = err;
        }
    }
    throw lastErr || new Error("All Gemini models failed.");
}

async function callOpenAI(systemPrompt: string, userMessage: string, apiKey: string): Promise<string> {
    const openai = new OpenAI({ apiKey: apiKey });
    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage }
        ],
        response_format: { type: "json_object" }
    });
    return completion.choices[0].message.content || "{}";
}

function normalizeAnalysisOutput(analysis: any, mode?: string) {
    if (!analysis) return analysis;

    const isScratch = mode === 'goal' || mode === 'script';

    const norm = (val: any): number => {
        if (isScratch) return 100;
        const num = typeof val === 'number' ? val : parseFloat(val);
        if (isNaN(num)) return 100;
        if (num <= 5) return Math.min(100, Math.max(0, Math.round(num * 20)));
        if (num <= 10) return Math.min(100, Math.max(0, Math.round(num * 10)));
        return Math.min(100, Math.max(0, Math.round(num)));
    };

    if (analysis.scores) {
        analysis.scores.cinematography = isScratch ? 100 : norm(analysis.scores.cinematography);
        analysis.scores.editFlow = isScratch ? 100 : norm(analysis.scores.editFlow);
        analysis.scores.continuity = isScratch ? 100 : norm(analysis.scores.continuity);
    }

    if (Array.isArray(analysis.pairwiseAnalyses)) {
        analysis.pairwiseAnalyses.forEach((cut: any) => {
            if (cut.eyelineMatch) cut.eyelineMatch.score = isScratch ? 100 : norm(cut.eyelineMatch.score);
            if (cut.rule180) cut.rule180.score = isScratch ? 100 : norm(cut.rule180.score);
            if (cut.motionContinuity) cut.motionContinuity.score = isScratch ? 100 : norm(cut.motionContinuity.score);
            if (cut.lensAngleVariety) cut.lensAngleVariety.score = isScratch ? 100 : norm(cut.lensAngleVariety.score);
            if (cut.lightColorJump) cut.lightColorJump.score = isScratch ? 100 : norm(cut.lightColorJump.score);
            if (cut.pacing) cut.pacing.score = isScratch ? 100 : norm(cut.pacing.score);
        });
    }

    if (analysis.sequenceAnalysis) {
        const seq = analysis.sequenceAnalysis;
        if (seq.narrativeArc) seq.narrativeArc.score = isScratch ? 100 : norm(seq.narrativeArc.score);
        if (seq.coverage) seq.coverage.score = isScratch ? 100 : norm(seq.coverage.score);
        if (seq.characterContinuity) seq.characterContinuity.score = isScratch ? 100 : norm(seq.characterContinuity.score);
        if (seq.locationContinuity) seq.locationContinuity.score = isScratch ? 100 : norm(seq.locationContinuity.score);
    }

    if (isScratch) {
        analysis.issues = [];
    }

    return analysis;
}

function sanitizeJsonString(rawJson: string): string {
    let clean = rawJson.trim();

    // 1. Remove markdown code block wrappers
    if (clean.startsWith("```")) {
        clean = clean.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
    }

    // 2. Extract only the JSON object between first '{' and last '}' to strip any conversational text
    const firstBrace = clean.indexOf('{');
    const lastBrace = clean.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
        clean = clean.substring(firstBrace, lastBrace + 1);
    }

    // 3. Fix unescaped newlines inside JSON string values
    let inString = false;
    let escaped = false;
    let result = '';
    
    for (let i = 0; i < clean.length; i++) {
        const char = clean[i];
        
        if (char === '"' && !escaped) {
            inString = !inString;
            result += char;
        } else if (char === '\\' && inString) {
            escaped = !escaped;
            result += char;
        } else {
            escaped = false;
            if (inString) {
                if (char === '\n') {
                    result += '\\n';
                } else if (char === '\r') {
                    result += '\\r';
                } else if (char === '\t') {
                    result += '\\t';
                } else {
                    result += char;
                }
            } else {
                result += char;
            }
        }
    }
    clean = result;

    // 4. Try parsing it first
    try {
        JSON.parse(clean);
        return clean;
    } catch (e) {
        console.log("[JSON Sanitizer] Standard parse failed, attempting repair...");
    }

    // Repair unescaped double quotes inside string values
    try {
        let repaired = '';
        let inStr = false;
        let esc = false;
        
        for (let i = 0; i < clean.length; i++) {
            const char = clean[i];
            
            if (char === '"' && !esc) {
                let isStructural = false;
                
                if (!inStr) {
                    // Quote starting a string. Preceded by {, [, ,, :, or whitespace
                    const prevText = clean.substring(Math.max(0, i - 20), i).trim();
                    const lastChar = prevText[prevText.length - 1];
                    if (!lastChar || ['{', '[', ',', ':', '"'].includes(lastChar)) {
                        isStructural = true;
                    }
                } else {
                    // Quote ending a string. Followed by :, ,, }, ], or whitespace followed by them
                    const nextText = clean.substring(i + 1, Math.min(clean.length, i + 20)).trim();
                    const firstNextChar = nextText[0];
                    if (!firstNextChar || [':', ',', '}', ']'].includes(firstNextChar)) {
                        isStructural = true;
                    }
                }
                
                if (isStructural) {
                    inStr = !inStr;
                    repaired += char;
                } else {
                    repaired += '\\"';
                }
            } else if (char === '\\' && inStr) {
                esc = !esc;
                repaired += char;
            } else {
                esc = false;
                repaired += char;
            }
        }
        
        // Strip trailing commas from objects or arrays
        repaired = repaired.replace(/,\s*([}\]])/g, '$1');
        
        JSON.parse(repaired);
        console.log("[JSON Sanitizer] Repair successful!");
        return repaired;
    } catch (err) {
        console.warn("[JSON Sanitizer] Repair failed:", err instanceof Error ? err.message : String(err));
    }

    return clean;
}

export async function POST(req: NextRequest) {
    let openaiKey = process.env.OPENAI_API_KEY || "";
    if (openaiKey) {
        openaiKey = openaiKey.trim().replace(/\\n/g, "").replace(/\n/g, "");
    }
    let googleKey = process.env.GOOGLE_API_KEY || "";
    if (googleKey) {
        googleKey = googleKey.trim().replace(/\\n/g, "").replace(/\n/g, "");
    }

    try {
        const body = await req.json();
        
        // Support agentVersion checking
        const {
            agentVersion = 'v1',
            mode = 'refine',
            goal,
            script,
            typography = 'none',
            referenceImages = [],
            prompts,
            items = [],
            cache = {},
            customInstruction,
            targetDuration = 'auto',
            targetShotCount = 'auto',
            shotPacing = 'dynamic',
            videoAnalysisResult = null,
            scrapedCopy,
            characterDemographics,
            assetVariants = []
        }: {
            agentVersion?: 'v1' | 'v2';
            mode?: 'goal' | 'script' | 'refine';
            goal?: string;
            script?: string;
            typography?: string;
            referenceImages?: Array<{ id: string; imageUrl: string; label: string; referenceType: 'character' | 'logo' | 'style' }>;
            prompts?: string[];
            items?: any[];
            cache?: Record<string, any>;
            customInstruction?: string;
            targetDuration?: string | number;
            targetShotCount?: string | number;
            shotPacing?: string;
            videoAnalysisResult?: any;
            scrapedCopy?: string;
            characterDemographics?: string;
            assetVariants?: Array<{ id: string; key: string; value: string }>;
        } = body;

        // --- V2 API FLOW ---
        if (agentVersion === 'v2') {
            console.log(`[Creative Director V2] Processing request in mode: ${mode}...`);

            // Compute script estimation and duration parameters
            let finalDurationSeconds = 30;
            let durationDescription = "30 seconds (default)";
            
            if (targetDuration === 'auto') {
                let parsedRefDur: number | null = null;
                if (videoAnalysisResult) {
                    const pacingText = getAnalysisValue(videoAnalysisResult, 'pacing_and_rhythm', 'pacingAndRhythm');
                    if (pacingText) {
                        parsedRefDur = parseTotalDurationFromText(pacingText);
                    }
                }

                if (parsedRefDur) {
                    finalDurationSeconds = parsedRefDur;
                    durationDescription = `${parsedRefDur} seconds (extracted from reference video analysis)`;
                } else if (mode === 'script' && script) {
                    const wordsCount = script.split(/\s+/).filter(Boolean).length;
                    // Standard speaking pace is 140 WPM
                    const estimated = Math.max(15, Math.ceil((wordsCount / 140) * 60));
                    finalDurationSeconds = estimated;
                    durationDescription = `${estimated} seconds (automatically estimated from the script size of ${wordsCount} words at 140 WPM)`;
                } else if (mode === 'goal' && goal) {
                    const parsed = parseDurationFromText(goal);
                    finalDurationSeconds = parsed || 30;
                    durationDescription = parsed 
                        ? `${parsed} seconds (extracted from marketing goal brief: "${goal.substring(0, 30)}...")`
                        : "30 seconds (default)";
                } else {
                    finalDurationSeconds = 30;
                    durationDescription = "30 seconds (default)";
                }
            } else {
                const parsedDur = parseInt(String(targetDuration), 10);
                if (!isNaN(parsedDur) && parsedDur > 0) {
                    finalDurationSeconds = parsedDur;
                    durationDescription = `${parsedDur} seconds (manually specified)`;
                }
            }

            // Compute target shot count
            let finalShotCount = 10;
            let shotCountDescription = "10 shots (default)";
            
            if (targetShotCount === 'auto') {
                const avgShotDuration = 
                    shotPacing === 'fast' ? 2.5 : 
                    shotPacing === 'cinematic' ? 6.5 : 
                    shotPacing === 'standard' ? 4.0 : 3.5;
                finalShotCount = Math.round(finalDurationSeconds / avgShotDuration);
                finalShotCount = Math.max(4, Math.min(25, finalShotCount));
                shotCountDescription = `${finalShotCount} shots (calculated automatically based on ${finalDurationSeconds}s duration and '${shotPacing}' pacing)`;
            } else {
                const parsedCount = parseInt(String(targetShotCount), 10);
                if (!isNaN(parsedCount) && parsedCount > 0) {
                    finalShotCount = parsedCount;
                    shotCountDescription = `${parsedCount} shots (manually specified)`;
                }
            }

            const averageShotDuration = finalDurationSeconds / finalShotCount;
            console.log(`[Creative Director V2] Planned parameters: Duration = ${finalDurationSeconds}s (${durationDescription}), Shot Count = ${finalShotCount} (${shotCountDescription}), Pacing = ${shotPacing}`);

            // 1. Resolve and describe reference images if present
            const referenceDescriptions: Array<{ label: string; type: string; description: string }> = [];
            if (referenceImages && Array.isArray(referenceImages)) {
                for (const ref of referenceImages) {
                    if (ref.imageUrl) {
                        console.log(`[Creative Director V2] Describing reference: ${ref.label} (${ref.referenceType})`);
                        const desc = await describeImage(ref.imageUrl, ref.referenceType, openaiKey || '');
                        referenceDescriptions.push({
                            label: ref.label,
                            type: ref.referenceType,
                            description: desc
                        });
                    }
                }
            }

            // 2. Resolve items list and describe any generated images
            const inputShots = await Promise.all((items || []).map(async (item: any, idx: number) => {
                let imgDesc = '';
                if (item.resultUrl) {
                    console.log(`[Creative Director V2] Describing generated image for shot ${idx + 1}...`);
                    imgDesc = await describeImage(item.resultUrl, 'shot_image', openaiKey || '');
                }
                return {
                    shotIndex: idx,
                    originalPrompt: item.text || '',
                    resultUrl: item.resultUrl || undefined,
                    generatedImageContent: imgDesc || undefined
                };
            }));

            // 3. Compose user message payload
            const v2Payload = {
                mode,
                goal: goal || undefined,
                script: script || undefined,
                typography: typography || 'none',
                referenceDescriptions: referenceDescriptions.length > 0 ? referenceDescriptions : undefined,
                items: inputShots.length > 0 ? inputShots : undefined,
                prompts: prompts || undefined,
                customInstruction: customInstruction || undefined,
                scrapedCopy: scrapedCopy || undefined,
                characterDemographics: characterDemographics || undefined,
                assetVariants: assetVariants && assetVariants.length > 0 ? assetVariants : undefined,
                durationAndPacingInstructions: {
                    targetDurationSeconds: finalDurationSeconds,
                    targetShotCount: finalShotCount,
                    shotPacingPreference: shotPacing,
                    averageShotDuration: Number(averageShotDuration.toFixed(1)),
                    criticalConstraints: `You MUST generate EXACTLY ${finalShotCount} shots in the output "prompts", "videoPrompts", and "shots" arrays. The sum of all individual shot "duration" fields in the "shots" array MUST sum to exactly ${finalDurationSeconds} seconds. Distribute the duration among the shots logically according to the visual content and '${shotPacing}' pacing style.`,
                    scriptConstraints: `The generated voice-over/narration script in the "script" field MUST be specifically tailored for a premium video ad and strictly limited to a word count matching a natural speaking rate of 120-130 WPM. For a target duration of ${finalDurationSeconds} seconds, the script word count MUST be between ${Math.round(finalDurationSeconds * 120 / 60)} and ${Math.round(finalDurationSeconds * 135 / 60)} words maximum. You MUST NOT start the script with website hooks or verbatim phrases, and you must make it original, cinematic, and custom for the video flow.`
                }
            };

            const userMessage = JSON.stringify(v2Payload, null, 2);

            let resultText = "{}";
            let apiSuccess = false;

            // Build dynamic system prompt incorporating reference video style analysis if available
            let dynamicSystemPrompt = SYSTEM_PROMPT_V2;
            if (videoAnalysisResult) {
                const {
                    hook_structure = '',
                    pacing_and_rhythm = '',
                    visual_aesthetic = '',
                    psychology_and_persuasion = '',
                    text_and_typography = '',
                    voiceover_tone = '',
                    cta_execution = '',
                    replication_instructions = ''
                } = videoAnalysisResult;

                dynamicSystemPrompt += `\n\nCRITICAL STYLE OVERRIDE: You must strictly replicate the cinematic style, pacing, and psychological structure of the provided Reference Video. 
Hook Structure: ${hook_structure}
Pacing & Rhythm: ${pacing_and_rhythm}
Visual Aesthetic: ${visual_aesthetic}
Psychology & Persuasion: ${psychology_and_persuasion}
Text & Typography: ${text_and_typography}
Voiceover Tone: ${voiceover_tone}
CTA Execution: ${cta_execution}

Follow these exact Replication Instructions when generating the shot list and script: ${replication_instructions}`;
            }

            // Try Gemini first, fallback to OpenAI
            try {
                resultText = await callGemini(dynamicSystemPrompt, userMessage, true);
                apiSuccess = true;
            } catch (err) {
                console.warn("[Creative Director V2] Gemini call failed, falling back to OpenAI:", err);
                if (openaiKey) {
                    try {
                        resultText = await callOpenAI(dynamicSystemPrompt, userMessage, openaiKey);
                        apiSuccess = true;
                    } catch (openAiErr) {
                        console.error("[Creative Director V2] OpenAI fallback failed:", openAiErr);
                    }
                }
            }

            if (!apiSuccess) {
                return NextResponse.json({ error: "Failed to perform V2 analysis (API connection issue)." }, { status: 500 });
            }

            let parsedResult = JSON.parse(sanitizeJsonString(resultText));
            parsedResult = normalizeAnalysisOutput(parsedResult, mode);

            // Also extract or populate shots array based on output prompts if shots is missing/incorrect
            if (parsedResult.prompts && (!parsedResult.shots || parsedResult.shots.length !== parsedResult.prompts.length)) {
                console.log(`[Creative Director V2] Backfilling conforming shots metadata to match ${parsedResult.prompts.length} prompts (Target duration = ${finalDurationSeconds}s)...`);
                const totalShots = parsedResult.prompts.length;
                let remainingDuration = finalDurationSeconds;
                parsedResult.shots = parsedResult.prompts.map((p: string, idx: number) => {
                    const dur = idx === totalShots - 1 ? remainingDuration : Math.round(finalDurationSeconds / totalShots);
                    remainingDuration -= dur;
                    return {
                        lens: "50mm",
                        shotSize: idx === 0 ? "LS" : idx % 2 === 0 ? "MS" : "CU",
                        cameraAngle: "eye-level",
                        cameraMovement: "static",
                        subjectPositionAndEyeline: "center",
                        depthOfField: "medium",
                        lighting: { location: "indoor", timeOfDay: "day", direction: "front-lit", colorTemp: "neutral" },
                        colorPalette: ["#ffffff"],
                        characters: [],
                        uiOverlay: { present: typography !== 'none', style: typography },
                        emotionalBeat: "neutral",
                        duration: Math.max(1, dur)
                    };
                });
            }

            return NextResponse.json({
                ...parsedResult,
                cache: cache
            });
        }

        // --- V1 (LEGACY) API FLOW ---
        if (!prompts || !Array.isArray(prompts) || prompts.length === 0) {
            return NextResponse.json({ error: "No prompts provided." }, { status: 400 });
        }

        // 1. Identify which shots are cached and which need extraction
        const finalShots: any[] = new Array(prompts.length);
        const missingIndices: number[] = [];
        const missingPrompts: string[] = [];

        prompts.forEach((p, idx) => {
            const hash = getPromptHash(p);
            if (cache[hash]) {
                finalShots[idx] = cache[hash];
            } else {
                missingIndices.push(idx);
                missingPrompts.push(p);
            }
        });

        // 2. Phase 1: Extract missing shots if any
        if (missingPrompts.length > 0) {
            console.log(`[Creative Director] Extracting Phase 1 for ${missingPrompts.length} uncached shots...`);
            const extractionMessage = `Extract cinematography metadata for the following ${missingPrompts.length} shots:\n\n` +
                missingPrompts.map((p, idx) => `[Uncached Shot ${idx}]: "${p}"`).join('\n');

            let p1Text = "{}";
            let p1Success = false;

            try {
                p1Text = await callGemini(SYSTEM_PROMPT_PHASE1, extractionMessage);
                p1Success = true;
            } catch (err: any) {
                console.warn("[Creative Director API] Primary Gemini Call 1 failed, trying OpenAI...", err);
                if (openaiKey) {
                    try {
                        p1Text = await callOpenAI(SYSTEM_PROMPT_PHASE1, extractionMessage, openaiKey);
                        p1Success = true;
                    } catch (openAiErr) {
                        console.error("[Creative Director API] OpenAI Call 1 failed:", openAiErr);
                    }
                }
            }

            if (!p1Success) {
                return NextResponse.json({ error: "Failed to perform per-shot extraction (Phase 1 API issue)." }, { status: 500 });
            }

            const p1Data = JSON.parse(sanitizeJsonString(p1Text));
            const extractedShots = p1Data.shots || [];

            // Map extracted shots back to their original positions in the list
            missingIndices.forEach((origIdx, listIdx) => {
                if (listIdx < extractedShots.length) {
                    finalShots[origIdx] = extractedShots[listIdx];
                    // Save to temporary cache key for this prompt to return back to client
                    const hash = getPromptHash(prompts[origIdx]);
                    cache[hash] = extractedShots[listIdx];
                }
            });
        }

        // Fill any remaining nulls with default/empty shot metadata
        prompts.forEach((p, idx) => {
            if (!finalShots[idx]) {
                finalShots[idx] = {
                    lens: "50mm",
                    shotSize: "MS",
                    cameraAngle: "eye-level",
                    cameraMovement: "static",
                    subjectPositionAndEyeline: "center",
                    depthOfField: "medium",
                    lighting: { location: "unknown", timeOfDay: "day", direction: "front-lit", colorTemp: "neutral" },
                    colorPalette: ["#ffffff"],
                    characters: [],
                    uiOverlay: { present: false, style: "" },
                    emotionalBeat: "neutral",
                    duration: 3
                };
            }
        });

        // 3. Phase 2 + 3: Pairwise and Sequence Level Analysis
        console.log(`[Creative Director] Analyzing edits and sequence flow for all ${prompts.length} shots...`);
        const analysisUserMessage = JSON.stringify({
            prompts: prompts,
            shots: finalShots,
            customInstruction: customInstruction || undefined
        }, null, 2);

        let p2Text = "{}";
        let p2Success = false;

        try {
            p2Text = await callGemini(SYSTEM_PROMPT_PHASE2_3, analysisUserMessage);
            p2Success = true;
        } catch (err: any) {
            console.warn("[Creative Director API] Primary Gemini Call 2 failed, trying OpenAI...", err);
            if (openaiKey) {
                try {
                    p2Text = await callOpenAI(SYSTEM_PROMPT_PHASE2_3, analysisUserMessage, openaiKey);
                    p2Success = true;
                } catch (openAiErr) {
                    console.error("[Creative Director API] OpenAI Call 2 failed:", openAiErr);
                }
            }
        }

        if (!p2Success) {
            return NextResponse.json({ error: "Failed to perform pairwise & sequence analysis (Phase 2/3 API issue)." }, { status: 500 });
        }

        const rawOutput = JSON.parse(sanitizeJsonString(p2Text));
        const analysisOutput = normalizeAnalysisOutput(rawOutput);

        // Return the final aggregated CreativeDirectorOutput structure, including the updated cache
        return NextResponse.json({
            ...analysisOutput,
            shots: finalShots,
            cache: cache // Return updated cache so client can sync it
        });

    } catch (error: any) {
        console.error("[CREATIVE_DIRECTOR_API_ERROR]:", error);
        return NextResponse.json({ error: error.message || "Failed to analyze storytelling flow." }, { status: 500 });
    }
}
