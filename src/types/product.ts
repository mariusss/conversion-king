
export interface ReviewInsight {
    market_fit_score: number;
    market_fit_summary: string;
    strengths: Array<{
        id: number;
        text: string;
        sentiment_ratio: string;
        classification: string;
        supporting_insights: Array<{ count: number; text: string }>;
    }>;
    weaknesses: Array<{
        id: number;
        text: string;
        sentiment_ratio: string;
        classification: string;
        supporting_insights: Array<{ count: number; text: string }>;
    }>;
}

export interface ConversionDriver {
    id: number;
    title: string;
    relevance_score: number;
    description: string;
    visual_implementation_ideas: string[];
    data_points_count: number;
    journey_stage: string;
}

export interface ConversionBlocker {
    id: number;
    blocker: string;
    relevance_score: number;
    problem_description: string;
    visual_implementation_ideas: string[];
    data_points_count: number;
}

export interface ProductImprovement {
    id: number;
    improvement: string;
    impact_score: number;
    difficulty: "High" | "Medium" | "Low";
    related_weakness: string;
}

export interface ImageAuditItem {
    id: string;
    url: string;
    label: string;
    scores: {
        design: number;
        clarity: number;
        val: number;
        strength: number;
    };
    analysis: {
        design: { see: string; matters: string; fix: string };
        clarity: { see: string; matters: string; fix: string };
        val: { see: string; matters: string; fix: string };
        strength: { see: string; matters: string; fix: string };
    };
}

export interface ProductIntelligence {
    review_insights: ReviewInsight;
    conversion_drivers: ConversionDriver[];
    conversion_blockers: ConversionBlocker[];
    product_improvements: ProductImprovement[];
}

// Phase 3 Data Type
export interface VisualAnalysisData {
    category_trends: string[];
    competitor_strengths: string[];
    gap_analysis: {
        missing_angles: string[];
        quality_issues: string[];
        content_gaps: string[];
    };
    recommendations: string[];
}

export interface DashboardData {
    asin: string;
    title: string;
    image: string;
    price: string;
    totalReviews: number;
    avgRating: string;
    confidence: string;
    confidenceValue: number;
    unified_insight: any; // Legacy
    product_intelligence: ProductIntelligence;
    image_audit?: ImageAuditItem[];
    image_audit_recommendations?: string[];
    image_audit_reasoning?: string;
    visual_analysis?: VisualAnalysisData;
    breakdown: any[];
}
