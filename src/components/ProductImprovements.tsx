
import React, { useState } from 'react';
import { ProductImprovement } from '../types/product';
import { Wrench, ChevronDown, ChevronUp } from 'lucide-react';

interface ProductImprovementsProps {
    improvements: ProductImprovement[];
    autoExpandAll?: boolean;
}

const DEFINITIONS: Record<string, string> = {
    "High": "Requires significant changes to manufacturing process, tooling, or supply chain. Long lead time.",
    "Medium": "Requires adjustments to QA processes, packaging, or minor component sourcing.",
    "Low": "Can be implemented immediately via digital assets, documentation updates, or customer support revisions.",
    "Impact 5": "Critical Fix: Directly addresses a primary driver of negative reviews and returns.",
    "Impact 1-4": "Optimization: Improves customer satisfaction but is not an immediate churn blocker."
};

export default function ProductImprovements({ improvements, autoExpandAll = false }: ProductImprovementsProps) {
    const [expandedKeys, setExpandedKeys] = useState<Set<number>>(new Set());

    if (!improvements || improvements.length === 0) return <div>No Improvements Found</div>;

    const toggleExpand = (id: number) => {
        setExpandedKeys(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mt-8 print:overflow-visible print:border-none">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-yellow-50/50">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <Wrench className="text-yellow-600" /> How to build a better product
                    </h2>
                    <p className="text-gray-500 text-sm mt-1">Prioritized recommendations to enhance performance and satisfaction.</p>
                </div>
                <button className="bg-black text-white px-4 py-2 rounded text-sm font-medium">Export Improvements</button>
            </div>

            <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase">
                    <tr>
                        <th className="p-4 w-12 text-center">#</th>
                        <th className="p-4 w-40">Impact</th>
                        <th className="p-4 w-32">Difficulty</th>
                        <th className="p-4">Product Improvements (Click to Expand)</th>
                        <th className="p-4 text-right">Related Weakness</th>
                    </tr>
                </thead>
                {improvements.map((imp, idx) => {
                    const isExpanded = expandedKeys.has(imp.id);
                    return (
                        <tbody key={imp.id} className="print:break-inside-avoid border-b border-gray-100 last:border-0 relative">
                            <tr
                                onClick={() => toggleExpand(imp.id)}
                                className={`hover:bg-gray-50 cursor-pointer transition-colors ${isExpanded ? 'bg-gray-50' : ''}`}
                            >
                                <td className="p-4 text-center text-gray-500 font-mono">{idx + 1}</td>
                                <td className="p-4">
                                    {/* Impact Score (Orange Dots) */}
                                    <div className="flex flex-col gap-0.5 group/tooltip relative">
                                        <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider mb-0.5">Impact</span>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map(score => (
                                                <div
                                                    key={score}
                                                    className={`w-2.5 h-2.5 rounded-full ${score <= imp.impact_score ? 'bg-orange-400' : 'border border-gray-300'}`}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </td>
                                <td className="p-4">
                                    <span className={`
                        inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border
                        ${imp.difficulty === 'High' ? 'bg-red-50 text-red-700 border-red-200' :
                                            imp.difficulty === 'Medium' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                                'bg-green-50 text-green-700 border-green-200'}
                     `}>
                                        {imp.difficulty}
                                    </span>
                                </td>
                                <td className="p-4 font-bold text-gray-900 text-base">
                                    <div className="flex items-center justify-between">
                                        {imp.improvement}
                                        {isExpanded ? <ChevronUp size={16} className="text-gray-400 ml-4" /> : <ChevronDown size={16} className="text-gray-400 ml-4" />}
                                    </div>
                                </td>
                                <td className="p-4 text-right text-gray-500 text-xs uppercase tracking-wide">
                                    {imp.related_weakness}
                                </td>
                            </tr>

                            {(isExpanded || autoExpandAll) && (
                                <tr>
                                    <td colSpan={5} className="p-0">
                                        <div className="bg-gray-50/80 p-6 shadow-inner border-y border-gray-100 flex gap-8">
                                            <div className="flex-1">
                                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Strategy Context</h4>
                                                <div className="bg-white p-4 rounded border border-gray-200 text-sm">
                                                    <p className="text-gray-900 font-medium mb-1">Why this matters:</p>
                                                    <p className="text-gray-600 leading-relaxed">
                                                        {imp.impact_score >= 5 ? DEFINITIONS["Impact 5"] : DEFINITIONS["Impact 1-4"]}
                                                    </p>
                                                    <div className="mt-3 pt-3 border-t border-gray-100">
                                                        <span className="text-xs text-gray-500 uppercase tracking-wider">Targeting Weakness:</span>
                                                        <div className="text-red-700 font-medium mt-0.5">{imp.related_weakness}</div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex-1">
                                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Resourcing Guide</h4>
                                                <div className="bg-white p-4 rounded border border-gray-200 text-sm">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-gray-900 font-medium">Difficulty Level:</span>
                                                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${imp.difficulty === 'High' ? 'bg-red-100 text-red-700' :
                                                            imp.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-700' :
                                                                'bg-green-100 text-green-700'
                                                            }`}>{imp.difficulty}</span>
                                                    </div>
                                                    <p className="text-gray-600 leading-relaxed">
                                                        {DEFINITIONS[imp.difficulty] || "Definition not available."}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    );
                })}
            </table>
        </div>
    );
}
