
import React from 'react';
import { DashboardData } from '../types/product';

interface AnalysisStatsProps {
    data: DashboardData;
}

export default function AnalysisStats({ data }: AnalysisStatsProps) {
    // 1. Calculate Stats
    const reviewCount = data.totalReviews || 0;

    // Confidence Logic
    const confidenceValue = data.confidence === 'High' ? 89 : data.confidence === 'Medium' ? 65 : 34;
    const confidenceColor = data.confidence === 'High' ? 'text-green-600' : data.confidence === 'Medium' ? 'text-yellow-600' : 'text-red-700';
    const confidenceRingColor = data.confidence === 'High' ? 'text-green-500' : data.confidence === 'Medium' ? 'text-yellow-500' : 'text-red-700';

    // Flow Logic
    const reviewInsights = data.product_intelligence?.review_insights;
    const strengths = reviewInsights?.strengths || [];
    const weaknesses = reviewInsights?.weaknesses || [];
    const drivers = data.product_intelligence?.conversion_drivers || [];
    const blockers = data.product_intelligence?.conversion_blockers || [];

    const aspectsCount = (strengths.length + weaknesses.length) * 3;
    const insightsCount = strengths.length +
        weaknesses.length +
        drivers.length +
        blockers.length;

    // Sentiment Logic
    const positive = data.breakdown.find(b => b.name === 'Positive')?.value || 0;
    const negative = data.breakdown.find(b => b.name === 'Negative')?.value || 0;
    const neutral = data.breakdown.find(b => b.name === 'Neutral')?.value || 0;
    const score = (data.avgRating || "4.2").split(' ')[0]; // "4.2 out of 5" -> "4.2"

    return (
        <div className="grid grid-cols-3 gap-6 mb-8">
            {/* CARD 1: Statistical Significance */}
            <div className="bg-white p-6 rounded-lg border border-gray-200">
                <h3 className="font-bold text-gray-900 mb-1">Statistical Significance</h3>
                <p className="text-xs text-gray-400 mb-6">Insight reliability with {reviewCount} reviews.</p>

                <div className="flex flex-col items-center justify-center mb-6">
                    <div className="relative w-32 h-32">
                        {/* Background Circle */}
                        <svg className="w-full h-full transform -rotate-90">
                            <circle
                                cx="64"
                                cy="64"
                                r="56"
                                className="text-gray-100"
                                strokeWidth="12"
                                stroke="currentColor"
                                fill="transparent"
                            />
                            {/* Forecast Circle */}
                            <circle
                                cx="64"
                                cy="64"
                                r="56"
                                className={confidenceRingColor}
                                strokeWidth="12"
                                strokeDasharray={351} // 2 * PI * 56
                                strokeDashoffset={351 - (351 * confidenceValue) / 100}
                                strokeLinecap="round"
                                stroke="currentColor"
                                fill="transparent"
                            />
                        </svg>
                        <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center">
                            <span className={`text-3xl font-bold ${confidenceColor}`}>{confidenceValue}%</span>
                            <span className="text-xs text-gray-500 font-medium uppercase tracking-wide mt-1">{data.confidence} Conf.</span>
                        </div>
                    </div>
                </div>

                <p className="text-center text-xs text-gray-500 leading-relaxed px-4">
                    {reviewCount > 50
                        ? "Sufficient data volume to draw statistically reliable conclusions."
                        : "Insufficient data volume for high certainty. Trends are directional."}
                </p>
            </div>

            {/* CARD 2: Review Data Processing Flow */}
            <div className="bg-white p-6 rounded-lg border border-gray-200">
                <h3 className="font-bold text-gray-900 mb-1">Review Data Processing Flow</h3>
                <p className="text-xs text-gray-400 mb-8">Analysis progression from reviews to insights</p>

                <div className="flex items-end justify-center gap-2 h-40 mb-6 px-4">
                    {/* Bar 1 */}
                    <div className="flex flex-col items-center gap-2 w-16">
                        <div className="w-12 bg-emerald-500 rounded-t-md h-32 relative group">
                            <div className="absolute top-0 right-[-20px] h-full w-[40px] bg-gradient-to-br from-emerald-500/20 to-transparent transform skew-y-12 -z-10 origin-top-left" />
                        </div>
                        <span className="font-bold text-gray-900">{reviewCount}</span>
                        <span className="text-[10px] uppercase text-gray-400 font-bold tracking-wider">Reviews</span>
                    </div>

                    {/* Bar 2 */}
                    <div className="flex flex-col items-center gap-2 w-16">
                        <div className="w-12 bg-emerald-500 rounded-t-md h-20 relative"></div>
                        <span className="font-bold text-gray-900">{aspectsCount}</span>
                        <span className="text-[10px] uppercase text-gray-400 font-bold tracking-wider">Aspects</span>
                    </div>

                    {/* Bar 3 */}
                    <div className="flex flex-col items-center gap-2 w-16">
                        <div className="w-12 bg-emerald-500 rounded-t-md h-12"></div>
                        <span className="font-bold text-gray-900">{insightsCount}</span>
                        <span className="text-[10px] uppercase text-gray-400 font-bold tracking-wider">Insights</span>
                    </div>
                </div>
            </div>

            {/* CARD 3: Review Sentiment Breakdown */}
            <div className="bg-white p-6 rounded-lg border border-gray-200">
                <h3 className="font-bold text-gray-900 mb-1">Review Sentiment Breakdown</h3>
                <p className="text-xs text-gray-400 mb-6">Distribution of customer sentiment scores</p>

                <div className="flex flex-col items-center justify-center mb-6">
                    <div className="relative w-32 h-32">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            {/* Variable length segments */}
                            <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#e5e7eb" strokeWidth="4" />

                            {/* Positive (Green) */}
                            <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#10b981" strokeWidth="4"
                                strokeDasharray={`${positive} ${100 - positive}`} strokeDashoffset="25" />

                            {/* Negative (Red) */}
                            <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#ef4444" strokeWidth="4"
                                strokeDasharray={`${negative} ${100 - negative}`} strokeDashoffset={`${25 + 100 - positive}`} />

                            {/* Neutral (Yellow) */}
                            <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#f59e0b" strokeWidth="4"
                                strokeDasharray={`${neutral} ${100 - neutral}`} strokeDashoffset={`${25 + 100 - positive - negative}`} />
                        </svg>
                        <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center">
                            <span className="text-3xl font-bold text-gray-900">{score}</span>
                            <span className="text-[10px] text-gray-400 uppercase tracking-wide">Review Score</span>
                        </div>
                    </div>
                </div>

                <div className="flex justify-center gap-4 text-xs font-medium text-gray-500">
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /> Pos {Math.round(positive)}%</div>
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-500" /> Neg {Math.round(negative)}%</div>
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-amber-500" /> Neu {Math.round(neutral)}%</div>
                </div>

                <div className="mt-4 flex justify-center">
                    <div className="relative group cursor-help inline-flex items-center gap-1">
                        <span className="text-[10px] text-gray-400 border-b border-dotted border-gray-300">
                            Why is the score lower than on Amazon?
                        </span>

                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 p-3 bg-gray-900 text-white text-xs rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                            The review analysis is often based on reviews tagged as 'helpful.' These reviews tend to be more critical and deliver better insights.
                            <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-8 border-transparent border-t-gray-900"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
