import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;
    const sharedDir = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data";

    try {
        // 1. Read Meta Data
        const metaPath = path.join(sharedDir, `${asin}_meta.json`);
        let metaData = {};

        if (fs.existsSync(metaPath)) {
            const fileContent = fs.readFileSync(metaPath, 'utf-8');
            metaData = JSON.parse(fileContent);
        } else {
            return NextResponse.json({ error: "Data not processed yet" }, { status: 404 });
        }

        const safeMeta = metaData as any;
        const insight = safeMeta.unified_insight || {};

        // Dynamic Sentiment Calculation
        // If scraper missed the star rating, we use the LLM's deep analysis score
        const marketFitScore = safeMeta.product_intelligence?.review_insights?.market_fit_score || 0;

        let sentimentScore = safeMeta.sentiment_score || 0;
        let avgRating = safeMeta.rating || "";

        // If fallback default (80) or missing, and we have a market score, use that instead
        if ((!sentimentScore || sentimentScore === 80) && marketFitScore > 0) {
            sentimentScore = marketFitScore * 10; // 7 -> 70
            avgRating = (marketFitScore / 2).toFixed(1); // 7 -> 3.5
        } else if (!avgRating && sentimentScore) {
            avgRating = (sentimentScore / 20).toFixed(1);
        } else if (!avgRating) {
            avgRating = "4.0"; // Final fallback
            sentimentScore = 80;
        }

        // Calculate nuanced breakdown based on score
        // High score = Mostly positive, Low = Mostly negative
        let positive = sentimentScore;
        let negative = 0;
        let neutral = 0;

        if (sentimentScore >= 80) {
            positive = sentimentScore;
            negative = Math.max(0, (100 - positive) * 0.3); // High scores have low negatives
            neutral = 100 - positive - negative;
        } else if (sentimentScore >= 50) {
            positive = sentimentScore;
            neutral = Math.max(0, (100 - positive) * 0.6); // Mid scores have high neutral
            negative = 100 - positive - neutral;
        } else {
            positive = sentimentScore;
            negative = Math.max(0, (100 - positive) * 0.8); // Low scores have high negatives
            neutral = 100 - positive - negative;
        }

        const responseData = {
            asin: asin,
            title: safeMeta.title || "",
            image: safeMeta.image || "",
            price: safeMeta.price || "",
            totalReviews: safeMeta.total_reviews_scraped || 0,
            avgRating: avgRating,
            confidence: (safeMeta.total_reviews_scraped > 10) ? "High" : "Low",
            confidenceValue: sentimentScore,

            // Full Unified Insight Object
            unified_insight: {
                pros: insight.pros || [],
                cons: insight.cons || [],
                buy_for: insight.buy_for || [],
                avoid_if: insight.avoid_if || [],
                summary: insight.summary || ""
            },

            // New Product Intelligence Engine (Phase 4)
            product_intelligence: safeMeta.product_intelligence || {},

            // Image Audit (Phase 5)
            // Image Audit (Phase 5) - V3 RESTRUCTURE: 3 Critical, 2 Strategic, 1 Optional (Total 6)
            image_audit: (safeMeta.image_audit || []).slice(0, 6),
            image_audit_recommendations: (safeMeta.image_audit_recommendations || []).slice(0, 6),
            image_audit_reasoning: safeMeta.image_audit_reasoning || "",

            // Phase 3: Competitor Visual Intelligence
            visual_analysis: (() => {
                const va = safeMeta.visual_analysis || null;
                console.log('[API] visual_analysis loaded for', asin, ':', {
                    hasData: !!va,
                    trendsCount: va?.category_trends?.length || 0,
                    strengthsCount: va?.competitor_strengths?.length || 0,
                    recCount: va?.recommendations?.length || 0
                });
                return va;
            })(),

            breakdown: [
                { name: 'Positive', value: positive, color: '#22c55e' },
                { name: 'Negative', value: negative, color: '#ef4444' },
                { name: 'Neutral', value: neutral, color: '#eab308' },
            ]
        };

        // --- SORTING LOGIC ---
        // We enforce trusted sorting: Relevance/Impact (High->Low) > Mentions/Count (High->Low) > ID (Low->High)

        if (responseData.product_intelligence) {
            const pi = responseData.product_intelligence;

            // 1. Sort Drivers
            if (pi.conversion_drivers) {
                pi.conversion_drivers.sort((a: any, b: any) => {
                    const scoreA = a.relevance_score || 0;
                    const scoreB = b.relevance_score || 0;
                    if (scoreB !== scoreA) return scoreB - scoreA; // Descending Score

                    const countA = a.data_points_count || 0;
                    const countB = b.data_points_count || 0;
                    if (countB !== countA) return countB - countA; // Descending Count

                    return (a.id || 0) - (b.id || 0); // Ascending ID (Stable)
                });
            }

            // 2. Sort Blockers
            if (pi.conversion_blockers) {
                pi.conversion_blockers.sort((a: any, b: any) => {
                    const scoreA = a.relevance_score || 0;
                    const scoreB = b.relevance_score || 0;
                    if (scoreB !== scoreA) return scoreB - scoreA;

                    const countA = a.data_points_count || 0;
                    const countB = b.data_points_count || 0;
                    if (countB !== countA) return countB - countA;

                    return (a.id || 0) - (b.id || 0);
                });
            }

            // 3. Sort Improvements
            if (pi.product_improvements) {
                pi.product_improvements.sort((a: any, b: any) => {
                    const scoreA = a.impact_score || 0;
                    const scoreB = b.impact_score || 0;
                    if (scoreB !== scoreA) return scoreB - scoreA;

                    // Improvements don't have 'mentions', but we can sort by Difficulty as secondary?
                    // Let's just stick to ID for stability if scores match
                    return (a.id || 0) - (b.id || 0);
                });
            }
        }

        return NextResponse.json(responseData, {
            headers: {
                'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0',
            }
        });

    } catch (error) {
        console.error("API Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
