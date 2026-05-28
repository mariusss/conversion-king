'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

interface Variant {
    id: string;
    name: string;
    attributes: Record<string, string>;
    isDefault?: boolean;
}

interface ProductCardProps {
    asin: string;
    title: string;
    thumbnail: string;
    variants: Variant[];
}

export function ProductCard({ asin, title, thumbnail, variants }: ProductCardProps) {
    // Default to first variant or 'default'
    const defaultVariant = variants.find(v => v.isDefault)?.id || variants[0]?.id || 'default';
    const [selectedVariant, setSelectedVariant] = useState(defaultVariant);

    // Format variant display text
    const formatVariantLabel = (variant: Variant) => {
        const attrs = Object.values(variant.attributes);
        if (attrs.length > 0) {
            return `${variant.name} (${attrs.join(', ')})`;
        }
        return variant.name;
    };

    return (
        <div className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-shadow duration-200">
            {/* Thumbnail */}
            <div className="relative w-full aspect-square mb-4 bg-gray-50 rounded-lg overflow-hidden">
                <Image
                    src={thumbnail}
                    alt={title}
                    fill
                    className="object-contain p-4"
                    unoptimized
                />
            </div>

            {/* Title */}
            <h3 className="font-semibold text-lg text-gray-900 mb-1 line-clamp-2">
                {title}
            </h3>
            <p className="text-sm text-gray-500 mb-4">ASIN: {asin}</p>

            {/* Variant Selector */}
            <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Variant
                </label>
                <select
                    value={selectedVariant}
                    onChange={(e) => setSelectedVariant(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                    {variants.map(variant => (
                        <option key={variant.id} value={variant.id}>
                            {formatVariantLabel(variant)}
                        </option>
                    ))}
                </select>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
                <Link
                    href={`/products/${asin}/insights?variant=${selectedVariant}`}
                    className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-md hover:bg-purple-700 transition-colors text-center"
                >
                    Product Insights
                </Link>
                <Link
                    href={`/products/${asin}/generate?variant=${selectedVariant}`}
                    className="px-4 py-2 bg-purple-100 text-purple-700 text-sm font-medium rounded-md hover:bg-purple-200 transition-colors text-center"
                >
                    Image Creation
                </Link>
            </div>
        </div>
    );
}
