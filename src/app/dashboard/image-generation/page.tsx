"use client";

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ProductGrid } from "@/components/dashboard/ProductGrid";
import { useDashboard } from "@/context/DashboardContext";

export default function ImageGenerationPage() {
    const { products } = useDashboard();

    return (
        <div className="min-h-full bg-[#f9fafb] p-8">
            <DashboardHeader
                productsCount={products.length}
                showAddProductCards={false}
            />
            <ProductGrid
                products={products}
                actionLabel="Generate images"
                actionLinkBuilder={(asin) => `/dashboard/${asin}/generate`}
            />
        </div>
    );
}
