"use client";

import { use, useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { DashboardData } from "@/types/product";

// Components
import ProductInsights from "@/components/ProductInsights";
import ConversionDrivers from "@/components/ConversionDrivers";
import ConversionBlockers from "@/components/ConversionBlockers";
import ProductImprovements from "@/components/ProductImprovements";
import ImageAudit from "@/components/ImageAudit";
import CompetitorAnalysis from "@/components/CompetitorAnalysis";
import AnalysisStats from "@/components/AnalysisStats";
import ContextualLoader from "@/components/ContextualLoader";

export default function ReportPage({ params }: { params: Promise<{ asin: string }> }) {
    const { asin } = use(params);
    const [data, setData] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`/api/data/${asin}?t=${Date.now()}`)
            .then(res => res.ok ? res.json() : null)
            .then(result => {
                setData(result);
                setLoading(false);
                // SET DOCUMENT TITLE FOR PRINTING
                if (result && result.asin) {
                    document.title = `${result.asin} - Conversion King Analysis`;
                }
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, [asin]);

    if (loading) return <ContextualLoader />;
    if (!data) return <div className="h-screen flex items-center justify-center">No data found.</div>;

    const intel = data.product_intelligence;

    return (
        <div className="min-h-screen bg-white text-gray-900 print:bg-white print:text-black">
            {/* Navigation / Actions (Hidden on Print) */}
            <div className="print:hidden sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200 px-8 py-4 flex items-center justify-between">
                <Link
                    href={`/dashboard/${asin}`}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors font-medium"
                >
                    <ArrowLeft size={16} /> Back to Dashboard
                </Link>

                <button
                    onClick={() => window.print()}
                    className="flex items-center gap-2 bg-black text-white px-6 py-2.5 rounded-full font-bold shadow-lg hover:shadow-xl hover:bg-gray-800 transition-all transform hover:-translate-y-0.5"
                >
                    <Printer size={18} /> Print Client Report
                </button>
            </div>

            {/* Report Content */}
            <div className="max-w-[1200px] mx-auto p-8 md:p-12 space-y-12 print:p-6 print:space-y-6">

                {/* 1. Report Header */}
                <div className="text-center border-b-2 border-black pb-8 mb-12 print:mb-6 print:pb-6">
                    <div className="uppercase tracking-widest text-xs font-bold text-gray-500 mb-2">Conversion King Analysis</div>

                    {/* Title + Thumbnail */}
                    <div className="flex items-center justify-center gap-6 mb-6 print:mb-4">
                        {/* Thumbnail */}
                        {data.image && (
                            <img
                                src={data.image}
                                alt={data.title}
                                className="w-32 h-32 object-contain border border-gray-200 rounded p-1"
                            />
                        )}
                        <h1 className="text-4xl font-extrabold text-gray-900 max-w-3xl text-left print:text-2xl">{data.title}</h1>
                    </div>

                    <div className="flex items-center justify-center gap-6 text-sm text-gray-600">
                        <span className="bg-gray-100 px-3 py-1 rounded-full font-mono font-bold text-black">{data.asin}</span>
                        <span>{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>
                </div>

                {/* 2. Key Stats */}
                <section>
                    <h2 className="text-2xl font-bold mb-6 border-l-4 border-black pl-4 print:mb-4 print:text-xl">Executive Summary</h2>
                    <AnalysisStats data={data} />
                </section>

                {/* 3. Review Insights */}
                {intel?.review_insights && (
                    <section className="pt-8 border-t border-gray-100 mt-8 print:mt-6 print:pt-6">
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">01</span>
                            <h2 className="text-2xl font-bold print:text-xl">Customer Insights</h2>
                        </div>
                        <ProductInsights insights={intel.review_insights} autoExpandAll={true} />
                    </section>
                )}

                {/* 4. Conversion Drivers */}
                {intel?.conversion_drivers && (
                    <section className="pt-8 border-t border-gray-100 mt-8 print:mt-6 print:pt-6">
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">02</span>
                            <h2 className="text-2xl font-bold print:text-xl">Conversion Drivers</h2>
                        </div>
                        <ConversionDrivers drivers={intel.conversion_drivers} autoExpandAll={true} />
                    </section>
                )}

                {/* 5. Conversion Blockers */}
                {intel?.conversion_blockers && (
                    <section className="pt-8 border-t border-gray-100 mt-8 print:mt-6 print:pt-6">
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">03</span>
                            <h2 className="text-2xl font-bold print:text-xl">Conversion Blockers</h2>
                        </div>
                        <ConversionBlockers blockers={intel.conversion_blockers} autoExpandAll={true} />
                    </section>
                )}

                {/* 6. Improvements */}
                {intel?.product_improvements && (
                    <section className="pt-8 border-t border-gray-100 mt-8 print:mt-6 print:pt-6">
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">04</span>
                            <h2 className="text-2xl font-bold print:text-xl">Product Improvements</h2>
                        </div>
                        <ProductImprovements improvements={intel.product_improvements} autoExpandAll={true} />
                    </section>
                )}

                {/* 7. Image Audit */}
                {(data.image_audit && data.image_audit.length > 0) && (
                    <section className="pt-8 border-t border-gray-100 mt-8 print:mt-6 print:pt-6">
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">05</span>
                            <h2 className="text-2xl font-bold print:text-xl">Visual Audit</h2>
                        </div>
                        <ImageAudit
                            audit={data.image_audit}
                            recommendations={data.image_audit_recommendations || []}
                            reasoning={data.image_audit_reasoning || ""}
                        />
                    </section>
                )}

                {/* 8. Competitor Intel */}
                {data.visual_analysis && (
                    <section>
                        <div className="mb-6 flex items-center gap-3 print:mb-4">
                            <span className="text-4xl font-black text-gray-200 print:text-2xl">06</span>
                            <h2 className="text-2xl font-bold print:text-xl">Competitor Intelligence</h2>
                        </div>
                        <CompetitorAnalysis data={data.visual_analysis} />
                    </section>
                )}

                <div className="mt-12 pt-8 border-t border-gray-200 text-center text-gray-400 text-xs print:mt-6 print:pt-4">
                    Generated by Conversion King AI • {new Date().getFullYear()}
                </div>
            </div>
        </div>
    );
}
