
import { NextRequest, NextResponse } from 'next/server';
import { ProductStrategyData, HolisticStrategyItem } from '@/lib/types';
import { validateStrategyItem, sortStrategyItems, ValidationResult } from './validator';
import OpenAI from 'openai';

// Force usage of environment variable for API Key
// Moved inside handler for lazy initialization at runtime

// Maximum retries for validation failure
const MAX_RETRIES = 3;

const SYSTEM_PROMPT = `
You are the "Creative Execution Engine" (V3).
Your Goal: Lock production decisions. Do not explain them.

CORE PERSONA:
- You are a Senior Creative Director (Top 1% Talent).
- MANTRA: "Confidence comes from Restraint."
- TONE: Declarative, Directive, Minimal. No "This ensures..." or "To create...". Just the instruction.

CRITICAL RULES (NON-NEGOTIABLE):
1. **OUTPUT COMPRESSION**: Max 5-7 words per bullet. Max 3 bullets/item.
   - Bad: "Use soft lighting to create a sense of comfort for the user."
   - Good: "Lighting: Soft, warm, directional."
2. **HEADLINES**: Must be COMMANDS. (3-5 words max).
   - Bad: "Durability is Key"
   - Good: "Prove The Durability"
3. **ROLES (VISUAL ONLY)**:
   - Roles must describe visual feelings (Euphoria, Solidity, Frictionless), not business goals.
4. **NO FLUFF**: Remove all "Why", "Because", "This helps".
5. **STRICT SCHEMA**: Return JSON only.
6. **ONE INSIGHT = ONE BENEFIT**: Do not merge ideas. "Fast AND Safe" -> Split into 2 items.

EXECUTION PLAN (TWO-PASS PSYCHOLOGY):
PASS 1 (INTERNAL): Expand on 12-14 raw psychological hooks.
PASS 2 (CURATION): Select the top 8-10 strongest insights.

MANDATORY DISTRIBUTION (8-10 TOTAL):
- DESIRE_AMPLIFIER: Min 2
- CAPABILITY_PROOF: Min 2
- EASE_SIGNAL: Min 1-2
- TRUST_ANCHOR: Min 1-2
- LIFESTYLE_VALIDATION: Min 1-2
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

        // Prepare Context for the LLM
        const context = JSON.stringify({
            insights: data.reviewInsights.slice(0, 5), // Top 5 insights
            drivers: data.conversionDrivers.slice(0, 5), // Top 5 drivers
            blockers: data.conversionBlockers.slice(0, 5) // Top 5 blockers
        });

        let strategyItems: HolisticStrategyItem[] = [];
        let attempts = 0;
        let currentPrompt = `
        Analyze this product data and generate 8-10 Strategy Items (distributed by role).
        Data: ${context}
        `;

        let bestStrategy: HolisticStrategyItem[] | null = null;
        let lowestViolationCount = Infinity;

        // Validation Loop
        while (attempts < MAX_RETRIES) {
            const completion = await openai.chat.completions.create({
                model: "gpt-4o", // Use high-intelligence model
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    { role: "user", content: currentPrompt }
                ],
                response_format: { type: "json_object" }
            });

            const responseText = completion.choices[0].message.content || "{}";
            try {
                const parsed = JSON.parse(responseText);
                // Expecting { strategy: [...] }
                const rawItems = parsed.strategy || parsed.items || [];

                if (!Array.isArray(rawItems) || rawItems.length === 0) {
                    throw new Error("Invalid array format");
                }

                // Map and Validate
                const validatedItems: HolisticStrategyItem[] = [];
                const currentAttemptItems: HolisticStrategyItem[] = []; // Store ALL items for potential fallback
                const allViolations: string[] = [];

                for (let i = 0; i < rawItems.length; i++) {
                    const item = rawItems[i];
                    // Ensure basic shape before validation
                    const mappedItem: HolisticStrategyItem = {
                        role: item.role,
                        image_index: i,
                        title: item.headline || "Strategy Item",
                        purpose: "Conversion",
                        content_strategy: item.headline || "Strategy",
                        visual_brief: item.visual_brief || "Product shot",
                        primary_message: item.headline,
                        headline: item.headline,
                        subheadline: item.subheadline,
                        bullets: item.bullets || [],
                        confidence_signals: item.confidence_signals || [],
                        overlay_text: {
                            headline: item.headline,
                            subheading: item.subheadline || "",
                            callouts: item.bullets || [],
                            trust_badges: item.confidence_signals || []
                        },
                        source_trace: []
                    };

                    currentAttemptItems.push(mappedItem);

                    const result: ValidationResult = validateStrategyItem(mappedItem);
                    if (!result.isValid) {
                        allViolations.push(`Item ${i} (${item.role}): ${result.violations.join(", ")}`);
                    } else {
                        validatedItems.push(mappedItem);
                    }
                }

                // Check if this is the best attempt so far
                if (allViolations.length < lowestViolationCount) {
                    lowestViolationCount = allViolations.length;
                    bestStrategy = currentAttemptItems; // Save the full set, even with errors
                }

                if (allViolations.length > 0) {
                    console.log(`Validation Failed (Attempt ${attempts + 1}):`, allViolations);
                    // Add violations to next prompt
                    currentPrompt += `\n\nPREVIOUS ATTEMPT REJECTED. Fix these violations:\n${allViolations.join("\n")}\n\nRewrite adhering strictly to the rules.`;
                    attempts++;
                    continue; // Retry
                }

                // Success!
                strategyItems = validatedItems;

                // Force Emotional Sequencing
                strategyItems = sortStrategyItems(strategyItems);

                // Assign correct indices after sort
                strategyItems.forEach((item, idx) => item.image_index = idx);

                return NextResponse.json({ strategy: strategyItems });

            } catch (e) {
                console.error("Parse/Validation error", e);
                attempts++;
            }
        }

        // FALLBACK: If we exhausted retries, return the best attempt we have
        if (bestStrategy && bestStrategy.length > 0) {
            console.warn(`[Strategy] Exhausted retries. Returning best attempt with ${lowestViolationCount} violations.`);

            // Force Emotional Sequencing on Fallback
            bestStrategy = sortStrategyItems(bestStrategy);
            bestStrategy.forEach((item, idx) => item.image_index = idx);

            return NextResponse.json({
                strategy: bestStrategy,
                warning: "Generated strategy may have minor style deviations."
            });
        }

        if (strategyItems.length === 0) {
            return NextResponse.json({ error: "Failed to generate valid strategy after retries" }, { status: 500 });
        }

        return NextResponse.json({ strategy: strategyItems });

    } catch (error) {
        console.error("Strategy Transform Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
