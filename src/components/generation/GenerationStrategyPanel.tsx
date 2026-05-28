import React from 'react';
import { GenerationStrategy } from '@/lib/types';
import { StrategyValidator } from '@/lib/StrategyValidator';
import { Sparkles, AlertTriangle, Info } from 'lucide-react';

interface GenerationStrategyPanelProps {
    strategy: GenerationStrategy;
}

// Simple Tooltip Component
function Tooltip({ children, content }: { children: React.ReactNode; content: string | React.ReactNode }) {
    return (
        <div className="group relative inline-block cursor-help">
            {children}
            <div className="invisible group-hover:visible absolute z-50 top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-2.5 bg-gray-900 text-white text-xs rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none min-w-[240px] max-w-[280px]">
                <div className="whitespace-normal">{content}</div>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 -mb-1 border-4 border-transparent border-b-gray-900"></div>
            </div>
        </div>
    );
}

export function GenerationStrategyPanel({ strategy }: GenerationStrategyPanelProps) {

    // Run Validation
    const alerts = StrategyValidator.validate(strategy);

    // Map Role to Label and Description
    const getRoleInfo = (role: string) => {
        switch (role) {
            case 'CLICK_DRIVER':
                return {
                    label: 'Click Driver',
                    description: 'Optimized for maximum click-through rate on catalog pages'
                };
            case 'JUSTIFICATION':
                return {
                    label: 'Justification',
                    description: 'Shows value proposition and quality to justify the price'
                };
            case 'OBJECTION_KILLER':
                return {
                    label: 'Objection Killer',
                    description: 'Addresses customer concerns and builds trust with proof'
                };
            case 'REASSURANCE':
                return {
                    label: 'Reassurance',
                    description: 'Reinforces brand quality and customer satisfaction'
                };
            default:
                return {
                    label: 'Standard',
                    description: 'Standard product photography'
                };
        }
    };

    // Map Mode to Description
    const getModeInfo = (mode: string) => {
        if (mode === 'CATALOG') {
            return {
                label: 'Catalog',
                description: 'Clean product-only shot for catalog/listing pages'
            };
        } else {
            return {
                label: 'Lifestyle',
                description: 'Product in real-world context with environment and props'
            };
        }
    };

    // Format Constraint Type
    const formatConstraintType = (type: string) => {
        switch (type) {
            case 'SCALE_REFERENCE':
                return 'Scale Reference';
            case 'CAMERA_ANGLE':
                return 'Camera Angle';
            case 'BRAND_STYLE':
                return 'Brand Style';
            case 'DETAIL_MACRO':
                return 'Detail Macro';
            default:
                return type.replace(/_/g, ' ');
        }
    };

    // Get Constraint Description
    const getConstraintDescription = (type: string) => {
        switch (type) {
            case 'SCALE_REFERENCE':
                return 'Shows product size relative to common object';
            case 'CAMERA_ANGLE':
                return 'Specific camera perspective/angle locked';
            case 'BRAND_STYLE':
                return 'Matches your brand aesthetic and lighting';
            case 'DETAIL_MACRO':
                return 'Highlights texture and material details';
            default:
                return 'Active constraint';
        }
    };

    const constraintCount = strategy.activeReferences.length;
    const roleInfo = getRoleInfo(strategy.role);
    const modeInfo = getModeInfo(strategy.mode);

    // Build constraint tooltip content
    const constraintTooltip = constraintCount > 0 ? (
        <div className="flex flex-col gap-1 whitespace-normal max-w-xs">
            <div className="font-semibold mb-1">Active Constraints:</div>
            {strategy.activeReferences.map((ref, i) => (
                <div key={i} className="text-left">
                    <div className="font-medium">{formatConstraintType(ref.type)}</div>
                    <div className="text-gray-300 text-[10px]">{getConstraintDescription(ref.type)}</div>
                </div>
            ))}
        </div>
    ) : null;

    return (
        <div className="bg-white border-b border-gray-200 px-6 py-3">
            <div className="flex items-center justify-between gap-4">
                {/* Left: Branding + Context */}
                <div className="flex items-center gap-4">
                    {/* Brand */}
                    <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-purple-600" />
                        <span className="text-sm font-semibold text-gray-900">AI Creative Director</span>
                    </div>

                    <div className="h-4 w-px bg-gray-300" />

                    {/* Mode + Role + Constraints */}
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                        {/* Mode with Tooltip */}
                        <Tooltip content={modeInfo.description}>
                            <span className="font-medium hover:text-purple-600 transition-colors">
                                {modeInfo.label}
                            </span>
                        </Tooltip>

                        <span className="text-gray-400">·</span>

                        {/* Role with Tooltip */}
                        <Tooltip content={roleInfo.description}>
                            <span className="font-medium hover:text-purple-600 transition-colors">
                                {roleInfo.label}
                            </span>
                        </Tooltip>

                        {/* Constraints with Tooltip */}
                        {constraintCount > 0 && (
                            <>
                                <span className="text-gray-400">·</span>
                                <Tooltip content={constraintTooltip}>
                                    <span className="font-medium hover:text-purple-600 transition-colors">
                                        {constraintCount} {constraintCount === 1 ? 'Constraint' : 'Constraints'}
                                    </span>
                                </Tooltip>
                            </>
                        )}
                    </div>
                </div>

                {/* Right: Validation Status */}
                {alerts.length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs">
                        {alerts.some(a => a.severity === 'warning') ? (
                            <>
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                                <span className="text-amber-700 font-medium">{alerts.length} {alerts.length === 1 ? 'Alert' : 'Alerts'}</span>
                            </>
                        ) : (
                            <>
                                <Info className="w-3.5 h-3.5 text-blue-500" />
                                <span className="text-blue-700 font-medium">{alerts.length} {alerts.length === 1 ? 'Suggestion' : 'Suggestions'}</span>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Alerts Expanded (if any) */}
            {alerts.length > 0 && (
                <div className="mt-2 flex flex-col gap-1.5">
                    {alerts.map(alert => (
                        <div
                            key={alert.id}
                            className={`flex items-start gap-2 px-3 py-2 rounded-md text-xs ${alert.severity === 'warning'
                                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                : 'bg-blue-50 text-blue-900 border border-blue-200'
                                }`}
                        >
                            {alert.severity === 'warning' ? (
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : (
                                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                            )}
                            <div>
                                <span className="font-semibold">{alert.title}:</span>
                                {' '}
                                <span className="opacity-90">{alert.message}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
