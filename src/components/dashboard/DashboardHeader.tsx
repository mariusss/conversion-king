"use client";

import { Package, Plus, Search } from "lucide-react";

interface DashboardHeaderProps {
    productsCount?: number;
    showAddProductCards?: boolean;
    onAddProductClick?: () => void;
}

export function DashboardHeader({
    productsCount = 0,
    showAddProductCards = true,
    onAddProductClick
}: DashboardHeaderProps) {
    return (
        <div className="mb-8">
            {/* Top Greeting */}
            <div className="flex items-center justify-between mb-8">
                <h1 className="text-2xl font-semibold mb-1">Hey, Marius 👋</h1>
            </div>

            {/* Action Cards */}
            {showAddProductCards && (
                <div className="grid grid-cols-4 gap-4 mb-8">
                    {/* Amazon Card - Black */}
                    <div
                        onClick={onAddProductClick}
                        className="aspect-[2/1] bg-black rounded-xl p-5 text-white flex flex-col justify-between cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden group"
                    >
                        <span className="text-[10px] font-bold tracking-widest text-gray-400 z-10">ADD PRODUCT</span>
                        <div className="flex items-end justify-between z-10">
                            <span className="text-lg font-bold">Amazon</span>
                            <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                                <span className="text-lg font-bold">a</span>
                            </div>
                        </div>
                    </div>

                    {/* New Launch Card - Black */}
                    <div className="aspect-[2/1] bg-black rounded-xl p-5 text-white flex flex-col justify-between cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden group">
                        <span className="text-[10px] font-bold tracking-widest text-gray-400 z-10">ADD PRODUCT</span>
                        <div className="flex items-end justify-between z-10">
                            <span className="text-lg font-bold">New Launch</span>
                            <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                                <Plus className="w-4 h-4" />
                            </div>
                        </div>
                    </div>

                    {/* Shopify Card - Gray */}
                    <div className="aspect-[2/1] bg-[#e5e7eb] rounded-xl p-5 text-gray-400 flex flex-col justify-between cursor-not-allowed relative overflow-hidden">
                        <span className="text-[10px] font-bold tracking-widest text-gray-400/50 z-10">ADD PRODUCT</span>
                        <div className="flex items-end justify-between z-10">
                            <span className="text-lg font-bold text-gray-500">Shopify</span>
                            <div className="w-8 h-8 bg-white/50 rounded-full flex items-center justify-center opacity-50">
                                {/* Icon placeholder if needed */}
                            </div>
                        </div>
                    </div>

                    {/* Other Marketplaces Card - Gray */}
                    <div className="aspect-[2/1] bg-[#e5e7eb] rounded-xl p-5 text-gray-400 flex flex-col justify-between cursor-not-allowed relative overflow-hidden">
                        <span className="text-[10px] font-bold tracking-widest text-gray-400/50 z-10">ADD PRODUCT</span>
                        <div className="flex items-end justify-between z-10">
                            <span className="text-lg font-bold text-gray-500 leading-tight">Other<br />Marketplaces</span>
                            <div className="w-8 h-8 bg-white/50 rounded-full flex items-center justify-center opacity-50">
                                {/* Icon placeholder */}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Tabs */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex gap-2">
                    <button className="px-5 py-2 rounded-full bg-black text-white text-xs font-bold shadow-sm">
                        All Products <span className="text-gray-500 ml-1.5 font-medium">{productsCount}</span>
                    </button>
                    <button className="px-5 py-2 rounded-full bg-white border border-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-50 transition-colors">
                        Liked Products <span className="text-gray-400 ml-1.5 font-medium">0</span>
                    </button>
                    <button className="px-5 py-2 rounded-full bg-white border border-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-50 transition-colors">
                        Comparisons <span className="text-gray-400 ml-1.5 font-medium">0</span>
                    </button>
                    <button className="px-5 py-2 rounded-full bg-white border border-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-50 transition-colors">
                        Demo Products <span className="text-gray-400 ml-1.5 font-medium">7</span>
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative group">
                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-black transition-colors" />
                        <input
                            type="text"
                            placeholder="Search"
                            className="pl-11 pr-4 py-2 rounded-full bg-white border-none text-xs font-medium w-64 placeholder:text-gray-400 ring-1 ring-gray-100 focus:ring-black focus:outline-none transition-all shadow-sm"
                        />
                    </div>
                    <button className="px-5 py-2 rounded-full bg-white border-none text-gray-600 text-xs font-bold hover:bg-gray-50 shadow-sm ring-1 ring-gray-100 transition-colors">
                        All Brands
                    </button>
                </div>
            </div>
        </div>
    );
}
