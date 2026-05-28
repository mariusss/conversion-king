
import React, { useState } from 'react';
import { ReviewInsight } from '../types/product';
import { ChevronUp, ChevronDown } from 'lucide-react'; // Assuming lucide-react for icons

interface ProductInsightsProps {
    insights: ReviewInsight;
    autoExpandAll?: boolean;
}

const DEFINITIONS: Record<string, string> = {
    // Sentiment Ratio is handled dynamically
    "Primary Strength": "A core value proposition that drives the majority of 5-star reviews. These are your main marketing hooks.",
    "Secondary Strength": "A nice-to-have feature that delights customers but isn't the primary purchase driver.",
    "Inconsistent Experience": "A 'Russian Roulette' issue where product quality varies between units (e.g., some chip, some don't). High risk for returns.",
    "Service Blocker": "Post-purchase friction (warranty, support, shipping) that destroys Customer Lifetime Value (LTV) despite good product hardware.",
    "Product Variation Issue": "Discrepancy between the digital listing (photos/description) and the physical product received (e.g., Color Mismatch).",
    "Critical Failure": "A deal-breaker flaw that continuously triggers negative reviews and returns. This requires immediate re-engineering.",
    "Primary Winner": "The #1 reason customers buy and keep this product. This should be the headline of your listing.",
    "Noticeable Flaw": "A consistent annoyance that doesn't always cause returns but lowers the star rating (e.g., 'Hard to clean').",
};

// Helper to generate dynamic sentiment description
// Helper to generate dynamic sentiment description
const getSentimentDescription = (ratioStr: string, isWeakness: boolean) => {
    // Parse ratio (e.g., "90%" -> 90)
    // Assumption: The ratio provided in the data represents the POSITIVE sentiment percentage
    const positive = parseInt(ratioStr.replace('%', '')) || 0;
    const negative = 100 - positive;

    // User requested "Positive / Negative" format
    // Example: 30% ratio -> "30% / 70%"
    // Example: 90% ratio -> "90% / 10%"

    // For the explanation, we can adapt based on context or keep it neutral.
    // To match the "X / Y" structure, we describe X (Positive).
    // However, for a weakness (low positive), describing the high negative effectively highlights the issue.

    if (isWeakness) {
        // "30% / 70% split means 70% of customers had a negative experience."
        return `The percentage split of positive vs. negative mentions for this specific topic. A ${positive}% / ${negative}% split means ${negative}% of customers citing this topic had a negative experience.`;
    }

    // Strength: "90% / 10% split means 90% ... positive."
    return `The percentage split of positive vs. negative mentions for this specific topic. A ${positive}% / ${negative}% split means ${positive}% of customers citing this topic had a positive experience.`;
};

