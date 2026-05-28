
import React from 'react';
import { Sparkles, TrendingUp, AlertTriangle, Lightbulb } from 'lucide-react';

interface VisualAnalysisData {
    category_trends: string[];
    competitor_strengths: string[];
    gap_analysis: {
        missing_angles: string[];
        quality_issues: string[];
        content_gaps: string[];
    };
    recommendations: string[];
}

interface CompetitorAnalysisProps {
    data: VisualAnalysisData | null;
}

export default function CompetitorAnalysis({ data }: CompetitorAnalysisProps) {
    console.log('[CompetitorAnalysis] Received data:', data);

    // If completely null/undefined, don't render
    if (!data) {
        console.log('[CompetitorAnalysis] Data is null/undefined');
        return null;
    }

    // Check if we have any content
    const hasContent = (data.category_trends?.length || 0) > 0 ||
        (data.competitor_strengths?.length || 0) > 0 ||
        (data.recommendations?.length || 0) > 0;

    console.log('[CompetitorAnalysis] Has content:', hasContent, {
        trends: data.category_trends?.length,
        strengths: data.competitor_strengths?.length,
        recommendations: data.recommendations?.length
    });

    return (
        <div className="bg-white rounded-lg border border-gray-200 mt-8 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-6 text-white flex justify-between items-center">
                <div>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <Sparkles className="text-yellow-400" size={24} />
                        Visual Competitor Intelligence
                    </h2>
                    <p className="text-blue-100 text-sm mt-1">
                        AI analysis of Top 10 Competitors vs. Your Listing
                    </p>
                </div>
                <div className="bg-white/10 px-4 py-2 rounded border border-white/20 text-xs font-semibold uppercase tracking-wide">
                    Gemini Vision 2.0
                </div>
            </div>

            <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">

                {/* 1. Category Trends */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-900 border-l-4 border-blue-500 pl-3 flex items-center gap-2">
                        <TrendingUp size={18} className="text-blue-500" />
                        Winning Category Patterns
                    </h3>
                    <ul className="space-y-3">
                        {data.category_trends?.map((trend, i) => (
                            <li key={i} className="flex gap-3 text-sm text-gray-700 bg-gray-50 p-3 rounded-md">
                                <span className="text-blue-500 font-bold">•</span>
                                {trend}
                            </li>
                        ))}
                    </ul>
                </div>

                {/* 2. Competitor Strengths */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-900 border-l-4 border-green-500 pl-3 flex items-center gap-2">
                        <Sparkles size={18} className="text-green-500" />
                        What Competitors Do Better
                    </h3>
                    <ul className="space-y-3">
                        {data.competitor_strengths?.map((strength, i) => (
                            <li key={i} className="flex gap-3 text-sm text-gray-700 bg-green-50/50 p-3 rounded-md border border-green-100">
                                <span className="text-green-600 font-bold">✓</span>
                                {strength}
                            </li>
                        ))}
                    </ul>
                </div>

                {/* 3. Gap Analysis (Missing) */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-900 border-l-4 border-red-500 pl-3 flex items-center gap-2">
                        <AlertTriangle size={18} className="text-red-500" />
                        Critical Visual Gaps
                    </h3>
                    <div className="bg-red-50 rounded-lg p-4 text-sm space-y-4">
                        {data.gap_analysis?.missing_angles?.length > 0 && (
                            <div>
                                <span className="font-bold text-red-800 block mb-1">Missing Angles:</span>
                                <ul className="list-disc pl-5 text-red-700 space-y-1">
                                    {data.gap_analysis.missing_angles.map((m, i) => <li key={i}>{m}</li>)}
                                </ul>
                            </div>
                        )}
                        {data.gap_analysis?.content_gaps?.length > 0 && (
                            <div>
                                <span className="font-bold text-red-800 block mb-1">Content Gaps:</span>
                                <ul className="list-disc pl-5 text-red-700 space-y-1">
                                    {data.gap_analysis.content_gaps.map((m, i) => <li key={i}>{m}</li>)}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. Recommendations */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-900 border-l-4 border-yellow-500 pl-3 flex items-center gap-2">
                        <Lightbulb size={18} className="text-yellow-500" />
                        Strategic Recommendations
                    </h3>
                    <ul className="space-y-3">
                        {data.recommendations?.map((rec, i) => (
                            <div key={i} className="flex gap-4 items-start bg-yellow-50 p-3 rounded-lg border border-yellow-100">
                                <span className="bg-yellow-400 text-yellow-900 text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full mt-0.5">
                                    {i + 1}
                                </span>
                                <span className="text-sm text-gray-800 font-medium">{rec}</span>
                            </div>
                        ))}
                    </ul>
                </div>

            </div>
        </div>
    );
}
