"use client";

import { Search, Package, Plus, Loader2, Image as ImageIcon, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";
import AddProductModal from '@/components/AddProductModal';
import SuccessModal from '@/components/SuccessModal';
import DeleteProductModal from '@/components/DeleteProductModal';

function ProductImage({ src, alt }: { src: string, alt: string }) {
    const [error, setError] = useState(false);

    if (error || !src) {
        return <ImageIcon className="w-6 h-6 text-gray-300" />;
    }

    return (
        <img
            src={src}
            alt={alt}
            className="w-full h-full object-contain mix-blend-multiply"
            onError={() => setError(true)}
        />
    );
}

export default function DashboardPage() {
    const [isScrapingModalOpen, setIsScrapingModalOpen] = useState(false);
    const [scrapingAsin, setScrapingAsin] = useState<string | null>(null);
    const [completionAsin, setCompletionAsin] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [statusMsg, setStatusMsg] = useState("");
    const [isConnected, setIsConnected] = useState(false);
    const [products, setProducts] = useState<any[]>([]);

    // UI Modal States
    const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
    const [productToDelete, setProductToDelete] = useState<string | null>(null);

    // Load Products & Auth Status
    // Load Products & Auth Status
    useEffect(() => {
        // Function to safely merge server products with optimistic local state
        const loadProducts = () => {
            fetch('/api/products')
                .then(res => res.json())
                .then(serverData => {
                    console.log('[Dashboard] Loaded products:', serverData.map((p: any) => ({
                        asin: p.asin,
                        reviews: p.total_reviews_scraped,
                        sentiment: p.sentiment_score
                    })));
                    setProducts(currentProducts => {
                        // Find any optimistic items (loading=true) that are NOT in server data yet
                        const optimisticItems = currentProducts.filter(p => p.loading && !serverData.find((s: any) => s.asin === p.asin));
                        // Return Server Data + Optimistic Items
                        return [...serverData, ...optimisticItems];
                    });
                })
                .catch(err => console.error("Failed to load products", err));
        };

        loadProducts();

        fetch('/api/auth/status')
            .then(res => res.json())
            .then(data => setIsConnected(data.connected));

    }, []); // Run ONCE on mount. Manual refreshes happen on completion.

    // Polling Effect
    useEffect(() => {
        if (!scrapingAsin) return;

        const interval = setInterval(() => {
            fetch(`/api/status/${scrapingAsin}`)
                .then(res => res.json())
                .then(data => {
                    setProgress(data.percent);
                    setStatusMsg(data.message);
                    if (data.percent >= 100) {
                        clearInterval(interval);
                        setCompletionAsin(scrapingAsin);
                        setScrapingAsin(null);
                        setIsScrapingModalOpen(false); // Close modal if open

                        // Force refresh of products to get final data
                        fetch('/api/products')
                            .then(res => res.json())
                            .then(data => setProducts(data));
                    }
                })
                .catch(err => console.error("Polling error", err));
        }, 1000);

        return () => clearInterval(interval);
    }, [scrapingAsin]);

    const handleScrapeClick = () => {
        setIsAddProductModalOpen(true);
    };

    const handleModalSubmit = (asin: string) => {
        if (asin) {
            setScrapingAsin(asin);
            setIsScrapingModalOpen(true); // Open status modal
            setProgress(0);
            setStatusMsg("Initializing...");
            setIsAddProductModalOpen(false); // Close add modal

            // Optimistically add
            if (!products.find(p => p.asin === asin)) {
                setProducts(prev => [...prev, { asin, title: "Loading...", image: "", loading: true }]);
            }

            fetch('/api/scrape', {
                method: 'POST',
                body: JSON.stringify({ asin })
            }).then(res => res.json())
                .then(data => console.log(data.message))
                .catch(err => {
                    alert("Failed to start scrape");
                    setScrapingAsin(null);
                    setProducts(prev => prev.filter(p => p.asin !== asin));
                });
        }
    };

    const handleDeleteClick = (e: React.MouseEvent, asin: string) => {
        e.preventDefault();
        setProductToDelete(asin);
    };

    const confirmDelete = async () => {
        if (!productToDelete) return;
        const asin = productToDelete;

        // Optimistic Update
        setProducts(prev => prev.filter(p => p.asin !== asin));

        try {
            await fetch(`/api/products/${asin}`, { method: 'DELETE' });
        } catch (err) {
            console.error("Delete failed", err);
            alert("Failed to delete from server.");
        }
    };

    return (
        <div className="min-h-full bg-[#f9fafb] p-8">
            {/* Top Header Section */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-semibold mb-1">Hey, Marius 👋</h1>
                </div>

                <button
                    onClick={() => {
                        fetch('/api/auth/amazon', { method: 'POST' })
                            .then(res => res.json())
                            .then(data => {
                                alert("Amazon Log-In Window Opened. \n\nSign in there, then close it.");
                                setTimeout(() => setIsConnected(true), 5000);
                            });
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${isConnected
                        ? "bg-green-100 text-green-700 border border-green-200 cursor-default"
                        : "bg-yellow-400 hover:bg-yellow-500 text-black"
                        }`}
                >
                    {isConnected ? (
                        <>
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            Account Connected
                        </>
                    ) : (
                        <>
                            <img src="https://upload.wikimedia.org/wikipedia/commons/d/de/Amazon_icon.png" className="w-4 h-4 object-contain" />
                            Connect Account
                        </>
                    )}
                </button>
            </div>

            {/* Scrape Progress Overlay */}
            {scrapingAsin && isScrapingModalOpen && (
                <div
                    className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm"
                    onClick={() => setIsScrapingModalOpen(false)}
                >
                    <div
                        className="bg-white p-8 rounded-xl shadow-2xl w-[400px] text-center relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setIsScrapingModalOpen(false)}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                        >
                            ✕
                        </button>

                        <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4 text-black" />
                        <h2 className="text-xl font-bold mb-2">Scraping {scrapingAsin}</h2>
                        <p className="text-gray-500 text-sm mb-6">{statusMsg}</p>

                        <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2 overflow-hidden">
                            <div className="bg-black h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                        </div>
                        <p className="text-xs font-bold text-right">{progress}%</p>

                        <p className="text-[10px] text-gray-400 mt-4">You can close this window. Analysis will continue in the background.</p>
                    </div>
                </div>
            )}

            {/* Action Cards */}
            <div className="grid grid-cols-4 gap-4 mb-8">
                <div
                    onClick={handleScrapeClick}
                    className="aspect-[2/1] bg-black rounded-xl p-5 text-white flex flex-col justify-between cursor-pointer hover:opacity-90 transition-opacity"
                >
                    <span className="text-xs font-semibold tracking-wider text-gray-400">ADD PRODUCT</span>
                    <div className="flex items-end justify-between">
                        <span className="text-lg font-medium">Amazon</span>
                        <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                            <Package className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                <div className="aspect-[2/1] bg-black rounded-xl p-5 text-white flex flex-col justify-between cursor-pointer hover:opacity-90 transition-opacity">
                    <span className="text-xs font-semibold tracking-wider text-gray-400">ADD PRODUCT</span>
                    <div className="flex items-end justify-between">
                        <span className="text-lg font-medium">New Launch</span>
                        <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                            <Plus className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                <div className="aspect-[2/1] bg-gray-200/50 rounded-xl p-5 text-gray-400 flex flex-col justify-center items-center cursor-not-allowed border border-dashed border-gray-300">
                    <span className="font-medium">Shopify</span>
                </div>
                <div className="aspect-[2/1] bg-gray-200/50 rounded-xl p-5 text-gray-400 flex flex-col justify-center items-center cursor-not-allowed border border-dashed border-gray-300">
                    <span className="font-medium">Other Marketplaces</span>
                </div>
            </div>

            {/* Scale Filter Tabs */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex gap-2">
                    <button className="px-4 py-1.5 rounded-full bg-black text-white text-xs font-medium">All Products <span className="text-gray-400 ml-1">{products.length}</span></button>
                    <button className="px-4 py-1.5 rounded-full bg-white border border-gray-200 text-gray-600 text-xs font-medium hover:bg-gray-50">Liked Products <span className="text-gray-400 ml-1">0</span></button>
                    <button className="px-4 py-1.5 rounded-full bg-white border border-gray-200 text-gray-600 text-xs font-medium hover:bg-gray-50">Comparisons <span className="text-gray-400 ml-1">0</span></button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Search" className="pl-9 pr-4 py-1.5 rounded-full bg-white border border-gray-200 text-xs w-64 focus:outline-none focus:ring-1 focus:ring-black" />
                    </div>
                    <button className="px-4 py-1.5 rounded-full bg-white border border-gray-200 text-gray-600 text-xs font-medium hover:bg-gray-50">All Brands</button>
                </div>
            </div>

            {/* Product List */}
            <div className="space-y-3">
                {products.length === 0 && (
                    <div className="text-center py-10 text-gray-400 text-sm">No products found. Add one above!</div>
                )}
                {products.map((product) => (
                    <Link key={product.asin} href={`/dashboard/${product.asin}`}>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 flex items-center gap-4 hover:shadow-sm transition-shadow cursor-pointer group">
                            <div className="w-16 h-16 bg-gray-100 rounded-md flex-shrink-0 relative overflow-hidden flex items-center justify-center">
                                <ProductImage src={product.image} alt={product.title || product.asin} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] uppercase text-gray-400 font-medium tracking-wide">{product.asin}</span>
                                </div>
                                <h3 className="text-sm font-medium text-gray-900 truncate pr-8">{product.title || "Loading..."}</h3>

                                {/* Star Rating and Review Count */}
                                {(product.total_reviews_scraped != null && product.sentiment_score != null) && (
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <div className="flex items-center gap-1">
                                            <span className="text-yellow-400 text-sm">★</span>
                                            <span className="text-xs font-semibold text-gray-700">
                                                {(product.sentiment_score / 20).toFixed(1)}
                                            </span>
                                        </div>
                                        <span className="text-xs text-gray-400">•</span>
                                        <span className="text-xs text-gray-500">
                                            {product.total_reviews_scraped.toLocaleString()} Reviews
                                        </span>
                                    </div>
                                )}



                                {/* IN-ROW PROGRESS BAR */}
                                {scrapingAsin === product.asin && (
                                    <div className="mt-2 w-full max-w-md bg-gray-50 p-2 rounded-lg border border-gray-100 animate-pulse">
                                        <div className="flex justify-between items-center text-[10px] text-gray-500 mb-1.5">
                                            <span className="font-medium text-black">{statusMsg || "Processing..."}</span>
                                            <span className="font-bold">{progress}%</span>
                                        </div>
                                        <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                                            <div className="h-full bg-black transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-4">
                                {/* Hide badge if scraping this exact product, as bar is shown */}
                                {scrapingAsin !== product.asin && (
                                    <span className={`text-xs px-2 py-1 rounded ${product.loading ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                                        {product.loading ? "Queued..." : "Analysis Ready"}
                                    </span>
                                )}

                                <button
                                    onClick={(e) => handleDeleteClick(e, product.asin)}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                                    title="Delete Product"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>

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