export default function ProductInsights({ insights, autoExpandAll = false }: ProductInsightsProps) {
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

    if (!insights) return <div>No Insights Loaded</div>;

    const toggleExpand = (type: 'strength' | 'weakness', id: number) => {
        const key = `${type}-${id}`;
        setExpandedKeys(prev => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    const renderRow = (item: any, isWeakness = false) => {
        const type = isWeakness ? 'weakness' : 'strength';
        const key = `${type}-${item.id}`;
        const isExpanded = expandedKeys.has(key);

        const sentimentDescription = getSentimentDescription(item.sentiment_ratio, isWeakness);

        return (
            <tbody key={key} className="print:break-inside-avoid border-b border-gray-100 last:border-0">
                <tr
                    onClick={() => toggleExpand(type, item.id)}
                    className={`cursor-pointer transition-colors ${isWeakness ? 'hover:bg-red-50/50' : 'hover:bg-green-50/50'} ${isExpanded ? 'bg-gray-50' : ''}`}
                >
                    <td className="p-4 text-gray-500 font-mono text-xs">{item.id}</td>
                    <td className="p-4 font-medium text-gray-900 w-1/3">
                        {item.text}
                    </td>
                    <td className="p-4">
                        <div className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${isWeakness ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                            {item.sentiment_ratio}
                        </div>
                    </td>
                    <td className="p-4">
                        <div className="flex items-center justify-between">
                            <span className={`border px-2 py-1 rounded text-[10px] uppercase tracking-wide font-semibold
                                ${isWeakness ? 'border-red-200 text-red-700 bg-white' : 'border-green-200 text-green-700 bg-white'}
                            `}>
                                {item.classification}
                            </span>
                            {isExpanded ? <ChevronUp size={16} className="text-gray-400 ml-4" /> : <ChevronDown size={16} className="text-gray-400 ml-4" />}
                        </div>
                    </td>
                </tr>

                {(isExpanded || autoExpandAll) && (
                    <tr>
                        <td colSpan={4} className="p-0">
                            <div className="bg-gray-50 p-6 shadow-inner border-y border-gray-100 grid grid-cols-2 gap-8">
                                {/* Left: Marketer Definition */}
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Marketer's Guide</h4>
                                    <div className="text-sm text-gray-700 space-y-3">
                                        <div>
                                            <span className="font-semibold text-gray-900">What is "{item.classification}"?</span>
                                            <p className="mt-1 text-gray-600 leading-relaxed">
                                                {DEFINITIONS[item.classification] || "No definition available."}
                                            </p>
                                        </div>
                                        <div>
                                            <span className="font-semibold text-gray-900">Sentiment Ratio ({item.sentiment_ratio})</span>
                                            <p className="mt-1 text-gray-600 leading-relaxed">
                                                {sentimentDescription}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Right: Voice of Customer */}
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Voice of Customer (Evidence)</h4>
                                    <ul className="space-y-3">
                                        {item.supporting_insights.map((support: any, i: number) => (
                                            <li key={i} className="flex gap-3 text-sm text-gray-600 italic bg-white p-3 rounded border border-gray-200">
                                                <span className="font-bold text-gray-300 not-italic">"</span>
                                                {support.text}
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="mt-3 text-xs text-gray-400 text-right">
                                        Based on {item.supporting_insights.reduce((acc: number, curr: any) => acc + curr.count, 0)} mentions
                                    </div>
                                </div>
                            </div>
                        </td>
                    </tr>
                )}
            </tbody>
        );
    };

    return (
        <div className="space-y-6">
            {/* Market Fit Header */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 print:break-inside-avoid">
                <h2 className="text-xl font-bold mb-2">What customers love/dislike</h2>
                <p className="text-gray-500 mb-6">Key insights derived from customer feedback and market analysis.</p>

                <div className="flex items-center gap-8">
                    <div className="text-center">
                        <div className="text-5xl font-bold text-gray-900">{insights.market_fit_score}</div>
                        <div className="text-sm text-gray-400 mt-1">out of 10</div>
                        <div className="text-sm italic text-gray-500 mt-2">"Good market fit with room for improvement."</div>
                    </div>

                    <div className="flex-1">
                        <div className="flex justify-between mb-1">
                            <span className="font-semibold text-gray-700">Market Fit Score</span>
                            <span className="text-gray-900 font-bold">{insights.market_fit_score} out of 10</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                            <div className="bg-yellow-400 h-2.5 rounded-full" style={{ width: `${insights.market_fit_score * 10}%` }}></div>
                        </div>
                        <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                            {insights.market_fit_summary}
                        </p>
                    </div>
                </div>
            </div>

            {/* Strengths & Weaknesses Table */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden print:overflow-visible print:border-none">
                <div className="p-4 bg-gray-50 border-b flex justify-between items-center">
                    <h3 className="font-bold text-gray-800">Product Strengths & Weaknesses</h3>
                    <button className="bg-black text-white px-4 py-2 rounded text-sm font-medium">Export Insights</button>
                </div>

                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase">
                        <tr>
                            <th className="p-4 w-12 text-center">#</th>
                            <th className="p-4">Product Insights (Click to Expand)</th>
                            <th className="p-4">Sentiment Ratio</th>
                            <th className="p-4">Classification</th>
                        </tr>
                    </thead>
                    {/* Render rows as individual tbodys for print break avoidance */}
                    {insights.strengths.map((item) => renderRow(item, false))}
                    {insights.weaknesses.map((item) => renderRow(item, true))}
                </table>
            </div>
        </div>
    );
}
