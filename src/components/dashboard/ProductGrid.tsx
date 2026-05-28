"use client";

import Link from "next/link";
import { Flashlight, Star, Zap } from "lucide-react";
import { useState } from "react";
import type { Product } from "./ProductList";

function ProductImage({ src, alt }: { src: string, alt: string }) {
    const [error, setError] = useState(false);

    if (error || !src) {
        return <div className="w-full h-full bg-gray-50 flex items-center justify-center text-gray-300 font-bold text-xs">NO IMG</div>;
    }

    return (
        <img
            src={src}
            alt={alt}
            className="w-full h-full object-contain mix-blend-multiply p-4 transition-transform duration-500 group-hover:scale-105"
            onError={() => setError(true)}
        />
    );
}

interface ProductGridProps {
    products: Product[];
    actionLabel?: string;
    actionLinkBuilder?: (asin: string) => string;
}

import { useDashboard } from "@/context/DashboardContext";

export function ProductGrid({
    products,
    actionLabel = "Open insights",
    actionLinkBuilder = (asin) => `/dashboard/${asin}`
}: ProductGridProps) {
    const { scrapingJob } = useDashboard();

    return (
        <div className="grid grid-cols-4 gap-4">
            {products.length === 0 && (
                <div className="col-span-4 text-center py-10 text-gray-400 text-sm">No products found.</div>
            )}
            {products.map((product) => {
                const isScraping = scrapingJob?.asin === product.asin;
                const progress = isScraping ? scrapingJob.progress : 0;

                return (
                    <div key={product.asin} className="bg-white rounded-2xl border border-gray-100 p-4 flex flex-col h-[340px] hover:shadow-lg hover:border-gray-200 transition-all duration-300 group relative cursor-default">
                        {/* Top Badges */}
                        <div className="flex justify-between items-start mb-2 z-10">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50 px-2 py-1 rounded-md">{product.asin}</span>
                            <div className="flex gap-2 text-gray-300">
                                <button className="hover:text-red-500 transition-colors">♥ 0</button>
                                <button className="hover:text-black transition-colors">⋮</button>
                            </div>
                        </div>

                        {/* Image Area */}
                        <div className="flex-1 relative flex items-center justify-center overflow-hidden rounded-lg bg-white mb-4">
                            <ProductImage src={product.image} alt={product.title} />

                            {/* Loading Overlay */}
                            {(product.loading || isScraping) && (
                                <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center z-20 backdrop-blur-[2px]">
                                    <div className="w-8 h-8 rounded-full border-2 border-gray-100 border-t-black animate-spin mb-3"></div>
                                    <span className="text-xs font-bold tracking-wider mb-1">ANALYZING</span>
                                    <span className="text-[10px] font-mono text-gray-500">{isScraping ? `${progress}%` : "QUEUED"}</span>
                                </div>
                            )}
                        </div>

                        {/* Content Area */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug h-[40px]">{product.title}</h3>

                            {/* Rating Row */}
                            {((product as any).total_reviews_scraped != null && (product as any).sentiment_score != null) ? (
                                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                                    <Star className="w-3 h-3 fill-black text-black" />
                                    <span className="text-black font-bold">{((product as any).sentiment_score / 20).toFixed(1)}</span>
                                    <span className="text-gray-300">|</span>
                                    <span>{(product as any).total_reviews_scraped.toLocaleString()} Reviews</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400">
                                    <Star className="w-3 h-3 text-gray-300" />
                                    <span>No reviews yet</span>
                                </div>
                            )}


                            {/* Action Button */}
                            <Link href={actionLinkBuilder(product.asin)}>
                                <button disabled={product.loading || isScraping} className="w-full bg-black text-white text-xs font-bold py-3 rounded-lg flex items-center justify-center gap-2 hover:bg-gray-800 transition-colors mt-2 shadow-sm group-hover:shadow-md disabled:opacity-50 disabled:cursor-wait">
                                    <Zap className="w-3 h-3 fill-white" />
                                    {actionLabel}
                                </button>
                            </Link>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
