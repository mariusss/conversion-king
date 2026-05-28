import { useState, useRef, useEffect, useCallback } from 'react';
import { Handle, Position, NodeProps, Node as ReactFlowNode, useReactFlow, useUpdateNodeInternals, useStoreApi, NodeResizer } from '@xyflow/react';
import { Sparkles, Loader2, Maximize2, MoreHorizontal, ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';

export type GenerationNodeData = {
    isLoading: boolean;
    resultUrl: string | null;
    generatedImages?: string[];
    generatedImagesBase64?: Record<string, string>;
    imageInputCount?: number;
    imageInputs?: { id: string, label: string }[];
    aiModel?: 'gemini-3-pro-image-preview' | 'gemini-3.1-flash-image-preview' | 'gpt-image-2' | 'fal-flux';
    selectedIndex?: number;
    onChange?: (newData: Partial<GenerationNodeData>) => void;
    onRun?: () => void;
    onEnlarge?: (images: string[], index: number) => void;
    onAddImageInput?: (label?: string) => void;
    onRemoveImageInput?: (index: number) => void;
    onSelect?: () => void;
    onDelete?: (id: string) => void;
    onCancel?: () => void;
    onSetThumbnail?: (url: string) => void;
    progressCount?: number;
    totalCount?: number;
};

export type GenerationNodeType = ReactFlowNode<GenerationNodeData, 'generation'>;

function ThumbnailImage({ url, alt, className, draggable }: { url: string; alt: string; className?: string; draggable?: boolean }) {
    const resolved = useResolvedImageUrl(url);
    return <img src={resolved || undefined} alt={alt} className={className} draggable={draggable} />;
}

export function GenerationNode({ id, data, isConnectable, selected }: NodeProps<GenerationNodeType>) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const selectedIndex = data.selectedIndex ?? 0;
    const menuRef = useRef<HTMLDivElement>(null);
    const updateNodeInternals = useUpdateNodeInternals();
    const { setNodes, setEdges, getNodes, getEdges } = useReactFlow();

    const latestHandlersRef = useRef({ handleUpdateSelectedIndex: (index: number) => {}, onEnlarge: data.onEnlarge, generatedImages: data.generatedImages });
    
    const handleUpdateSelectedIndex = (index: number) => {
        setNodes((nds) => nds.map((n) => {
            if (n.id === id) {
                return {
                    ...n,
                    data: {
                        ...n.data,
                        selectedIndex: index
                    }
                };
            }
            return n;
        }));
        if (data.onChange) {
            data.onChange({ selectedIndex: index });
        }
    };

    useEffect(() => {
        latestHandlersRef.current = {
            handleUpdateSelectedIndex,
            onEnlarge: data.onEnlarge,
            generatedImages: data.generatedImages
        };
    });

    const hasMultiple = data.generatedImages && data.generatedImages.length > 1;
    const displayUrl = (data.generatedImages && data.generatedImages.length > 0)
        ? data.generatedImages[Math.min(selectedIndex, data.generatedImages.length - 1)]
        : data.resultUrl;
    const resolvedDisplayUrl = useResolvedImageUrl(displayUrl);

    const handleDuplicate = () => {
        const nodes = getNodes();
        const original = nodes.find((n: any) => n.id === id);
        if (!original) return;

        const cloneId = `node_${Date.now()}_${Math.random().toString(36).substring(2, 9)} `;
        const clone = {
            ...original,
            id: cloneId,
            selected: false,
            position: { x: original.position.x + 50, y: original.position.y + 50 },
            // Don't duplicate the actual result data to force a fresh run
            data: {
                ...original.data,
                isLoading: false,
                resultUrl: null,
                generatedImages: []
            }
        };

        setNodes((nds) => [...nds, clone]);
        setIsMenuOpen(false);
    };

    const handleDownload = (url: string, filename: string) => {
        fetch(url)
            .then(response => response.blob())
            .then(blob => {
                const blobUrl = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(blobUrl);
            })
            .catch(error => console.error('Download failed:', error));
    };

    const deleteElements = useCallback((elements: { nodes?: any[], edges?: any[] }) => {
        const { nodes = [], edges = [] } = elements;
        setNodes((nds) => nds.filter((n) => !nodes.find(node => node.id === n.id)));
        setEdges((eds) => eds.filter((e) => !edges.find(edge => edge.id === e.id)));
    }, [setNodes, setEdges]);

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // --- Deletion Handlers --- //
    const handleDeleteCurrent = () => {
        if (!data.generatedImages || data.generatedImages.length === 0) return;

        const newImages = [...data.generatedImages];
        const deletedUrl = newImages.splice(Math.min(selectedIndex, newImages.length - 1), 1)[0];

        const newBase64 = { ...(data.generatedImagesBase64 as Record<string, string> || {}) };
        if (deletedUrl) {
            delete newBase64[deletedUrl];
        }

        setNodes((nds) => nds.map((n) => {
            if (n.id === id) {
                return {
                    ...n,
                    data: {
                        ...n.data,
                        generatedImages: newImages,
                        generatedImagesBase64: newBase64,
                        resultUrl: newImages.length > 0 ? newImages[0] : null,
                        selectedIndex: Math.max(0, selectedIndex - 1)
                    }
                };
            }
            return n;
        }));
        if (data.onChange) {
            data.onChange({
                generatedImages: newImages,
                generatedImagesBase64: newBase64,
                resultUrl: newImages.length > 0 ? newImages[0] : null,
                selectedIndex: Math.max(0, selectedIndex - 1)
            });
        }
        setIsMenuOpen(false);
    };

    const handleDeleteAll = () => {
        setNodes((nds) => nds.map((n) => {
            if (n.id === id) {
                return {
                    ...n,
                    data: {
                        ...n.data,
                        generatedImages: [],
                        generatedImagesBase64: {},
                        resultUrl: null,
                        selectedIndex: 0
                    }
                };
            }
            return n;
        }));
        if (data.onChange) {
            data.onChange({
                generatedImages: [],
                generatedImagesBase64: {},
                resultUrl: null,
                selectedIndex: 0
            });
        }
        setIsMenuOpen(false);
    };

    const handleDeleteOthers = () => {
        if (!data.generatedImages || data.generatedImages.length <= 1) return;

        const keptImage = data.generatedImages[Math.min(selectedIndex, data.generatedImages.length - 1)];

        const newBase64: Record<string, string> = {};
        const oldBase64 = (data.generatedImagesBase64 as Record<string, string>) || {};
        if (keptImage && oldBase64[keptImage]) {
            newBase64[keptImage] = oldBase64[keptImage];
        }

        setNodes((nds) => nds.map((n) => {
            if (n.id === id) {
                return {
                    ...n,
                    data: {
                        ...n.data,
                        generatedImages: [keptImage],
                        generatedImagesBase64: newBase64,
                        resultUrl: keptImage,
                        selectedIndex: 0
                    }
                };
            }
            return n;
        }));
        if (data.onChange) {
            data.onChange({
                generatedImages: [keptImage],
                generatedImagesBase64: newBase64,
                resultUrl: keptImage,
                selectedIndex: 0
            });
        }
        setIsMenuOpen(false);
    };

    const handleRemoveOldestImage = () => {
        if (!data.generatedImages || !Array.isArray(data.generatedImages) || data.generatedImages.length === 0) return;

        const newImages = data.generatedImages.slice(1);
        const removedUrl = data.generatedImages[0];

        const newBase64 = { ...(data.generatedImagesBase64 as Record<string, string> || {}) };
        if (removedUrl) {
            delete newBase64[removedUrl];
        }

        setNodes((nds) => nds.map((n) => {
            if (n.id === id) {
                return {
                    ...n,
                    data: {
                        ...n.data,
                        generatedImages: newImages,
                        generatedImagesBase64: newBase64,
                        selectedIndex: 0
                    }
                };
            }
            return n;
        }));
        if (data.onChange && data.generatedImages && Array.isArray(data.generatedImages)) {
            data.onChange({
                generatedImages: newImages,
                generatedImagesBase64: newBase64,
                selectedIndex: 0
            });
        }
        setIsMenuOpen(false);
    };

    // Force React Flow to recalculate handle bounds when dynamic inputs change
    useEffect(() => {
        updateNodeInternals(id);
    }, [data.imageInputCount, data.imageInputs, id, updateNodeInternals]);

    // Derived active inputs for backward compatibility
    const activeInputs = data.imageInputs || Array.from({ length: Math.max(1, data.imageInputCount || 1) }).map((_, i) => {
        const labels = ["Main Subject", "Style Ref", "Detail/Macro", "Texture"];
        return {
            id: `image-${i}`,
            label: i < labels.length ? labels[i] : `Image ${i + 1}`
        };
    });

    const addMenuOptions = [
        "Image to be modified",
        "Product Reference",
        "Lighting Reference",
        "Brand Style",
        "Color Reference",
        "Layout Reference",
        "Style Reference",
        "Typography Reference",
        "Sketch to edit",
        "Character Reference"
    ];

    return (
        <div className={`bg-transparent w-full h-full flex flex-col relative`}>
            {selected && (
                <NodeResizer
                    minWidth={280}
                    minHeight={300}
                    lineClassName="border-cyan-500/50"
                    handleClassName="bg-[#1C1C1E] border border-[#2C2C2E] rounded-sm w-2.5 h-2.5"
                />
            )}
            {/* Inner Container to clip content without clipping external handles/menus */}
            <div className={`flex-1 min-h-0 flex flex-col bg-[#1a1a1c] shadow-[0_0_25px_rgba(8,145,178,0.15)] rounded-xl border ${selected ? 'border-cyan-400' : 'border-[#0891b2]/40'}`}>

                {/* Header */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-[#2C2C2E] bg-[#1a1a1c] relative z-20 rounded-t-xl overflow-visible flex-shrink-0">
                    <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-cyan-400" />
                        <div className="text-xs font-semibold text-gray-200">
                            {data.aiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : data.aiModel === 'gpt-image-2' ? 'GPT-2' : data.aiModel === 'fal-flux' ? 'Fal.ai' : 'Nano Banana 2'}
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
                            className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-red-400 group/btn"
                            title="Delete Node"
                        >
                            <X className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                        </button>
                        <div className="relative" ref={menuRef}>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsMenuOpen(!isMenuOpen); }}
                                className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-gray-300"
                            >
                                <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {/* Context Menu Dropdown */}
                            {isMenuOpen && (
                                <div className="absolute right-0 top-full mt-1 w-56 bg-[#1a1a1c] border border-[#2C2C2E] rounded-md shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                                    <div className="py-1 border-b border-[#2C2C2E]">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDuplicate(); }}
                                            className="w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-[#2C2C2E] hover:text-white transition-colors flex justify-between items-center"
                                        >
                                            Duplicate <span className="text-[10px] text-gray-500 italic">cmd+d</span>
                                        </button>
                                    </div>

                                    <div className="py-1 border-b border-[#2C2C2E]">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); data.onDelete?.(id); setIsMenuOpen(false); }}
                                            className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-[#2C2C2E] transition-colors flex justify-between items-center"
                                        >
                                            Delete Node <span className="text-[10px] text-gray-500 italic">delete</span>
                                        </button>

                                        <div className="border-t border-[#2C2C2E] my-1"></div>

                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteCurrent(); }}
                                            disabled={!displayUrl}
                                            className="w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-[#2C2C2E] disabled:opacity-30 transition-colors"
                                        >
                                            Delete current image
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteAll(); }}
                                            disabled={!displayUrl}
                                            className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-[#2C2C2E] disabled:opacity-30 transition-colors"
                                        >
                                            Delete all images
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteOthers(); }}
                                            disabled={!hasMultiple}
                                            className="w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-[#2C2C2E] disabled:opacity-30 transition-colors"
                                        >
                                            Delete others (Keep current)
                                        </button>
                                    </div>

                                    <div className="py-1 border-b border-[#2C2C2E]">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (displayUrl) handleDownload(resolvedDisplayUrl || displayUrl, `generated-${id}-${selectedIndex}`);
                                                setIsMenuOpen(false);
                                            }}
                                            className="w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-[#2C2C2E] hover:text-white transition-colors"
                                        >
                                            Download current
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (data.generatedImages) {
                                                    data.generatedImages.forEach((url: string, i: number) => {
                                                        // Resolve URL if possible or use the original
                                                        handleDownload(url, `generated-${id}-all-${i}`);
                                                    });
                                                }
                                                setIsMenuOpen(false);
                                            }}
                                            className="w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-[#2C2C2E] hover:text-white transition-colors cursor-pointer"
                                        >
                                            Download all [{data.generatedImages?.length || 0}]
                                        </button>
                                    </div>

                                    {data.onSetThumbnail && displayUrl && (
                                        <div className="py-1 border-b border-[#2C2C2E]">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    data.onSetThumbnail?.(displayUrl);
                                                    setIsMenuOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-1.5 text-xs text-amber-400 hover:bg-[#2C2C2E] hover:text-amber-300 transition-colors flex justify-between items-center"
                                            >
                                                Set as Project Thumbnail
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Body - Overflow Hidden Applied Here */}
                <div className="p-3 bg-[#1C1C1E] flex-1 min-h-0 overflow-hidden flex flex-col relative">
                    {((data.generatedImages && data.generatedImages.length > 1) ? (
                        <div className="grid grid-cols-3 gap-2 flex-1 overflow-y-auto custom-scrollbar pr-1 nodrag nowheel p-0.5">
                            {data.generatedImages.map((url: string, index: number) => {
                                const isSelected = index === selectedIndex;
                                return (
                                    <div
                                        key={index}
                                        ref={(el) => {
                                            if (el && !(el as any).__hasSelectionBlockers) {
                                                (el as any).__hasSelectionBlockers = true;
                                                const stopNative = (e: Event) => e.stopPropagation();
                                                el.addEventListener('pointerdown', stopNative);
                                                el.addEventListener('mousedown', stopNative);
                                                el.addEventListener('touchstart', stopNative);
                                                el.addEventListener('click', (e) => {
                                                    e.stopPropagation();
                                                    latestHandlersRef.current.handleUpdateSelectedIndex(index);
                                                });
                                                el.addEventListener('dblclick', (e) => {
                                                    e.stopPropagation();
                                                    const currentImages = latestHandlersRef.current.generatedImages || [];
                                                    latestHandlersRef.current.onEnlarge?.(currentImages, index);
                                                });
                                            }
                                        }}
                                        className={`relative aspect-video rounded-lg overflow-hidden bg-black/50 border-2 cursor-pointer transition-all duration-200 group/thumb
                                            ${isSelected 
                                                ? 'border-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)] scale-[0.98]' 
                                                : 'border-transparent hover:border-[#4C4C50]'}`}
                                    >
                                        <ThumbnailImage url={url} alt={`Thumbnail ${index}`} className="w-full h-full object-cover" draggable={false} />
                                        
                                        {/* Hover Zoom Overlay */}
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center">
                                            <span className="text-[9px] font-semibold text-gray-200 uppercase tracking-wider">Zoom</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : displayUrl ? (
                        <div className="relative flex-1 w-full rounded-lg overflow-hidden bg-black/50 group/result min-h-0">
                            <img src={resolvedDisplayUrl || displayUrl || undefined} alt="Generated result" className="w-full h-full object-cover" draggable={false} />

                            {/* Top Left Paginator */}
                            {hasMultiple && (
                                <div 
                                    ref={(el) => {
                                        if (el && !(el as any).__hasSelectionBlockers) {
                                            (el as any).__hasSelectionBlockers = true;
                                            const stopNative = (e: Event) => e.stopPropagation();
                                            el.addEventListener('pointerdown', stopNative);
                                            el.addEventListener('mousedown', stopNative);
                                            el.addEventListener('touchstart', stopNative);
                                        }
                                    }}
                                    className="absolute top-2 left-2 flex items-center gap-2 bg-black/60 backdrop-blur-md rounded-md px-2 py-1 opacity-0 group-hover/result:opacity-100 transition-opacity z-10"
                                >
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleUpdateSelectedIndex(Math.max(0, selectedIndex - 1)); }}
                                        className="p-1 hover:bg-gray-700 text-gray-300 rounded transition-colors disabled:opacity-30"
                                        disabled={selectedIndex === 0}
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="text-[10px] font-medium text-gray-300 min-w-[30px] text-center">
                                        {selectedIndex + 1} / {data.generatedImages!.length}
                                    </span>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleUpdateSelectedIndex(Math.min(data.generatedImages!.length - 1, selectedIndex + 1)); }}
                                        className="p-1 hover:bg-gray-700 text-gray-300 rounded transition-colors disabled:opacity-30"
                                        disabled={selectedIndex === data.generatedImages!.length - 1}
                                    >
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}

                            {/* Top Right Gallery specific tools */}
                            <div 
                                ref={(el) => {
                                    if (el && !(el as any).__hasSelectionBlockers) {
                                        (el as any).__hasSelectionBlockers = true;
                                        const stopNative = (e: Event) => e.stopPropagation();
                                        el.addEventListener('pointerdown', stopNative);
                                        el.addEventListener('mousedown', stopNative);
                                        el.addEventListener('touchstart', stopNative);
                                    }
                                }}
                                className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover/result:opacity-100 transition-opacity z-10"
                            >
                                {data.onEnlarge && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); data.onEnlarge?.(data.generatedImages || [displayUrl], selectedIndex); }}
                                        className="group relative p-2 bg-black/60 hover:bg-black/80 text-white rounded-md backdrop-blur-md flex items-center shadow-lg"
                                    >
                                        <Maximize2 className="w-4 h-4" />
                                        <span className="absolute right-full mr-2 px-2 py-1 bg-[#2C2C2E] text-gray-200 text-[10px] rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                            Open in gallery
                                        </span>
                                    </button>
                                )}
                                <a
                                    href={resolvedDisplayUrl || displayUrl || undefined}
                                    download={`generated-${id}-${selectedIndex}.png`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-2 bg-black/60 hover:bg-black/80 text-white rounded-md backdrop-blur-md flex items-center shadow-lg"
                                >
                                    <Download className="w-4 h-4" />
                                </a>
                            </div>
                        </div>
                    ) : data.isLoading ? (
                        <div className="flex-1 w-full rounded-lg bg-[#0f0f10] border border-[#2C2C2E] flex flex-col items-center justify-center text-cyan-500 p-4">
                            <Loader2 className="w-8 h-8 animate-spin mb-3" />
                            <span className="text-xs font-medium tracking-wide mb-2">Synthesizing Image...</span>
                            {data.totalCount !== undefined && data.progressCount !== undefined && (
                                <span className="text-[11px] text-gray-400 font-mono mb-4">
                                    {data.progressCount} of {data.totalCount} generated
                                </span>
                            )}
                            {data.onCancel && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        data.onCancel?.();
                                    }}
                                    className="px-3.5 py-1.5 bg-red-950/45 hover:bg-red-900/40 text-red-400 hover:text-red-300 border border-red-900/50 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                                >
                                    Cancel Request
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="flex-1 w-full rounded-lg border-2 border-dashed border-[#2C2C2E] flex flex-col items-center justify-center text-gray-500 p-4">
                            <span className="text-xs font-medium px-4 text-center leading-relaxed">Connect reference images and prompt instructions to generate a new variation.</span>
                        </div>
                    ))}

                    {/* Progress HUD overlay when loading but some images are already generated */}
                    {data.isLoading && data.generatedImages && data.generatedImages.length > 0 && (
                        <div className="absolute inset-x-3 bottom-3 bg-[#1A1A1C]/95 border border-[#2C2C2E] rounded-lg p-2.5 flex items-center justify-between backdrop-blur-sm shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-2 duration-200">
                            <div className="flex items-center gap-2 text-cyan-400 text-xs">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span className="font-semibold">
                                    Generating images...
                                </span>
                            </div>
                            <div className="flex items-center gap-3">
                                {data.totalCount !== undefined && data.progressCount !== undefined && (
                                    <span className="text-[10px] text-gray-300 font-mono font-bold bg-black/40 px-2 py-0.5 rounded border border-[#2C2C2E]">
                                        {data.progressCount} of {data.totalCount} generated
                                    </span>
                                )}
                                {data.onCancel && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            data.onCancel?.();
                                        }}
                                        className="px-2 py-1 bg-red-950/40 border border-red-900/40 text-red-400 hover:text-red-300 text-[10px] font-semibold rounded transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer / Controls */}
                <div className="px-4 py-3 bg-[#1a1a1c] border-t border-[#2C2C2E] flex justify-between items-center rounded-b-xl relative flex-shrink-0">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            data.onAddImageInput?.();
                        }}
                        className="text-[10px] text-gray-400 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                    >
                        + Add another image input
                    </button>
                    <button
                        onClick={data.onRun}
                        disabled={data.isLoading}
                        className="flex items-center gap-1.5 px-4 py-1.5 border border-gray-600 bg-transparent text-gray-300 hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed text-xs rounded-md transition-colors cursor-pointer"
                    >
                        Run Model →
                    </button>
                </div>
            </div>

            {/* Input Handles: Multiple targets */}
            {/* Prompt Handle (Purple) */}
            <Handle
                type="target"
                id="prompt"
                position={Position.Left}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#c084fc] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(192,132,252,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '12%', left: '-80px', transform: 'translate(0, -50%)' }}
            />
            <span className="absolute left-[-52px] top-[12%] -translate-y-1/2 text-xs font-medium text-[#c084fc] whitespace-nowrap tracking-wide">Prompt</span>

            {/* Dynamic Image Handles Container */}
            <div className="absolute left-[-80px] top-[24%] bottom-[10%] w-[80px] flex flex-col justify-start gap-6 pointer-events-none z-50">
                {activeInputs.map((input, i) => {
                    const isConnected = getEdges().some(e => e.target === id && e.targetHandle === input.id);
                    return (
                        <div key={input.id} className="relative w-full flex items-center justify-end group/handle pointer-events-auto">
                            {/* Handle Label Container */}
                            <div className="flex items-center gap-2 mr-3">
                                {(data.imageInputCount || 1) > 1 && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            data.onRemoveImageInput?.(i);
                                        }}
                                        className="p-0.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 rounded opacity-0 group-hover/handle:opacity-100 transition-opacity"
                                        title="Remove Image Input"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>

                            {/* The Actual Handle - Positioned relative to this flex row, not absolute to the node */}
                            <Handle
                                type="target"
                                id={input.id}
                                position={Position.Left}
                                isConnectable={true}
                                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#4ade80] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(74,222,128,0.3)] !relative !transform-none !left-0 !top-0 !right-0 !bottom-0 pointer-events-auto flex-shrink-0"
                            />
                        </div>
                    );
                })}
            </div>

            {/* Output Handle: Result (Cyan) */}
            <Handle
                type="source"
                id="result"
                position={Position.Right}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#06b6d4] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(6,182,212,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', right: '-80px', transform: 'translate(0, -50%)' }}
            />
            <span className="absolute right-[-55px] top-1/2 -translate-y-1/2 text-xs font-medium text-[#06b6d4] whitespace-nowrap tracking-wide">Result</span>
        </div>
    );
}
