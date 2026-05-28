
import { NextRequest, NextResponse } from 'next/server';
import { ProductStrategyData, HolisticStrategyItem, RawShopperSignal, PsychologyLayer } from '@/lib/types';
import OpenAI from 'openai';

// Force usage of environment variable for API Key
// Moved inside handler for lazy initialization at runtime

// STAGE 1: V8 INSIGHT MINER (V2.1 Spec)
const STAGE_1_2_PROMPT = `
You are the "V8 Insight Miner" (Stage 1 of Amazon Creative Engine v2.1).

INPUT: Amazon title, bullets, description, reviews.

GOAL: Extract 12–15 RAW_INSIGHTS.

RULES:
- One insight = one atomic sellable angle (max 12 words).
- Must be visually demonstrable.
- No grouping.
- No summarizing.
- Must include angles from:
  A) Customer signals (complaints, praise, unmet expectations)
  B) Product physics / usage context
  C) Category norms / buyer expectations

Before keeping an insight, ask:
"Can this be clearly shown in an image?"
If not, discard.

OUTPUT FORMAT:
Return a JSON object: { "raw_signals": [ ... ] }
Each signal: { id, title, detail, evidence_hint, shopper_emotion, confidence }
`;

// STAGE 2: V9 STRATEGY DIRECTOR (V2.1 Spec)
const STAGE_3_4_5_PROMPT = `
You are the "V9 Strategy Director" (Stage 2 of Amazon Creative Engine v2.1).

INPUT: RAW_INSIGHTS

GOAL: Produce 6–8 Strategy Items.

Each Strategy Item must include:
- marketing_role
- headline (5–9 words)
- subheadline (max 12 words, one sentence)
- visual_moment (concrete, filmable moment)
- objection (internal use only, not displayed)

────────────────
CRITICAL RULES
────────────────

HEADLINES:
- Must be benefit-positive or relief-based.
- Must promise an outcome.
- Must NOT be first-person.
- Must NOT be negative emotional framing.
- Must NOT use words like: dread, hate, worst, awful, disgusting.
- Must NOT sound like a complaint.
- No commas.
- No quotes.
- No generic single-word headlines (Design, Quality, Premium).

MANDATORY PROCESS:

STAGE 2A — OBJECTION CAPTURE
Write the buyer fear/desire internally.
Example:
Objection: "Brushing hurts and pets fight it"

STAGE 2B — BENEFIT REFRAME (REQUIRED)
Convert the objection into a benefit promise.

Problem → Promise.
Fear → Relief.
Complaint → Outcome.

Example:
Headline: "Gentle Detangling Without Painful Tugs"
Subheadline: "Mats loosen smoothly for easier brushing."

STAGE 2C — VISUAL ANCHORING
Define a clearly photographable scene.
Bad: "Durability"
Good: "Comb glides through mat; fur separates cleanly."

Select only the strongest 6–8 distinct angles.

OUTPUT FORMAT:
Return a JSON object: { "holistic_items": [ ... ] }
Each item: { 
    id, 
    theme, 
    headline,
    subheadline,
    bullets, 
    is_secondary, 
    visual_moment, 
    role, 
    design_tokens, 
    psychology: { emotional_trigger, buyer_self_talk, raw_insight, human_fear_or_desire, social_risk_or_gain, emotional_visual_cue } 
}
`;

