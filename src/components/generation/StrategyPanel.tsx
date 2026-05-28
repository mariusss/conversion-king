import React from 'react';
import { cn } from "@/lib/utils";
import type { ProductStrategyData } from "@/lib/types";

export function StrategyPanel({
    data,
    title,
    holisticItem,
    currentPrompt,
    onPromptChange
}: {
    data?: ProductStrategyData,
    title?: string,
    holisticItem?: import("@/lib/types").HolisticStrategyItem,
    currentPrompt?: string,
    onPromptChange?: (val: string) => void
}) {
    return (
        <div className="flex flex-col h-full bg-white">
            {/* Header - Simplified */}
            <div className="px-6 pt-6 pb-2">
                <div className="text-xs font-bold text-gray-900 uppercase tracking-widest">
                    Prompt Editor
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 px-6 pb-6">
                <div className="flex flex-col h-full">
                    <textarea
                        value={currentPrompt || ""}
                        onChange={(e) => onPromptChange?.(e.target.value)}
                        placeholder="Enter your custom prompt here..."
                        className="w-full h-full p-4 rounded-xl border border-gray-200 bg-gray-50 text-xs text-gray-600 focus:outline-none focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all resize-none font-medium leading-relaxed"
                    />
                    <div className="mt-2 text-[10px] text-gray-400 text-right">
                        Manual Mode Active
                    </div>
                </div>
            </div>
        </div>
    );
}
