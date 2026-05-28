"use client";

import {
    ArrowLeft,
    ExternalLink,
    Star,
    Zap,
    AlertOctagon,
    Wrench,
    Image as ImageIcon,
    Printer
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, use } from "react";
import ProductInsights from "@/components/ProductInsights";
import ConversionDrivers from "@/components/ConversionDrivers";
import ConversionBlockers from "@/components/ConversionBlockers";
import ProductImprovements from "@/components/ProductImprovements";
import ImageAudit from "@/components/ImageAudit";
import CompetitorAnalysis from "@/components/CompetitorAnalysis";
import AnalysisStats from "@/components/AnalysisStats";
import ContextualLoader from "@/components/ContextualLoader";
import { DashboardData } from "@/types/product";
import VariantSwitcher from "@/components/VariantSwitcher";
import AddVariantModal from "@/components/AddVariantModal";

function ProductImage({ src, alt }: { src: string, alt: string }) {
    const [error, setError] = useState(false);
    if (error || !src) return <ImageIcon className="w-10 h-10 text-gray-300" />;
    return <img src={src} alt={alt} className="w-full h-full object-contain mix-blend-multiply" onError={() => setError(true)} />;
}

export default function ProductInsightsPage({ params }: { params: Promise<{ asin: string }> }) {
    const { asin } = use(params);
    const [data, setData] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'insights' | 'drivers' | 'blockers' | 'improvements' | 'audit' | 'competitors'>('insights');

    // Variant state
    const [variants, setVariants] = useState<any[]>([]);
    const [activeVariantId, setActiveVariantId] = useState<string>('default');
    const [isAddVariantModalOpen, setIsAddVariantModalOpen] = useState(false);

    // Load product data
    useEffect(() => {
        fetch(`/api/data/${asin}?t=${Date.now()}`)
            .then(res => res.ok ? res.json() : null)
            .then(result => {
                console.log('[ProductPage] Fetched data for', asin, 'visual_analysis:', {
                    exists: !!result?.visual_analysis,
                    trends: result?.visual_analysis?.category_trends?.length || 0,
                    strengths: result?.visual_analysis?.competitor_strengths?.length || 0
                });
                setData(result);
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, [asin]);

    // Load variants
    useEffect(() => {
        fetch(`/api/products/${asin}/variants`)
            .then(res => res.json())
            .then(data => {
                setVariants(data.variants || []);
                setActiveVariantId(data.activeVariant || 'default');
            })
            .catch(err => console.error('Failed to load variants:', err));
    }, [asin]);

    const handleVariantSwitch = async (variantId: string) => {
        try {
            await fetch(`/api/products/${asin}/variants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ variantId })
            });
            setActiveVariantId(variantId);
        } catch (err) {
            console.error('Failed to switch variant:', err);
        }
    };

    const handleAddVariant = async (name: string, attributes: Record<string, string>) => {
        try {
            const res = await fetch(`/api/products/${asin}/variants`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, attributes })
            });
            const result = await res.json();
            if (result.success) {
                setVariants([...variants, result.variant]);
                setActiveVariantId(result.variant.id);
                setIsAddVariantModalOpen(false);
            }
        } catch (err) {
            console.error('Failed to add variant:', err);
        }
    };

    const handleDeleteVariant = async (variantId: string) => {
        try {
            const res = await fetch(`/api/products/${asin}/variants`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ variantId })
            });
            const result = await res.json();
            if (result.success) {
                setVariants(variants.filter(v => v.id !== variantId));
                if (activeVariantId === variantId) {
                    setActiveVariantId(result.activeVariant);
                }
            }
        } catch (err) {
            console.error('Failed to delete variant:', err);
        }
    };

    const handleRenameVariant = async (variantId: string, name: string) => {
        try {
            const res = await fetch(`/api/products/${asin}/variants`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ variantId, name })
            });
            const result = await res.json();
            if (result.success) {
                setVariants(variants.map(v => v.id === variantId ? result.variant : v));
            }
        } catch (err) {
            console.error('Failed to rename variant:', err);
        }
    };

    if (loading) return <ContextualLoader />;
    if (!data) return <div className="h-screen flex items-center justify-center">No data found.</div>;

    const renderContent = () => {
        const intel = data.product_intelligence;

        // Safety check if intel is missing
        if (!intel) return <div>Intelligence Data Not Found</div>;

        switch (activeTab) {
            case 'insights':
                return <ProductInsights insights={intel.review_insights} />;
            case 'drivers':
                return <ConversionDrivers drivers={intel.conversion_drivers} />;
            case 'blockers':
                return <ConversionBlockers blockers={intel.conversion_blockers} />;
            case 'improvements':
                return <ProductImprovements improvements={intel.product_improvements} />;
            case 'audit':
                return <ImageAudit
                    audit={data.image_audit || []}
                    recommendations={data.image_audit_recommendations || []}
                    reasoning={data.image_audit_reasoning || ""}
                />;
            case 'competitors':
                return <CompetitorAnalysis data={data.visual_analysis || null} />;
            default:
                return <div>Coming Soon</div>;
        }
    };

    return (
        <div className="min-h-full bg-[#f9fafb]">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard" className="p-2 hover:bg-gray-100 rounded-full"><ArrowLeft className="w-4 h-4 text-gray-500" /></Link>
                    <span className="text-sm font-medium text-gray-900">Dashboard / {asin}</span>
                </div>
                <div className="flex items-center gap-3">
                    <Link href={`/dashboard/${asin}/generate`} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-md text-xs font-bold hover:bg-blue-700 shadow-sm transition-all transform hover:-translate-y-0.5">
                        <ImageIcon size={14} /> Generate Images
                    </Link>
                    <Link href={`/dashboard/${asin}/report`} className="flex items-center gap-1.5 px-3 py-1.5 bg-black text-white rounded-md text-xs font-bold hover:bg-gray-800 shadow-sm transition-all transform hover:-translate-y-0.5">
                        <Printer size={14} /> Export Client Report
                    </Link>
                    <button onClick={() => window.open(`https://amazon.com/dp/${asin}`, '_blank')} className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-md text-xs font-medium hover:bg-gray-50">
                        <ExternalLink className="w-3 h-3" /> Amazon Page
                    </button>
                </div>
            </div>

            {/* Layout */}
            <div className="max-w-[1600px] mx-auto p-6 grid grid-cols-12 gap-8 print:block print:w-full print:max-w-none print:p-0">
                {/* Sidebar */}
                <div className="col-span-2 space-y-1 print:hidden">
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-2 mt-2">Understand Customer</div>

                    <button
                        onClick={() => setActiveTab('insights')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'insights' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <Star className="w-4 h-4" /> Review Insights
                    </button>

                    <button
                        onClick={() => setActiveTab('drivers')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'drivers' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <Zap className="w-4 h-4" /> Conversion Drivers
                    </button>

                    <button
                        onClick={() => setActiveTab('blockers')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'blockers' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <AlertOctagon className="w-4 h-4" /> Conversion Blockers
                    </button>

                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-2 mt-6">Improve Product</div>

                    <button
                        onClick={() => setActiveTab('improvements')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'improvements' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <Wrench className="w-4 h-4" /> Improvements
                    </button>

                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-2 mt-6">Optimize Marketing</div>
                    <button
                        onClick={() => setActiveTab('audit')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'audit' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <ImageIcon className="w-4 h-4" /> Image Audit
                    </button>
                    <button
                        onClick={() => setActiveTab('competitors')}
                        className={`w-full text-left px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2 ${activeTab === 'competitors' ? 'bg-black text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    >
                        <Zap className="w-4 h-4" /> Competitor Intel
                    </button>
                </div>

                {/* Main Content */}
                <div className="col-span-10 print:w-full print:col-span-12">
                    <div className="bg-white p-6 rounded-lg border border-gray-200 mb-6 flex items-start gap-4 print:border-none print:shadow-none print:p-0">
                        <div className="w-16 h-16 border rounded bg-gray-50 p-1 flex-shrink-0">
                            <ProductImage src={data.image} alt={data.title} />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <h1 className="text-lg font-bold line-clamp-1">{data.title}</h1>
                                {variants.length > 0 && (
                                    <VariantSwitcher
                                        variants={variants}
                                        activeVariantId={activeVariantId}
                                        onSwitch={handleVariantSwitch}
                                        onAddVariant={() => setIsAddVariantModalOpen(true)}
                                        onDelete={handleDeleteVariant}
                                        onRename={handleRenameVariant}
                                    />
                                )}
                            </div>
                            <div className="flex items-center gap-4 text-xs text-gray-500">
                                <span>ASIN: {data.asin}</span>
                                <span>Reviews: {data.totalReviews}</span>
                                <span className={`px-2 py-0.5 rounded-full ${data.confidence === 'High' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                    Confidence: {data.confidence}
                                </span>
                            </div>
                        </div>
                    </div>

                    <AnalysisStats data={data} />

                    {renderContent()}
                </div>
            </div>

            <AddVariantModal
                isOpen={isAddVariantModalOpen}
                onClose={() => setIsAddVariantModalOpen(false)}
                onSubmit={handleAddVariant}
            />
        </div>
    );
}