export async function POST(req: NextRequest) {
    const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
    });
    try {
        const { data }: { data: ProductStrategyData } = await req.json();

        if (!data) {
            return NextResponse.json({ error: "No data provided" }, { status: 400 });
        }

        // Prepare Multi-Source Context
        // Prepare Multi-Source Context with Safe Navigation (Fixes 500 Error on missing keys)
        const context = JSON.stringify({
            customer_voice: (data.reviewInsights || []).slice(0, 15),
            // Fallback: If conversionDrivers is missing, use productImprovements
            product_reality: (data.conversionDrivers || data.productImprovements || []).slice(0, 15),
            // Fallback: If conversionBlockers is missing, reuse reviewInsights (often contains blockers)
            category_friction: (data.conversionBlockers || data.reviewInsights || []).slice(0, 15)
        });

        // --- STAGE 1 & 2: FAN-OUT ---
        console.log(`[V9 Pipeline] Starting Stage 1 & 2: Multi-Source Mining... Context Length: ${context.length}`);
        let rawSignals: RawShopperSignal[] = [];
        let miningAttempts = 0;

        while (rawSignals.length < 12 && miningAttempts < 2) {
            miningAttempts++;
            try {
                const mineCompletion = await openai.chat.completions.create({
                    model: "gpt-4o",
                    messages: [
                        { role: "system", content: STAGE_1_2_PROMPT },
                        { role: "user", content: `Mine 12+ Raw Insights (Attempt ${miningAttempts}) from:\n${context}` }
                    ],
                    response_format: { type: "json_object" }
                });

                console.log("[V9 Debug] OpenAI Raw Response:", mineCompletion.choices[0].message.content?.slice(0, 200) + "...");
                const mineResponse = JSON.parse(mineCompletion.choices[0].message.content || "{}");
                rawSignals = mineResponse.raw_signals || [];
            } catch (err) {
                console.error("[V9 Debug] OpenAI Mining Error:", err);
            }

            if (rawSignals.length < 12) {
                console.warn(`[V9 Warning] Low signal count: ${rawSignals.length}. Retrying...`);
            }
        }

        // --- STAGE 3, 4, 5: V9 POLISH (ANTI-REPORT) ---
        console.log("[V9 Pipeline] Starting Stage 3-5: Emotional Reframing & Polish...");

        let holisticItems: HolisticStrategyItem[] = [];
        let primaryCount = 0;
        let groupAttempts = 0;

        while ((primaryCount < 6 || primaryCount > 8) && groupAttempts < 2) {
            groupAttempts++;
            const groupCompletion = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    { role: "system", content: STAGE_3_4_5_PROMPT },
                    { role: "user", content: `Transform these ${rawSignals.length} signals into 10/10 Strategy. Target 6-8 Primary Items:\n${JSON.stringify(rawSignals)}` }
                ],
                response_format: { type: "json_object" }
            });

            const groupResponse = JSON.parse(groupCompletion.choices[0].message.content || "{}");
            holisticItems = groupResponse.holistic_items || [];

            // Count Primary
            primaryCount = holisticItems.filter(i => !i.is_secondary).length;

            if (primaryCount < 6) {
                console.warn(`[V9 Fail-Safe] Low Primary Count: ${primaryCount}. Retrying grouping...`);
            }
        }

        // Final Format Polish (Code Level Safety)
        holisticItems = holisticItems.map((item, idx) => ({
            ...item,
            image_index: idx,
            // Fallback for types not strictly in LLM response
            design_tokens: item.design_tokens || {
                icon_suggestion: "Star",
                illustration_motif: "Clean Lines",
                layout_hint: "HERO_CENTERED"
            },
            // STRICT V2.1 SAFETY LIMITS
            headline: (item.headline || "Insight").split(' ').slice(0, 9).join(' '), // 9 Words Max
            subheadline: (item.subheadline || "Experience the benefits").split(' ').slice(0, 15).join(' '), // 15 Words Max (Safety Buffer)
            bullets: (Array.isArray(item.bullets) ? item.bullets : (typeof item.bullets === 'string' ? [item.bullets] : [])).map((b: any) => String(b).split(' ').slice(0, 15).join(' ')), // Bullet safety

            // Ensure psychology object exists & populate defaults if missing
            psychology: item.psychology || {
                raw_insight: item.headline || "",
                human_fear_or_desire: "Buyers want quality.", // Fallback
                buyer_self_talk: "I want the best.",
                emotional_trigger: "CONFIDENCE",
                social_risk_or_gain: "Looking smart.",
                emotional_visual_cue: { scene: item.visual_moment || "Product in use", failure_state_to_avoid: "Broken product" }
            }
        }));

        // FIX: Return 'strategy' to match frontend expectation (it was looking for 'strategy')
        return NextResponse.json({
            rawSignals,
            strategy: holisticItems, // Aliased for frontend compatibility
            holisticStrategy: holisticItems
        });

    } catch (error: any) {
        console.error("Strategy Transform V9 Error:", error);
        return NextResponse.json({
            error: "Internal Server Error",
            details: error instanceof Error ? error.message : String(error)
        }, { status: 500 });
    }
}
