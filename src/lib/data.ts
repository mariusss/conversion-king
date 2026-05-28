import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';

const DATA_DIR = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data";

import { ProductStrategyData } from './types';

export async function getProductData(asin: string) {
    try {
        // Find the latest CSV for this ASIN
        if (!fs.existsSync(DATA_DIR)) return null;

        // Check for metadata file first
        const metaPath = path.join(DATA_DIR, `${asin}_meta.json`);
        let metadata = null;
        try {
            if (fs.existsSync(metaPath)) {
                metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            }
        } catch (e) {
            console.error("Error reading metadata", e);
        }

        const files = fs.readdirSync(DATA_DIR);
        // Look for file starting with ASIN and ending in .csv
        const csvFile = files.find(f => f.startsWith(asin) && f.endsWith('.csv'));

        if (!csvFile) return null;

        const filePath = path.join(DATA_DIR, csvFile);
        const fileContent = fs.readFileSync(filePath, 'utf8');

        return new Promise((resolve) => {
            Papa.parse(fileContent, {
                header: true,
                complete: (results) => {
                    resolve(processReviews(results.data, metadata));
                }
            });
        });

    } catch (error) {
        console.error("Error reading data:", error);
        return null;
    }
}

function processReviews(rows: any[], metadata: any = null) {
    // Basic Algo to calculate stats from the CSV rows
    let total = rows.length;
    let positive = 0;
    let negative = 0;
    let neutral = 0;
    let totalStars = 0;
    let validCount = 0;

    rows.forEach(row => {
        // Assume 'Rating' column exists like "5.0 out of 5 stars" or just "5"
        const ratingStr = row['Rating'] || "0";
        const rating = parseFloat(ratingStr.split(" ")[0]); // "5.0" -> 5.0

        if (!isNaN(rating)) {
            totalStars += rating;
            validCount++;

            if (rating >= 4) positive++;
            else if (rating <= 2) negative++;
            else neutral++;
        }
    });

    // Use Global Rating from Metadata if available, otherwise Calculate
    let avgRating = validCount > 0 ? (totalStars / validCount).toFixed(1) : "0.0";
    if (metadata && metadata.global_rating && metadata.global_rating !== "0.0") {
        avgRating = metadata.global_rating;
    } else if (metadata && metadata.rating) {
        // Fallback to old metadata format if exists
        avgRating = metadata.rating;
    }

    // Use Metadata Title/Image
    const title = metadata?.title || "Unknown Product";
    const image = metadata?.image || "";

    // Extract Product Intelligence (Strategy Data)
    const strategy: ProductStrategyData = {
        reviewInsights: [],
        conversionDrivers: [],
        conversionBlockers: [],
        productImprovements: []
    };

    if (metadata?.product_intelligence) {
        const pi = metadata.product_intelligence;

        // Extract Review Insights (Strengths/Weaknesses)
        // Map to ReviewInsight object: { text, sentiment_ratio, classification }
        if (pi.review_insights?.strengths) {
            strategy.reviewInsights.push(...pi.review_insights.strengths.map((s: any) => ({
                text: s.text,
                sentiment_ratio: s.sentiment_ratio,
                classification: s.classification
            })));
        }
        if (pi.review_insights?.weaknesses) {
            strategy.reviewInsights.push(...pi.review_insights.weaknesses.map((w: any) => ({
                text: w.text,
                sentiment_ratio: w.sentiment_ratio,
                classification: w.classification
            })));
        }

        // Extract Drivers
        // Map to ConversionDriver object: { title, description, ideas... }
        if (pi.conversion_drivers) {
            strategy.conversionDrivers = pi.conversion_drivers.map((d: any) => ({
                title: d.title,
                description: d.description,
                visual_implementation_ideas: d.visual_implementation_ideas || [],
                relevance_score: d.relevance_score
            }));
        }

        // Extract Blockers
        // Map to ConversionBlocker
        if (pi.conversion_blockers) {
            strategy.conversionBlockers = pi.conversion_blockers.map((b: any) => ({
                blocker: b.blocker,
                problem_description: b.problem_description,
                visual_implementation_ideas: b.visual_implementation_ideas || [],
                relevance_score: b.relevance_score
            }));
        }

        // Extract Improvements
        if (pi.product_improvements) {
            strategy.productImprovements = pi.product_improvements.map((i: any) => ({
                improvement: i.improvement,
                impact_score: i.impact_score,
                difficulty: i.difficulty
            }));
        }
    }

    // Extract Holistic Strategy (Deep Synthesis)
    if (metadata?.holistic_strategy) {
        strategy.holisticStrategy = metadata.holistic_strategy;
    }

    return {
        totalReviews: total,
        avgRating,
        breakdown: [
            { name: 'Positive', value: positive, color: '#22c55e' },
            { name: 'Negative', value: negative, color: '#ef4444' },
            { name: 'Neutral', value: neutral, color: '#eab308' }
        ],
        // Mocking the confidence until we use real AI
        confidence: total > 30 ? "High" : "Low",
        confidenceValue: Math.min(total, 100),
        title,
        image,
        holistic_strategy: strategy.holisticStrategy, // Top-level expo for easier access
        strategy // Return the strategy object
    };
}
