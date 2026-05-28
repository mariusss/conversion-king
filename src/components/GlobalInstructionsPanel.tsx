"use client";

import { useState } from "react";
import { ChevronUp, ChevronDown, Info, Network } from "lucide-react";
import { cn } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";

interface GlobalInstructionsPanelProps {
    productRules: string;
    setProductRules: (value: string) => void;
    brandRules: string;
    setBrandRules: (value: string) => void;
}

export function GlobalInstructionsPanel({
    productRules,
    setProductRules,
    brandRules,
    setBrandRules
}: GlobalInstructionsPanelProps) {
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const params = useParams();
    const asin = typeof params?.asin === 'string' ? params.asin : '';

    // Derived active state
    const isActive = (productRules.length > 0) || (brandRules.length > 0);

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pointer-events-none">
            <div className={cn(
                "pointer-events-auto",
                "bg-white border-t border-x border-gray-200",
                "rounded-t-xl shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.1)]",
                "transition-all duration-300 ease-in-out",
                "w-[1200px] max-w-full", // Wider for 2 columns
                isOpen ? 'translate-y-0' : 'translate-y-[calc(100%-48px)]'
            )}>
                {/* Header / Toggle */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="w-full flex items-center justify-between px-6 py-3 bg-gray-50/50 hover:bg-gray-100 transition-colors rounded-t-xl cursor-pointer group"
                >
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-black text-white rounded-md">
                            <Info className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-sm font-bold text-gray-900 uppercase tracking-wide">
                            Global Instructions
                        </span>
                        <span className="text-xs text-gray-500 font-medium ml-2">
                            (Applies to all images)
                        </span>
                    </div>
                    <div className="flex items-center gap-3">
                        {isActive && !isOpen && (
                            <span className="text-[10px] bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded-full">
                                Active
                            </span>
                        )}
                        {isOpen ? (
                            <ChevronDown className="w-5 h-5 text-gray-400 group-hover:text-gray-600" />
                        ) : (
                            <ChevronUp className="w-5 h-5 text-gray-400 group-hover:text-gray-600" />
                        )}
                    </div>
                </button>

                {/* Content */}
                <div className="p-6 bg-white border-t border-gray-100">
                    <div className="grid grid-cols-2 gap-8">
                        {/* LEFT: Product Rules */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1">
                                    Product Rules
                                    <Info className="w-3 h-3 text-gray-400" />
                                </label>
                                <span className={cn(
                                    "text-[10px]",
                                    productRules.length > 2000 ? "text-red-500 font-bold" : "text-gray-400"
                                )}>
                                    {productRules.length} / 2000
                                </span>
                            </div>
                            <textarea
                                value={productRules}
                                onChange={(e) => setProductRules(e.target.value)}
                                placeholder="Define what's important about the product for all image generations (e.g. 'Always show the logo', 'Keep the bottle shape')."
                                className="w-full h-32 p-4 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-black/5 focus:border-black/10 transition-all resize-none outline-none text-gray-700 placeholder:text-gray-400 leading-relaxed"
                            />
                        </div>

                        {/* RIGHT: Brand Rules */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1">
                                    Brand Rules
                                    <Info className="w-3 h-3 text-gray-400" />
                                </label>
                                <span className={cn(
                                    "text-[10px]",
                                    brandRules.length > 2000 ? "text-red-500 font-bold" : "text-gray-400"
                                )}>
                                    {brandRules.length} / 2000
                                </span>
                            </div>
                            <textarea
                                value={brandRules}
                                onChange={(e) => setBrandRules(e.target.value)}
                                placeholder="Define the brand aesthetic (e.g. 'Minimalist, lots of whitespace', 'Use warm lighting', 'No text overlays')."
                                className="w-full h-32 p-4 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-black/5 focus:border-black/10 transition-all resize-none outline-none text-gray-700 placeholder:text-gray-400 leading-relaxed"
                            />
                        </div>
                    </div>

                    <div className="mt-4 flex justify-end">
                        <button
                            onClick={() => setIsOpen(false)}
                            className="text-xs font-bold text-gray-500 hover:text-gray-900 px-4 py-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            Collapse Panel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
