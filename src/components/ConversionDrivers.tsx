
import React, { useState } from 'react';
import { ConversionDriver } from '../types/product';
import { Camera, ChevronDown, ChevronUp, User, ShoppingBag, Database, MessageSquare, ExternalLink } from 'lucide-react';

interface ConversionDriversProps {
    drivers: ConversionDriver[];
    autoExpandAll?: boolean;
}

export default function ConversionDrivers({ drivers, autoExpandAll = false }: ConversionDriversProps) {
    const [expandedKeys, setExpandedKeys] = useState<Set<number>>(new Set());

    const toggleExpand = (id: number) => {
        setExpandedKeys(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const exportToCSV = () => {
        if (!drivers || drivers.length === 0) return;

        const headers = ['ID', 'Title', 'Relevance Score', 'Description', 'Journey Stage', 'Data Points Count', 'Visual Implementation Ideas'];

        const csvContent = [
            headers.join(','),
            ...drivers.map(driver => [
                driver.id,
                `"${driver.title.replace(/"/g, '""')}"`,
                driver.relevance_score,
                `"${driver.description.replace(/"/g, '""')}"`,
                driver.journey_stage,
                driver.data_points_count,
                `"${driver.visual_implementation_ideas.join('; ').replace(/"/g, '""')}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'conversion_drivers.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (!drivers || drivers.length === 0) return <div>No Drivers Found</div>;

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mt-8 print:overflow-visible print:border-none">
            {/* Header */}
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <div className="flex items-center gap-3">
                    <h2 className="text-xl font-bold text-gray-900">Conversion Driver</h2>
                    <span className="bg-white border border-gray-200 px-2.5 py-0.5 rounded text-sm font-bold text-gray-600">
                        {drivers.length}
                    </span>
                </div>
                <button
                    onClick={exportToCSV}
                    className="bg-black text-white px-4 py-2 rounded text-sm font-medium flex items-center gap-2 hover:bg-gray-800 transition-colors"
                >
                    <ExternalLink size={14} /> Export Conversion Driver
                </button>
            </div>

            {/* Content */}
            <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs font-semibold tracking-wider">
                    <tr>
                        <th className="p-4 w-12 text-center">#</th>
                        <th className="p-4 w-40">
                            <div className="flex items-center gap-1.5"><MessageSquare size={14} /> Relevance</div>
                        </th>
                        <th className="p-4">
                            <div className="flex items-center gap-1.5"><User size={14} /> Conversion Driver</div>
                        </th>
                        <th className="p-4 w-48 text-right">
                            <div className="flex items-center justify-end gap-1.5"><ShoppingBag size={14} /> Customer Journey</div>
                        </th>
                        <th className="p-4 w-32 text-right">
                            <div className="flex items-center justify-end gap-1.5"><Database size={14} /> Data Points</div>
                        </th>
                        <th className="p-4 w-12"></th>
                    </tr>
                </thead>
                {drivers.map((driver, idx) => {
                    const isExpanded = expandedKeys.has(driver.id);
                    return (
                        <tbody key={driver.id} className="print:break-inside-avoid border-b border-gray-100 last:border-0 relative">
                            <tr
                                onClick={() => toggleExpand(driver.id)}
                                className={`cursor-pointer transition-colors hover:bg-gray-50 ${isExpanded ? 'bg-gray-50' : ''}`}
                            >
                                <td className="p-4 text-center text-gray-500 font-mono">{idx + 1}</td>
                                <td className="p-4">
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4, 5].map(score => (
                                            <div
                                                key={score}
                                                className={`w-2.5 h-2.5 rounded-full ${score <= driver.relevance_score ? 'bg-red-400' : 'bg-red-100'}`}
                                            />
                                        ))}
                                    </div>
                                </td>
                                <td className="p-4 font-bold text-gray-900 text-base">
                                    {driver.title}
                                </td>
                                <td className="p-4 text-right">
                                    <span className="inline-block px-3 py-1 bg-white border border-blue-200 text-blue-700 rounded text-xs font-medium uppercase tracking-wide">
                                        {driver.journey_stage}
                                    </span>
                                </td>
                                <td className="p-4 text-right">
                                    <span className="inline-block bg-white border border-gray-200 px-2.5 py-0.5 rounded text-xs font-bold text-gray-600">
                                        {driver.data_points_count}
                                    </span>
                                </td>
                                <td className="p-4 text-gray-400">
                                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </td>
                            </tr>

                            {/* Force Expand for Print */}
                            {(isExpanded || autoExpandAll) && (
                                <tr>
                                    <td colSpan={6} className="p-0">
                                        <div className="bg-gray-50/80 p-8 shadow-inner border-y border-gray-100 grid grid-cols-3 gap-8">
                                            {/* Column 1: Description */}
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-900 mb-3">Description</h4>
                                                <p className="text-gray-600 text-sm leading-relaxed">
                                                    {driver.description}
                                                </p>
                                            </div>

                                            {/* Column 2: Visual Ideas */}
                                            <div>
                                                <div className="flex items-center gap-2 mb-3">
                                                    <h4 className="text-sm font-bold text-gray-900">Visual Implementation Ideas</h4>
                                                    <span className="bg-gray-200 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-600">
                                                        {driver.visual_implementation_ideas.length}
                                                    </span>
                                                </div>
                                                <ul className="space-y-3">
                                                    {driver.visual_implementation_ideas.map((idea, i) => (
                                                        <li key={i} className="flex gap-3 text-sm text-gray-600">
                                                            <Camera size={14} className="mt-1 text-gray-400 shrink-0" />
                                                            <span>{idea}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            {/* Column 3: Data Points */}
                                            <div>
                                                <div className="flex items-center gap-2 mb-3">
                                                    <h4 className="text-sm font-bold text-gray-900">Data Points</h4>
                                                    <span className="bg-gray-200 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-600">
                                                        {driver.data_points_count}
                                                    </span>
                                                </div>
                                                <div className="bg-white p-4 rounded border border-gray-200">
                                                    <span className="text-xs font-bold text-gray-900 block mb-2">Product Information</span>
                                                    <div className="flex flex-wrap gap-2">
                                                        <span className="px-2 py-1 bg-gray-50 text-gray-400 rounded text-[10px] uppercase font-bold tracking-wider">Review Text</span>
                                                        <span className="px-2 py-1 bg-gray-50 text-gray-400 rounded text-[10px] uppercase font-bold tracking-wider">Verified Purchase</span>
                                                    </div>
                                                    <p className="mt-3 text-xs text-gray-400 italic">
                                                        derived from {driver.data_points_count} verified customer reviews
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    );
                })}
            </table>
        </div>
    );
}
