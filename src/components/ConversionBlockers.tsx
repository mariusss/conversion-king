
import React, { useState } from 'react';
import { ConversionBlocker } from '../types/product';
import { Camera, ChevronDown, ChevronUp, AlertOctagon } from 'lucide-react';

interface ConversionBlockersProps {
    blockers: ConversionBlocker[];
    autoExpandAll?: boolean;
}

export default function ConversionBlockers({ blockers, autoExpandAll = false }: ConversionBlockersProps) {
    const [expandedKeys, setExpandedKeys] = useState<Set<number>>(new Set());

    const toggleExpand = (id: number) => {
        setExpandedKeys(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    if (!blockers || blockers.length === 0) return <div>No Blockers Found</div>;

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mt-8 print:overflow-visible print:border-none">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-red-50/10">
                <div>
                    <h2 className="text-xl font-bold text-red-900 flex items-center gap-2">
                        <AlertOctagon className="text-red-500 fill-red-50" /> What shoppers don't see, but care about
                    </h2>
                    <p className="text-red-800/60 text-sm mt-1">Identify visual gaps causing lost sales.</p>
                </div>
                <button className="bg-black text-white px-4 py-2 rounded text-sm font-medium">Export Blockers</button>
            </div>

            <div className="divide-y divide-gray-100">
                {blockers.map((blocker) => {
                    const isExpanded = expandedKeys.has(blocker.id);
                    return (
                        <div key={blocker.id} className="group print:break-inside-avoid border-b border-gray-100 last:border-0">
                            <div
                                className={`p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors ${isExpanded ? 'bg-gray-50' : ''}`}
                                onClick={() => toggleExpand(blocker.id)}
                            >
                                <div className="flex items-center gap-6 flex-1">
                                    <span className="text-gray-400 font-mono w-4">{blocker.id}</span>

                                    {/* Relevance Dots (Red) */}
                                    <div className="flex flex-col gap-0.5 group/tooltip relative">
                                        <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider mb-0.5">Impact</span>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map(score => (
                                                <div
                                                    key={score}
                                                    className={`w-2.5 h-2.5 rounded-full ${score <= blocker.relevance_score ? 'bg-red-500' : 'bg-gray-200'}`}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Fallback Display Logic */}
                                    <div className="font-semibold text-gray-900 flex-1 ml-4 line-clamp-1">
                                        {blocker.blocker?.trim()
                                            ? blocker.blocker
                                            : (blocker.problem_description
                                                ? blocker.problem_description.slice(0, 60) + (blocker.problem_description.length > 60 ? "..." : "")
                                                : "Unnamed Conversion Issue")}
                                    </div>

                                    <div className="flex flex-col items-end gap-0.5">
                                        <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Mentions</span>
                                        <div className="bg-gray-50 border border-gray-200 h-8 w-8 flex items-center justify-center rounded text-xs font-bold text-gray-700">
                                            {blocker.data_points_count}
                                        </div>
                                    </div>
                                </div>

                                <div className="ml-4 text-gray-400">
                                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                </div>
                            </div>

                            {(isExpanded || autoExpandAll) && (
                                <div className="px-16 pb-8 pt-2 flex gap-12 bg-gray-50/50">
                                    <div className="flex-1">
                                        <h4 className="font-bold text-gray-900 mb-2">The Problem</h4>
                                        <p className="text-gray-600 text-sm leading-relaxed">{blocker.problem_description}</p>
                                    </div>

                                    <div className="flex-1">
                                        <h4 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                                            <Camera size={16} /> Visual Fixes
                                        </h4>
                                        <ul className="space-y-3">
                                            {blocker.visual_implementation_ideas.map((idea, i) => (
                                                <li key={i} className="flex gap-3 text-sm text-gray-700">
                                                    <Camera size={14} className="mt-1 text-gray-400 shrink-0" />
                                                    <span>{idea}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
