"use client";

import Link from "next/link";
import { Trash2, Image as ImageIcon } from "lucide-react";
import { useState } from "react";

export interface Product {
    asin: string;
    title: string;
    image: string;
    loading?: boolean;
    rating?: number;
    reviews?: number;
}

function ProductImage({ src, alt }: { src: string, alt: string }) {
    const [error, setError] = useState(false);

    if (error || !src) {
        return <ImageIcon className="w-6 h-6 text-gray-300" />;
    }

    return (
        <img
            src={src}
            alt={alt}
            className="w-full h-full object-contain mix-blend-multiply p-1"
            onError={() => setError(true)}
        />
    );
}

export function ProductList({ products }: { products: Product[] }) {
    return (
        <div className="space-y-3">
            {products.length === 0 && (
                <div className="text-center py-10 text-gray-400 text-sm">No products found. Add one above!</div>
            )}
            {products.map((product) => (
                <Link key={product.asin} href={`/dashboard/${product.asin}/generate`}>
                    <div className="bg-white p-3 rounded-xl border border-gray-100 flex items-center gap-4 hover:shadow-sm transition-shadow cursor-pointer group h-20">
                        {/* Thumbnail */}
                        <div className="w-14 h-14 bg-gray-50 rounded-lg flex-shrink-0 relative overflow-hidden flex items-center justify-center border border-gray-100/50">
                            <ProductImage src={product.image} alt={product.title} />
                        </div>

                        {/* Title & Info */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                            <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-[10px] uppercase text-gray-400 font-bold tracking-wider">{product.asin}</span>
                            </div>
                            <h3 className="text-sm font-semibold text-gray-900 truncate pr-8 leading-tight">{product.title}</h3>
                        </div>

                        {/* Right Actions */}
                        <div className="flex items-center gap-6 pr-2">
                            {/* Stats (Hidden in List View usually, but could be added) */}
                            <div className="flex items-center text-gray-400 hover:text-gray-600">
                                <span className="text-xs font-medium">0</span>
                                <span className="ml-1 text-[10px] text-gray-300">♥</span>
                            </div>

                            {/* Delete (Hidden by default until hover) */}
                            <button
                                onClick={(e) => {
                                    e.preventDefault();
                                    // Handle delete
                                }}
                                className="p-2 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </Link>
            ))}
        </div>
    );
}
