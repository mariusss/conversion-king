
import React, { useState } from 'react';
import { ImageAuditItem } from '../types/product';
import { Image as ImageIcon, CheckCircle, AlertCircle, HelpCircle, Download } from 'lucide-react';

interface ImageAuditProps {
    audit: ImageAuditItem[];
    recommendations?: string[];
    reasoning?: string;
}

export default function ImageAudit({ audit, recommendations, reasoning }: ImageAuditProps) {
    const [selectedId, setSelectedId] = useState<string>(audit[0]?.id || '0');
    const [selectedCategory, setSelectedCategory] = useState<'design' | 'clarity' | 'val' | 'strength'>('design');

    if (!audit || audit.length === 0) return <div>No Image Audit Data</div>;

    // Calculate aggregated scores
    const avgDesign = audit.reduce((acc, item) => acc + item.scores.design, 0) / audit.length;
    const avgClarity = audit.reduce((acc, item) => acc + item.scores.clarity, 0) / audit.length;
    const avgValue = audit.reduce((acc, item) => acc + item.scores.val, 0) / audit.length;
    const avgStrength = audit.reduce((acc, item) => acc + item.scores.strength, 0) / audit.length;

    // Overall Average
    const avgScore = (avgDesign + avgClarity + avgValue + avgStrength) / 4;

    const selectedImage = audit.find(item => item.id === selectedId) || audit[0];

    const getScoreColor = (score: number) => {
        if (score >= 4.0) return 'bg-green-500';
        if (score >= 3.0) return 'bg-yellow-400';
        return 'bg-red-300';
    };

    const getScoreLabel = (score: number) => {
        if (score >= 4.5) return "Excellent";
        if (score >= 4.0) return "Good";
        if (score >= 3.0) return "Average";
        return "Needs Improvement";
    };

    const getIcon = (score: number) => {
        if (score < 3.5) return <AlertCircle size={14} className="text-red-400" />;
        return <CheckCircle size={14} className="text-green-600" />;
    };

    // Helper to render a clickable score tab
    const renderScoreTab = (key: 'design' | 'clarity' | 'val' | 'strength', label: string, score: number) => (
        <div
            onClick={() => setSelectedCategory(key)}
            className={`cursor-pointer p-4 rounded-lg transition-all border ${selectedCategory === key
                ? 'bg-white border-blue-500 shadow-sm ring-1 ring-blue-500'
                : 'bg-gray-50/50 border-transparent hover:bg-gray-100'
                }`}
        >
            <div className="flex justify-between text-sm font-bold text-gray-900 mb-2">
                <span>{label}</span>
                <span>{score.toFixed(1)} <span className="text-gray-400 font-normal">out of 5</span></span>
            </div>
            <div className="h-2 bg-gray-200 rounded-full mb-1">
                <div className={`h-full rounded-full ${getScoreColor(score)}`} style={{ width: `${(score / 5) * 100}%` }}></div>
            </div>
        </div>
    );

    // Initial check to prevent crash if data is old structure during migration
    // If analysis is undefined or missing keys, fallbacks handled safely below
    const currentAnalysis = selectedImage.analysis && (selectedImage.analysis as any)[selectedCategory]
        ? (selectedImage.analysis as any)[selectedCategory]
        : { see: "Loading specific analysis...", matters: "...", fix: "..." };

    return (
        <div className="mt-8 space-y-8">
            {/* Header / Overview Card */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            Image Audit Overview
                        </h2>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-8">
                    {/* Big Score */}
                    <div className="col-span-4 border-r border-gray-100 pr-8 text-center flex flex-col justify-center">
                        <div className="text-gray-400 text-sm mb-2">Overall Image Score</div>
                        <div className="text-7xl font-bold text-gray-900 mb-2">{avgScore.toFixed(1)}</div>
                        <div className="text-gray-400 text-sm mb-4">out of 5</div>
                        <p className="text-gray-400 text-xs italic">Based on AI analysis of {audit.length} images.</p>
                    </div>

                    {/* Score Bars */}
                    <div className="col-span-8 grid grid-cols-2 gap-x-12 gap-y-6">
                        {/* Design */}
                        <div>
                            <div className="flex justify-between text-sm font-bold text-gray-900 mb-1">
                                <span>Design & Image Quality</span>
                                <span>{avgDesign.toFixed(1)} <span className="text-gray-400 font-normal">out of 5</span></span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full mb-1">
                                <div className={`h-full rounded-full ${getScoreColor(avgDesign)}`} style={{ width: `${(avgDesign / 5) * 100}%` }}></div>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-500">{getIcon(avgDesign)} {getScoreLabel(avgDesign)}</div>
                        </div>

                        {/* Clarity */}
                        <div>
                            <div className="flex justify-between text-sm font-bold text-gray-900 mb-1">
                                <span>Message Clarity</span>
                                <span>{avgClarity.toFixed(1)} <span className="text-gray-400 font-normal">out of 5</span></span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full mb-1">
                                <div className={`h-full rounded-full ${getScoreColor(avgClarity)}`} style={{ width: `${(avgClarity / 5) * 100}%` }}></div>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-500">{getIcon(avgClarity)} {getScoreLabel(avgClarity)}</div>
                        </div>

                        {/* Value */}
                        <div>
                            <div className="flex justify-between text-sm font-bold text-gray-900 mb-1">
                                <span>Perceived Value</span>
                                <span>{avgValue.toFixed(1)} <span className="text-gray-400 font-normal">out of 5</span></span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full mb-1">
                                <div className={`h-full rounded-full ${getScoreColor(avgValue)}`} style={{ width: `${(avgValue / 5) * 100}%` }}></div>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-500">{getIcon(avgValue)} {getScoreLabel(avgValue)}</div>
                        </div>

                        {/* Strength */}
                        <div>
                            <div className="flex justify-between text-sm font-bold text-gray-900 mb-1">
                                <span>Message Strength</span>
                                <span>{avgStrength.toFixed(1)} <span className="text-gray-400 font-normal">out of 5</span></span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full mb-1">
                                <div className={`h-full rounded-full ${getScoreColor(avgStrength)}`} style={{ width: `${(avgStrength / 5) * 100}%` }}></div>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-500">{getIcon(avgStrength)} {getScoreLabel(avgStrength)}</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Gallery Strip */}
            <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                {audit.map((item) => (
                    <div
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`relative min-w-[140px] h-[140px] rounded-lg border-2 cursor-pointer overflow-hidden transition-all ${selectedId === item.id ? 'border-gray-900 ring-2 ring-gray-200' : 'border-gray-200 hover:border-gray-400'}`}
                    >
                        <img src={item.url} alt={item.label} className="w-full h-full object-contain p-2 bg-white" />
                        <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-gray-900/80 text-white text-[10px] font-bold rounded backdrop-blur-sm">
                            {item.label === "Main Image" ? "MAIN" : item.label.toUpperCase()}
                        </div>
                    </div>
                ))}
            </div>

            {/* Detailed Analysis (Interactive) */}
            <div className="bg-white rounded-lg border border-gray-200 p-8">
                <div className="flex items-center gap-4 mb-8">
                    <span className="px-2 py-1 border border-gray-200 rounded text-xs font-bold text-gray-500 uppercase">
                        {selectedImage.label === "Main Image" ? "MAIN" : "PT0" + selectedImage.id}
                    </span>
                    <h2 className="text-2xl font-bold text-gray-900">Detailed Image Audit</h2>
                </div>

                <div className="grid grid-cols-12 gap-12">
                    {/* Left: Image & Title */}
                    <div className="col-span-4">
                        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
                            <h4 className="font-bold text-gray-900 mb-1">Image {selectedImage.label} Message</h4>
                            <p className="text-xs text-gray-500 mb-4 truncate">{selectedImage.id === '0' ? "Red enameled cast iron Dutch oven" : "Premium cast iron built for high temperatures"}</p>

                            <div className="relative aspect-square bg-white rounded flex items-center justify-center">
                                <img src={selectedImage.url} alt={selectedImage.label} className="max-w-full max-h-full object-contain" />
                                <div className="absolute top-4 right-4 bg-white px-2 py-1 text-xs font-medium border border-gray-200 rounded shadow-sm">
                                    {selectedImage.label}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Middle: Scores (Tabs) */}
                    <div className="col-span-4 space-y-4 pt-4">
                        {renderScoreTab('design', 'Design & Image Quality', selectedImage.scores.design)}
                        {renderScoreTab('val', 'Perceived Value', selectedImage.scores.val)}
                        {renderScoreTab('strength', 'Message Strength', selectedImage.scores.strength)}
                        {renderScoreTab('clarity', 'Message Clarity', selectedImage.scores.clarity)}
                    </div>

                    {/* Right: Insights (Dynamic) */}
                    <div className="col-span-4 space-y-8 pt-4">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="w-6 h-6 flex items-center justify-center border border-gray-300 rounded text-xs font-bold text-gray-500">1</span>
                                <h4 className="font-bold text-gray-900">What we see</h4>
                            </div>
                            <p className="text-sm text-gray-600 leading-relaxed pl-9 min-h-[40px]">
                                {currentAnalysis.see}
                            </p>
                        </div>

                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="w-6 h-6 flex items-center justify-center border border-gray-300 rounded text-xs font-bold text-gray-500">2</span>
                                <h4 className="font-bold text-gray-900">Why it matters</h4>
                            </div>
                            <p className="text-sm text-gray-600 leading-relaxed pl-9 min-h-[40px]">
                                {currentAnalysis.matters}
                            </p>
                        </div>

                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="w-6 h-6 flex items-center justify-center border border-gray-300 rounded text-xs font-bold text-gray-500">3</span>
                                <h4 className="font-bold text-gray-900">How to fix</h4>
                            </div>
                            <p className="text-sm text-gray-600 leading-relaxed pl-9 min-h-[40px]">
                                {currentAnalysis.fix}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Recommendations & Reasoning Grid */}
            <div className="grid grid-cols-12 gap-8">

                {/* Recommended Fixes */}
                <div className="col-span-8 bg-white rounded-lg border border-gray-200 flex flex-col h-full">
                    <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-lg font-bold text-gray-900">Recommended Fixes</h3>
                        <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2 py-1 rounded-full">{recommendations?.length || 0}</span>
                    </div>
                    <div className="p-6 space-y-6 flex-1">
                        {recommendations && recommendations.length > 0 ? (
                            recommendations.map((rec, idx) => (
                                <div key={idx} className="flex gap-4 bg-gray-50 p-4 rounded-lg relative group transition-all hover:bg-gray-100">
                                    <div className="w-6 h-6 flex-shrink-0 flex items-center justify-center bg-white border border-gray-200 rounded text-xs font-bold text-gray-500 shadow-sm group-hover:border-gray-300">
                                        {idx + 1}
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed">{rec}</p>
                                </div>
                            ))
                        ) : (
                            <div className="text-gray-400 text-sm italic">No specific recommendations available.</div>
                        )}
                    </div>
                </div>

                {/* Why you got this score */}
                <div className="col-span-4 bg-white rounded-lg border border-gray-200 flex flex-col h-full">
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h3 className="text-lg font-bold text-gray-900">Why you got this score ({avgScore.toFixed(1)})</h3>
                    </div>
                    <div className="p-6 flex-1">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            {reasoning || "No detailed reasoning available."}
                        </p>
                    </div>
                </div>
            </div>

        </div>
    );
}
