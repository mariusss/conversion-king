"use client";

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ProductGrid } from "@/components/dashboard/ProductGrid";
import { useState } from "react";
import AddProductModal from '@/components/AddProductModal';
import SuccessModal from '@/components/SuccessModal';
import DeleteProductModal from '@/components/DeleteProductModal';
import { useDashboard } from "@/context/DashboardContext";
import { Loader2 } from "lucide-react";

export default function ProductInsightsPage() {
    const { products, isConnected, startScraping, deleteProduct, scrapingJob } = useDashboard();

    // UI Modal States (local)
    const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
    const [productToDelete, setProductToDelete] = useState<string | null>(null);
    const [completionAsin, setCompletionAsin] = useState<string | null>(null);

    const handleAddProductClick = () => {
        setIsAddProductModalOpen(true);
    };

    const handleModalSubmit = async (asin: string) => {
        if (asin) {
            setIsAddProductModalOpen(false);
            await startScraping(asin);
        }
    };

    const confirmDelete = async () => {
        if (!productToDelete) return;
        await deleteProduct(productToDelete);
        setProductToDelete(null);
    };

    return (
        <div className="min-h-full bg-[#f9fafb] p-8">
            <DashboardHeader
                productsCount={products.length}
                onAddProductClick={handleAddProductClick}
                showAddProductCards={true}
            />

            <ProductGrid products={products} />

            {/* Global Scrape Progress Overlay (Optional: only if we want a big modal, otherwise the card handles it) */}
            {/* We can remove the full screen overlay since the card now shows progress, improving usability */}

            <AddProductModal
                isOpen={isAddProductModalOpen}
                onClose={() => setIsAddProductModalOpen(false)}
                onSubmit={handleModalSubmit}
            />

            <SuccessModal
                isOpen={!!completionAsin}
                onClose={() => setCompletionAsin(null)}
                asin={completionAsin}
            />

            <DeleteProductModal
                isOpen={!!productToDelete}
                onClose={() => setProductToDelete(null)}
                onConfirm={confirmDelete}
                asin={productToDelete}
            />
        </div>
    );
}
