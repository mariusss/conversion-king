"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    ReactFlow,
    Background,
    Controls,
    useNodesState,
    useEdgesState,
    addEdge,
    Connection,
    Edge,
    Node,
    ReactFlowProvider,
    useReactFlow,
    Panel,
    SelectionMode,
    NodePositionChange,
    NodeChange,
    EdgeChange,
    useViewport
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowLeft, ImagePlus, Type, Sparkles, Settings2, Info, ChevronDown, CheckSquare, Square, Minus, Plus, X, ChevronLeft, ChevronRight, Download, Check, Link, Copy, Trash2, BoxSelect, Brain, Save, Loader2, Undo2, Redo2, AlignHorizontalSpaceAround, AlignVerticalSpaceAround, Play } from "lucide-react";
import { ImageNode } from "@/components/nodes/ImageNode";
import { PromptNode } from "@/components/nodes/PromptNode";
import { GenerationNode } from "@/components/nodes/GenerationNode";
import { GroupNode } from "@/components/nodes/GroupNode";
import { TextIteratorNode } from "@/components/nodes/TextIteratorNode";
import { StoryFlowAnalyzerNode } from "@/components/nodes/StoryFlowAnalyzerNode";
import { CreativeDirectorSidebar } from "@/components/nodes/CreativeDirectorSidebar";
import { AnimationPromptGeneratorNode } from "@/components/nodes/AnimationPromptGeneratorNode";
import { useResolvedImageUrl } from "@/hooks/useResolvedImageUrl";


function GalleryThumbnail({ url, alt, className }: { url: string; alt: string; className?: string }) {
    const resolved = useResolvedImageUrl(url);
    return <img src={resolved || url} alt={alt} className={className} />;
}

const pruneNodesBase64 = (nodesList: any[]) => {
    const activeUrls = new Set<string>();
    for (const n of nodesList) {
        if (!n) continue;
        if (n.type === 'imageNode' && n.data?.imageUrl) {
            activeUrls.add(n.data.imageUrl);
        }
        if (n.type === 'generationNode') {
            if (n.data?.resultUrl) {
                activeUrls.add(n.data.resultUrl);
            }
            if (Array.isArray(n.data?.generatedImages)) {
                for (const url of n.data.generatedImages) {
                    if (url) {
                        activeUrls.add(url);
                    }
                }
            }
        }
        if (n.type === 'textIteratorNode' && Array.isArray(n.data?.items)) {
            for (const item of n.data.items) {
                if (item && item.resultUrl) {
                    activeUrls.add(item.resultUrl);
                }
            }
        }
    }

    return nodesList.map(n => {
        if (!n) return n;
        if (n.type === 'generationNode' && n.data?.generatedImagesBase64) {
            const base64Map = n.data.generatedImagesBase64 as Record<string, string>;
            const prunedMap: Record<string, string> = {};
            for (const [url, b64] of Object.entries(base64Map)) {
                if (activeUrls.has(url)) {
                    prunedMap[url] = b64;
                }
            }
            return {
                ...n,
                data: {
                    ...n.data,
                    generatedImagesBase64: prunedMap
                }
            };
        }
        return n;
    });
};

const SNAP_THRESHOLD = 8;

const getSavableData = (nodes: any[], edges: any[], title: string, thumbnailUrl?: string | null) => {
    const prunedNodes = pruneNodesBase64(nodes || []);
    const cleanNodes = prunedNodes.filter(Boolean).map(n => ({
        id: n.id,
        type: n.type,
        position: { x: Math.round(n.position?.x || 0), y: Math.round(n.position?.y || 0) },
        style: n.style ? { width: n.style.width, height: n.style.height } : undefined,
        data: n.data,
        parentId: n.parentId
    }));
    const cleanEdges = (edges || []).filter(Boolean).map(e => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle
    }));
    return JSON.stringify({ nodes: cleanNodes, edges: cleanEdges, title, thumbnailUrl });
};

const getNodeDimensions = (n: Node) => {
    let width = n.measured?.width ?? (typeof n.style?.width === 'number' ? n.style.width : (typeof n.style?.width === 'string' ? parseInt(n.style.width) : null));
    let height = n.measured?.height ?? (typeof n.style?.height === 'number' ? n.style.height : (typeof n.style?.height === 'string' ? parseInt(n.style.height) : null));

    if (width === null || height === null) {
        // Fallback defaults
        if (n.type === 'textIteratorNode') { width = width ?? 380; height = height ?? 450; }
        else if (n.type === 'imageNode') { width = width ?? 280; height = height ?? 380; }
        else if (n.type === 'generationNode') { width = width ?? 350; height = height ?? 520; }
        else if (n.type === 'storyFlowAnalyzerNode') { width = width ?? 380; height = height ?? 530; }
        else if (n.type === 'animationPromptGeneratorNode') { width = width ?? 350; height = height ?? 480; }
        else if (n.type === 'promptNode') { width = width ?? 320; height = height ?? 300; }
        else { width = width ?? 300; height = height ?? 300; }
    }
    return { width, height };
};

interface HelperLine {
    id: string;
    type: 'horizontal' | 'vertical';
    position: number;
}

function getHelperLinesAndSnap(
    draggedNode: Node,
    draggedPosition: { x: number; y: number },
    allNodes: Node[],
    getDimensions: (n: Node) => { width: number; height: number }
) {
    const { width: dWidth, height: dHeight } = getDimensions(draggedNode);
    
    const dragLeft = draggedPosition.x;
    const dragRight = draggedPosition.x + dWidth;
    const dragTop = draggedPosition.y;
    const dragBottom = draggedPosition.y + dHeight;
    const dragHCenter = draggedPosition.x + dWidth / 2;
    const dragVCenter = draggedPosition.y + dHeight / 2;

    let snapX: number | null = null;
    let snapY: number | null = null;
    const lines: HelperLine[] = [];

    // Check all other nodes
    for (const other of allNodes) {
        if (other.id === draggedNode.id) continue;

        const { width: oWidth, height: oHeight } = getDimensions(other);
        const otherLeft = other.position.x;
        const otherRight = other.position.x + oWidth;
        const otherTop = other.position.y;
        const otherBottom = other.position.y + oHeight;
        const otherHCenter = other.position.x + oWidth / 2;
        const otherVCenter = other.position.y + oHeight / 2;

        // --- X Axis / Vertical lines ---
        // 1. Left to Left
        if (Math.abs(dragLeft - otherLeft) < SNAP_THRESHOLD) {
            snapX = otherLeft;
            lines.push({ id: `v-ll-${other.id}`, type: 'vertical', position: otherLeft });
        }
        // 2. Left to Right
        else if (Math.abs(dragLeft - otherRight) < SNAP_THRESHOLD) {
            snapX = otherRight;
            lines.push({ id: `v-lr-${other.id}`, type: 'vertical', position: otherRight });
        }
        // 3. Right to Left
        else if (Math.abs(dragRight - otherLeft) < SNAP_THRESHOLD) {
            snapX = otherLeft - dWidth;
            lines.push({ id: `v-rl-${other.id}`, type: 'vertical', position: otherLeft });
        }
        // 4. Right to Right
        else if (Math.abs(dragRight - otherRight) < SNAP_THRESHOLD) {
            snapX = otherRight - dWidth;
            lines.push({ id: `v-rr-${other.id}`, type: 'vertical', position: otherRight });
        }
        // 5. HCenter to HCenter
        else if (Math.abs(dragHCenter - otherHCenter) < SNAP_THRESHOLD) {
            snapX = otherHCenter - dWidth / 2;
            lines.push({ id: `v-cc-${other.id}`, type: 'vertical', position: otherHCenter });
        }

        // --- Y Axis / Horizontal lines ---
        // 1. Top to Top
        if (Math.abs(dragTop - otherTop) < SNAP_THRESHOLD) {
            snapY = otherTop;
            lines.push({ id: `h-tt-${other.id}`, type: 'horizontal', position: otherTop });
        }
        // 2. Top to Bottom
        else if (Math.abs(dragTop - otherBottom) < SNAP_THRESHOLD) {
            snapY = otherBottom;
            lines.push({ id: `h-tb-${other.id}`, type: 'horizontal', position: otherBottom });
        }
        // 3. Bottom to Top
        else if (Math.abs(dragBottom - otherTop) < SNAP_THRESHOLD) {
            snapY = otherTop - dHeight;
            lines.push({ id: `h-bt-${other.id}`, type: 'horizontal', position: otherTop });
        }
        // 4. Bottom to Bottom
        else if (Math.abs(dragBottom - otherBottom) < SNAP_THRESHOLD) {
            snapY = otherBottom - dHeight;
            lines.push({ id: `h-bb-${other.id}`, type: 'horizontal', position: otherBottom });
        }
        // 5. VCenter to VCenter
        else if (Math.abs(dragVCenter - otherVCenter) < SNAP_THRESHOLD) {
            snapY = otherVCenter - dHeight / 2;
            lines.push({ id: `h-cc-${other.id}`, type: 'horizontal', position: otherVCenter });
        }
    }

    return { snapX, snapY, lines };
}

const processFile = async (file: File): Promise<string | null> => {
    if (file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif')) {
        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch('/api/convert-heic', {
                method: 'POST',
                body: formData
            });

            if (!res.ok) {
                const errObj = await res.json();
                throw new Error(errObj.error || "Server failed to convert HEIC");
            }

            const data = await res.json();
            return data.url;
        } catch (err: any) {
            console.error("HEIC backend conversion failed:", err);
            return null;
        }
    }

    return new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new window.Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_DIMENSION = 1024;

                if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                    if (width > height) {
                        height *= MAX_DIMENSION / width;
                        width = MAX_DIMENSION;
                    } else {
                        width *= MAX_DIMENSION / height;
                        height = MAX_DIMENSION;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(img, 0, 0, width, height);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                    resolve(dataUrl);
                } else {
                    resolve(null);
                }
            };
            img.src = event.target?.result as string;
        };
        reader.readAsDataURL(file);
    });
};

function CustomSelect({ 
    options, 
    value, 
    onChange,
    statuses
}: { 
    options: string[], 
    value: string, 
    onChange: (val: string) => void,
    statuses?: Record<string, { status: string; label: string }>
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative w-full">
            <button
                onClick={() => setIsOpen(!isOpen)}
                onBlur={() => setTimeout(() => setIsOpen(false), 150)}
                className={`w-full flex items-center justify-between bg-transparent border rounded-md px-3 py-2 text-sm transition-colors focus:outline-none ${isOpen ? 'border-blue-500 ring-1 ring-blue-500 text-gray-200' : 'border-[#2C2C2E] text-gray-300 hover:border-gray-500'}`}
            >
                <span className="flex items-center gap-2">
                    {statuses?.[value] && (
                        <span 
                            className={`w-2 h-2 rounded-full shrink-0 ${
                                statuses[value].status === 'ready' 
                                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                                    : statuses[value].status === 'loading'
                                    ? 'bg-amber-400 animate-pulse'
                                    : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                            }`}
                            title={statuses[value].label}
                        />
                    )}
                    {value}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#1C1C1E] border border-[#2C2C2E] rounded-md shadow-2xl py-1 z-50 max-h-[250px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-800">
                    {options.map(opt => (
                        <button
                            key={opt}
                            onClick={() => { onChange(opt); setIsOpen(false); }}
                            className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:bg-[#2C2C2E] hover:text-white transition-colors flex items-center justify-between"
                        >
                            <span className="flex items-center gap-2">
                                {statuses?.[opt] && (
                                    <span 
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                            statuses[opt].status === 'ready' 
                                                ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                                                : statuses[opt].status === 'loading'
                                                ? 'bg-amber-400 animate-pulse'
                                                : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                        }`}
                                        title={statuses[opt].label}
                                    />
                                )}
                                {opt}
                            </span>
                            {value === opt && <Check className="w-4 h-4 text-white" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

const nodeTypes = {
    imageNode: ImageNode as any,
    promptNode: PromptNode as any,
    generationNode: GenerationNode as any,
    groupNode: GroupNode as any,
    textIteratorNode: TextIteratorNode as any,
    storyFlowAnalyzerNode: StoryFlowAnalyzerNode as any,
    animationPromptGeneratorNode: AnimationPromptGeneratorNode as any,
};


const getId = () => `node_vibe_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

function ModelSelectorButton({ 
    onSelect,
    statuses
}: { 
    onSelect: (model: 'gemini-3-pro-image-preview' | 'gemini-3.1-flash-image-preview' | 'gpt-image-2' | 'fal-flux') => void;
    statuses?: Record<string, { status: string; label: string }>;
}) {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                onBlur={() => setTimeout(() => setIsOpen(false), 200)}
                className="flex items-center gap-2 px-4 py-2 hover:bg-[#2C2C2E] text-gray-300 rounded-xl text-sm font-medium transition-colors bg-cyan-950/20 border border-cyan-900/40 hover:border-cyan-700/50"
            >
                <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="whitespace-nowrap">Add Model</span>
            </button>
            {isOpen && (
                <div className="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 w-52 bg-[#1C1C1E] border border-[#2C2C2E] rounded-xl shadow-[0_0_40px_rgba(0,0,0,0.5)] py-1.5 z-[100] animate-in fade-in slide-in-from-bottom-2 duration-200">
                    <button
                        onClick={() => { onSelect('gemini-3-pro-image-preview'); setIsOpen(false); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#2C2C2E] transition-colors flex flex-col group"
                    >
                        <div className="flex items-center justify-between w-full mb-0.5">
                            <div className="flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-purple-400 opacity-70 group-hover:opacity-100 transition-opacity" />
                                <span className="text-sm font-semibold text-gray-200 group-hover:text-white transition-colors">Nano Banana Pro</span>
                            </div>
                            {statuses?.['Nano Banana Pro'] && (
                                <span 
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                        statuses['Nano Banana Pro'].status === 'ready' 
                                            ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                                            : statuses['Nano Banana Pro'].status === 'loading'
                                            ? 'bg-amber-400 animate-pulse'
                                            : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                    }`}
                                    title={statuses['Nano Banana Pro'].label}
                                />
                            )}
                        </div>
                        <span className="text-[10px] text-gray-500 leading-tight">Premium quality, highly detailed textures</span>
                    </button>
                    <div className="h-px bg-[#2C2C2E] mx-3 my-1"></div>
                    <button
                        onClick={() => { onSelect('gemini-3.1-flash-image-preview'); setIsOpen(false); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#2C2C2E] transition-colors flex flex-col group"
                    >
                        <div className="flex items-center justify-between w-full mb-0.5">
                            <div className="flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-cyan-400 opacity-70 group-hover:opacity-100 transition-opacity" />
                                <span className="text-sm font-semibold text-gray-200 group-hover:text-white transition-colors">Nano Banana 2</span>
                            </div>
                            {statuses?.['Nano Banana 2'] && (
                                <span 
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                        statuses['Nano Banana 2'].status === 'ready' 
                                            ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                                            : statuses['Nano Banana 2'].status === 'loading'
                                            ? 'bg-amber-400 animate-pulse'
                                            : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                    }`}
                                    title={statuses['Nano Banana 2'].label}
                                />
                            )}
                        </div>
                        <span className="text-[10px] text-gray-500 leading-tight">Ultra-fast generation, vibrant vibe style</span>
                    </button>
                    <div className="h-px bg-[#2C2C2E] mx-3 my-1"></div>
                    <button
                        onClick={() => { onSelect('gpt-image-2'); setIsOpen(false); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#2C2C2E] transition-colors flex flex-col group"
                    >
                        <div className="flex items-center justify-between w-full mb-0.5">
                            <div className="flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-emerald-400 opacity-70 group-hover:opacity-100 transition-opacity" />
                                <span className="text-sm font-semibold text-gray-200 group-hover:text-white transition-colors">GPT-2</span>
                            </div>
                            {statuses?.['GPT-2'] && (
                                <span 
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                        statuses['GPT-2'].status === 'ready' 
                                            ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                                            : statuses['GPT-2'].status === 'loading'
                                            ? 'bg-amber-400 animate-pulse'
                                            : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                    }`}
                                    title={statuses['GPT-2'].label}
                                />
                            )}
                        </div>
                        <span className="text-[10px] text-gray-500 leading-tight">State of the art quality, highly responsive</span>
                    </button>
                </div>
            )}
        </div>
    );
}

function AddImageNodeButton({ onSelect }: { onSelect: (label: string, type: string) => void }) {
    return (
        <button
            onClick={() => onSelect('Image', 'GENERIC')}
            className="flex items-center gap-2 px-4 py-2 hover:bg-[#2C2C2E] text-gray-300 rounded-xl text-sm font-medium transition-colors"
        >
            <ImagePlus className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="whitespace-nowrap">Add Image Node</span>
        </button>
    );
}

function FlowEditor() {
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([
        {
            id: 'gen-1',
            type: 'generationNode',
            position: { x: 400, y: 200 },
            data: { isLoading: false, resultUrl: null, imageInputCount: 1 }
        }
    ]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const { screenToFlowPosition } = useReactFlow();
    const { x, y, zoom } = useViewport();

    // Helper state for Snapping Guide Lines
    const [helperLines, setHelperLines] = useState<HelperLine[]>([]);

    // History stacks for Undo / Redo
    const [past, setPast] = useState<{ nodes: Node[]; edges: Edge[] }[]>([]);
    const [future, setFuture] = useState<{ nodes: Node[]; edges: Edge[] }[]>([]);

    // Clipboard copied nodes state
    const [copiedNodes, setCopiedNodes] = useState<Node[]>([]);

    const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

    const handleCancelGeneration = useCallback((nodeId: string) => {
        console.log('Cancelling generation for node:', nodeId);
        const controller = abortControllersRef.current.get(nodeId);
        if (controller) {
            controller.abort();
            abortControllersRef.current.delete(nodeId);
        }
        updateNodeData(nodeId, { isLoading: false });
        
        // Reset any text iterator items currently generating
        setNodes(nds => nds.map(n => {
            if (n.type === 'textIteratorNode') {
                const items = (n.data.items as any[] || []).map(item => {
                    if (item.status === 'generating') {
                        return { ...item, status: 'idle' };
                    }
                    return item;
                });
                return { ...n, data: { ...n.data, items } };
            }
            return n;
        }));
    }, []);

    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [modelsLoading, setModelsLoading] = useState(true);
    const [offlineModels, setOfflineModels] = useState<string[]>([]);
    const [activeProvider, setActiveProvider] = useState<'laozhang' | 'kie' | 'fal'>('laozhang');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            try {
                const stored = localStorage.getItem('active_ai_provider');
                if (stored === 'kie' || stored === 'laozhang' || stored === 'fal') {
                    setActiveProvider(stored as any);
                }
            } catch (e) {
                console.warn("[Canvas] localStorage.getItem active_ai_provider failed:", e);
            }
        }

        const handleProviderChange = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail === 'kie' || detail === 'laozhang' || detail === 'fal') {
                setActiveProvider(detail as any);
            }
        };
        window.addEventListener('active_ai_provider_changed', handleProviderChange);
        return () => window.removeEventListener('active_ai_provider_changed', handleProviderChange);
    }, []);

    useEffect(() => {
        async function fetchModels() {
            try {
                const res = await fetch('/api/laozhang/models');
                if (res.ok) {
                    const data = await res.json();
                    if (data.success && Array.isArray(data.models)) {
                        setAvailableModels(data.models);
                    }
                }
            } catch (err) {
                console.error("Failed to load models list:", err);
            } finally {
                setModelsLoading(false);
            }
        }
        fetchModels();
        const interval = setInterval(fetchModels, 30000); // Polling every 30s
        return () => clearInterval(interval);
    }, []);

    const modelStatuses = {
        'Nano Banana 2': {
            status: activeProvider === 'kie'
                ? 'ready'
                : (availableModels.includes('gemini-3.1-flash-image-preview') && !offlineModels.includes('gemini-3.1-flash-image-preview')) 
                    ? 'ready' 
                    : (modelsLoading ? 'loading' : 'offline'),
            label: activeProvider === 'kie'
                ? 'Ready to go'
                : (availableModels.includes('gemini-3.1-flash-image-preview') && !offlineModels.includes('gemini-3.1-flash-image-preview')) 
                    ? 'Ready to go' 
                    : (offlineModels.includes('gemini-3.1-flash-image-preview') ? 'Temporary Queue Full / Busy' : (modelsLoading ? 'Checking status...' : 'Not working at the moment'))
        },
        'Nano Banana Pro': {
            status: activeProvider === 'kie'
                ? 'ready'
                : (availableModels.includes('gemini-3-pro-image-preview') && !offlineModels.includes('gemini-3-pro-image-preview')) 
                    ? 'ready' 
                    : (modelsLoading ? 'loading' : 'offline'),
            label: activeProvider === 'kie'
                ? 'Ready to go'
                : (availableModels.includes('gemini-3-pro-image-preview') && !offlineModels.includes('gemini-3-pro-image-preview')) 
                    ? 'Ready to go' 
                    : (offlineModels.includes('gemini-3-pro-image-preview') ? 'Temporary Queue Full / Busy' : (modelsLoading ? 'Checking status...' : 'Not working at the moment'))
        },
        'GPT-2': {
            status: activeProvider === 'kie'
                ? 'ready'
                : (availableModels.includes('gpt-image-2') && !offlineModels.includes('gpt-image-2')) 
                    ? 'ready' 
                    : (modelsLoading ? 'loading' : 'offline'),
            label: activeProvider === 'kie'
                ? 'Ready to go'
                : (availableModels.includes('gpt-image-2') && !offlineModels.includes('gpt-image-2')) 
                    ? 'Ready to go' 
                    : (offlineModels.includes('gpt-image-2') ? 'Temporary Queue Full / Busy' : (modelsLoading ? 'Checking status...' : 'Not working at the moment'))
        }
    };

    // Keep state ref updated to prevent stale closure issues in key listeners / callbacks
    const stateRef = useRef({ nodes, edges });
    useEffect(() => {
        stateRef.current = { nodes, edges };
    }, [nodes, edges]);

    const takeSnapshot = useCallback(() => {
        const nodesClone = JSON.parse(JSON.stringify(stateRef.current.nodes));
        const edgesClone = JSON.parse(JSON.stringify(stateRef.current.edges));
        
        setPast(prev => {
            const newPast = [...prev, { nodes: nodesClone, edges: edgesClone }];
            if (newPast.length > 30) {
                newPast.shift();
            }
            return newPast;
        });
        setFuture([]);
    }, []);

    const undo = useCallback(() => {
        if (past.length === 0) return;
        
        const previous = past[past.length - 1];
        const newPast = past.slice(0, past.length - 1);
        
        const currentNodesClone = JSON.parse(JSON.stringify(stateRef.current.nodes));
        const currentEdgesClone = JSON.parse(JSON.stringify(stateRef.current.edges));
        setFuture(prev => [...prev, { nodes: currentNodesClone, edges: currentEdgesClone }]);
        
        setPast(newPast);
        setNodes(previous.nodes);
        setEdges(previous.edges);
    }, [past, setNodes, setEdges]);

    const redo = useCallback(() => {
        if (future.length === 0) return;
        
        const next = future[future.length - 1];
        const newFuture = future.slice(0, future.length - 1);
        
        const currentNodesClone = JSON.parse(JSON.stringify(stateRef.current.nodes));
        const currentEdgesClone = JSON.parse(JSON.stringify(stateRef.current.edges));
        setPast(prev => [...prev, { nodes: currentNodesClone, edges: currentEdgesClone }]);
        
        setFuture(newFuture);
        setNodes(next.nodes);
        setEdges(next.edges);
    }, [future, setNodes, setEdges]);

    // Custom change handlers with edge alignment snapping guides and removal snapshots
    const onNodesChangeCustom = useCallback((changes: NodeChange[]) => {
        let updatedChanges = [...changes];
        
        const dragChange = changes.find(c => c.type === 'position' && c.dragging) as NodePositionChange | undefined;
        if (dragChange && dragChange.id) {
            const currentNodes = stateRef.current.nodes;
            const draggedNode = currentNodes.find(n => n.id === dragChange.id);
            if (draggedNode && dragChange.position) {
                const { snapX, snapY, lines } = getHelperLinesAndSnap(
                    draggedNode,
                    dragChange.position,
                    currentNodes,
                    getNodeDimensions
                );

                if (snapX !== null) {
                    dragChange.position.x = snapX;
                    if (dragChange.positionAbsolute) {
                        dragChange.positionAbsolute.x = snapX;
                    }
                }
                if (snapY !== null) {
                    dragChange.position.y = snapY;
                    if (dragChange.positionAbsolute) {
                        dragChange.positionAbsolute.y = snapY;
                    }
                }

                setHelperLines(lines);
            }
        } else {
            const anyDragging = changes.some(c => c.type === 'position' && c.dragging);
            if (!anyDragging && helperLines.length > 0) {
                setHelperLines([]);
            }
        }

        const hasRemoval = changes.some(c => c.type === 'remove');
        if (hasRemoval) {
            takeSnapshot();
        }

        onNodesChange(updatedChanges);
    }, [onNodesChange, helperLines, takeSnapshot]);

    const onEdgesChangeCustom = useCallback((changes: EdgeChange[]) => {
        const hasRemoval = changes.some(c => c.type === 'remove');
        if (hasRemoval) {
            takeSnapshot();
        }
        onEdgesChange(changes);
    }, [onEdgesChange, takeSnapshot]);

    const handleNodeDragStart = useCallback(() => {
        takeSnapshot();
    }, [takeSnapshot]);

    const handleNodeDragStop = useCallback(() => {
        setHelperLines([]);
    }, []);

    // Copy / Paste functionality
    const handleCopy = useCallback((e: ClipboardEvent) => {
        const activeEl = document.activeElement;
        if (activeEl && (
            activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.getAttribute('contenteditable') === 'true'
        )) {
            return;
        }

        const selected = stateRef.current.nodes.filter(n => n.selected && n.type !== 'groupNode');
        if (selected.length > 0) {
            e.preventDefault();
            setCopiedNodes(selected);
        }
    }, []);

    const handlePaste = useCallback(async (e: ClipboardEvent) => {
        const activeEl = document.activeElement;
        if (activeEl && (
            activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.getAttribute('contenteditable') === 'true'
        )) {
            return;
        }

        const items = e.clipboardData?.items;
        if (items) {
            let hasImage = false;
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.type.indexOf('image') !== -1) {
                    const file = item.getAsFile();
                    if (file) {
                        hasImage = true;
                        e.preventDefault();
                        const dataUrl = await processFile(file);
                        if (dataUrl) {
                            takeSnapshot();
                            const centerPosition = screenToFlowPosition({
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2
                            });
                            const newNode: Node = {
                                id: getId(),
                                type: 'imageNode',
                                position: {
                                    x: centerPosition.x + (Math.random() * 50 - 25),
                                    y: centerPosition.y + (Math.random() * 50 - 25)
                                },
                                style: { width: 280, height: 380 },
                                data: { imageUrl: dataUrl, label: 'Pasted Image' }
                            };
                            setNodes(nds => nds.concat(newNode));
                        }
                    }
                }
            }
            if (hasImage) return;
        }

        if (copiedNodes.length > 0) {
            e.preventDefault();
            takeSnapshot();
            const centerPosition = screenToFlowPosition({
                x: window.innerWidth / 2,
                y: window.innerHeight / 2
            });

            let minX = Infinity, minY = Infinity;
            copiedNodes.forEach(n => {
                if (n.position.x < minX) minX = n.position.x;
                if (n.position.y < minY) minY = n.position.y;
            });

            const newNodes = copiedNodes.map(node => {
                const relativeX = node.position.x - minX;
                const relativeY = node.position.y - minY;
                const newId = getId();
                const clonedData = JSON.parse(JSON.stringify(node.data));
                
                return {
                    ...node,
                    id: newId,
                    parentId: undefined,
                    extent: undefined,
                    position: {
                        x: centerPosition.x + relativeX + 40,
                        y: centerPosition.y + relativeY + 40
                    },
                    selected: true,
                    data: clonedData
                };
            });

            setNodes(nds => nds.map(n => ({ ...n, selected: false })).concat(newNodes));
        }
    }, [copiedNodes, screenToFlowPosition, setNodes, takeSnapshot]);

    useEffect(() => {
        const copyHandler = (e: ClipboardEvent) => handleCopy(e);
        const pasteHandler = (e: ClipboardEvent) => handlePaste(e);

        window.addEventListener('copy', copyHandler);
        window.addEventListener('paste', pasteHandler);
        return () => {
            window.removeEventListener('copy', copyHandler);
            window.removeEventListener('paste', pasteHandler);
        };
    }, [handleCopy, handlePaste]);

    // Keyboard Shortcuts for Undo/Redo
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const activeEl = document.activeElement;
            if (activeEl && (
                activeEl.tagName === 'INPUT' ||
                activeEl.tagName === 'TEXTAREA' ||
                activeEl.getAttribute('contenteditable') === 'true'
            )) {
                return;
            }

            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    redo();
                } else {
                    undo();
                }
            }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                redo();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [undo, redo]);

    const [isGalleryOpen, setIsGalleryOpen] = useState(false);
    const [galleryImages, setGalleryImages] = useState<string[]>([]);
    const [galleryIndex, setGalleryIndex] = useState(0);
    const resolvedGalleryUrl = useResolvedImageUrl(galleryImages[galleryIndex]);

    // Run State
    const [generationCount, setGenerationCount] = useState(1);
    const router = useRouter();
    const params = useParams();
    const asin = "global";
    const canvasId = typeof params?.canvasId === 'string' ? params.canvasId : null;

    const [canvasTitle, setCanvasTitle] = useState("Loading Canvas...");
    const [canvasThumbnailUrl, setCanvasThumbnailUrl] = useState<string | null>(null);
    const initialDataRef = useRef<string | null>(null);

    // Load initial state
    useEffect(() => {
        const loadFlow = async () => {
            if (!asin || !canvasId) return;
            try {
                const migrateNodes = (savedNodes: Node[]) => (savedNodes || []).filter(Boolean).map(n => {
                    let updated = n.type === 'group' ? { ...n, type: 'groupNode' } : n;
                    if (updated.data && 'isLoading' in updated.data) {
                        updated = {
                            ...updated,
                            data: {
                                ...updated.data,
                                isLoading: false
                            }
                        };
                    }
                    if (updated.type === 'textIteratorNode' && Array.isArray(updated.data?.items)) {
                        const resetItems = updated.data.items.map(item => {
                            if (item && item.status === 'generating') {
                                return { ...item, status: 'idle' };
                            }
                            return item;
                        });
                        updated = {
                            ...updated,
                            data: {
                                ...updated.data,
                                items: resetItems
                            }
                        };
                    }
                    return updated;
                });

                const res = await fetch(`/api/canvas/${canvasId}?asin=${asin}&_t=${Date.now()}`, {
                    cache: 'no-store'
                });
                let serverData: any = null;
                if (res.ok) {
                    serverData = await res.json();
                }

                let localData: any = null;
                try {
                    const localRaw = localStorage.getItem(`canvas_data_${canvasId}`);
                    if (localRaw) {
                        localData = JSON.parse(localRaw);
                    }
                } catch (e) {
                    console.error("Failed to parse local canvas data:", e);
                }

                let parsed: any = null;
                let shouldSyncToServer = false;

                if (serverData && localData) {
                    const serverTime = serverData.updatedAt ? new Date(serverData.updatedAt).getTime() : 0;
                    const localTime = localData.updatedAt ? new Date(localData.updatedAt).getTime() : 0;

                    if (localTime > serverTime) {
                        console.log(`[Canvas] Local storage version is newer (${localData.updatedAt}) than server version (${serverData.updatedAt}). Using local version.`);
                        parsed = localData;
                        shouldSyncToServer = true;
                    } else {
                        console.log(`[Canvas] Server version is newer or equal (${serverData.updatedAt}) than local version (${localData.updatedAt}). Using server version.`);
                        parsed = serverData;
                    }
                } else if (serverData) {
                    parsed = serverData;
                } else if (localData) {
                    parsed = localData;
                    shouldSyncToServer = true;
                }

                if (parsed) {
                    if (parsed.title) setCanvasTitle(parsed.title);
                    if (parsed.thumbnailUrl) setCanvasThumbnailUrl(parsed.thumbnailUrl);

                    const migrated = migrateNodes(parsed.nodes || []);
                    const mappedEdges = (parsed.edges || []).filter(Boolean).map((e: any) => ({ ...e, animated: false }));

                    if (parsed.nodes && parsed.nodes.length > 0) {
                        // Restore base64 images into IndexedDB cache for offline/incognito loading
                        try {
                            const { storage } = await import('@/lib/storage');
                            for (const node of migrated) {
                                if (node.type === 'generationNode' && node.data?.generatedImagesBase64) {
                                    const base64Map = node.data.generatedImagesBase64 as Record<string, string>;
                                    for (const [url, base64] of Object.entries(base64Map)) {
                                        if (url && base64) {
                                            console.log(`[Canvas Load] Restoring cached image ${url} to IndexedDB...`);
                                            await storage.setItem(`image_data_${url}`, base64);
                                        }
                                    }
                                }
                            }
                        } catch (restoreErr) {
                            console.error("[Canvas Load] Failed to restore base64 images to IndexedDB:", restoreErr);
                        }

                        setNodes(migrated);
                        setEdges(mappedEdges);
                    }

                    // Populate initialDataRef so that subsequent renders can be compared to detect actual edits
                    initialDataRef.current = getSavableData(migrated, mappedEdges, parsed.title || "Untitled Canvas", parsed.thumbnailUrl);

                    // Sync back to server if client was newer
                    if (shouldSyncToServer) {
                        console.log("[Canvas] Syncing newer local data back to the server...");
                        try {
                            fetch(`/api/canvas/${canvasId}?asin=${asin}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    nodes: parsed.nodes,
                                    edges: parsed.edges,
                                    title: parsed.title,
                                    asin: parsed.asin,
                                    thumbnailUrl: parsed.thumbnailUrl || null
                                })
                            });
                        } catch (err) {
                            console.error("Failed to sync client state to server:", err);
                        }
                    }
                } else {
                    initialDataRef.current = getSavableData([], [], "Untitled Canvas", null);
                }
            } catch (err) {
                console.error("Failed to restore flow:", err);
            } finally {
                setIsLoaded(true);
            }
        };
        loadFlow();
    }, [canvasId, setNodes, setEdges]);

    const handleExportCanvas = () => {
        if (!isLoaded) return;
        const flowData = {
            id: canvasId,
            asin,
            title: canvasTitle,
            nodes: pruneNodesBase64(nodes),
            edges,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        const blob = new Blob([JSON.stringify(flowData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const sanitizedTitle = canvasTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        link.download = `canvas_${sanitizedTitle}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
    const [isSavingInFlight, setIsSavingInFlight] = useState(false);
    const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isFirstRender = useRef(true);

    const persistCanvasState = useCallback(async (nodesToSave: Node[], edgesToSave: Edge[], currentTitle: string, currentThumbnail: string | null) => {
        if (!isLoaded || !asin || !canvasId) return;
        try {
            const prunedNodes = pruneNodesBase64(nodesToSave);
            const flowData = { nodes: prunedNodes, edges: edgesToSave, title: currentTitle, asin, thumbnailUrl: currentThumbnail };

            // Save to server
            await fetch(`/api/canvas/${canvasId}?asin=${asin}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(flowData)
            });

            // Save to localStorage
            const updatedAt = new Date().toISOString();
            const storedData = {
                ...flowData,
                id: canvasId,
                updatedAt
            };
            localStorage.setItem(`canvas_data_${canvasId}`, JSON.stringify(storedData));

            // Update metadata list
            const storedList = localStorage.getItem('canvas_projects');
            const localProjects = storedList ? JSON.parse(storedList) : [];
            const existingIndex = localProjects.findIndex((c: any) => c.id === canvasId);
            const newMeta = {
                id: canvasId,
                title: currentTitle,
                updatedAt,
                thumbnailUrl: currentThumbnail,
                nodeCount: nodesToSave.length
            };
            if (existingIndex > -1) {
                localProjects[existingIndex] = newMeta;
            } else {
                localProjects.push(newMeta);
            }
            localStorage.setItem('canvas_projects', JSON.stringify(localProjects));
        } catch (e) {
            console.error("[Canvas] Failed to save canvas state:", e);
        }
    }, [isLoaded, canvasId, asin]);

    const handleManualSave = useCallback(async () => {
        if (!isLoaded || !asin || !canvasId || isSavingInFlight) return;

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
            saveTimeoutRef.current = null;
        }

        setIsSavingInFlight(true);
        setSaveState('saving');
        try {
            // Calculate thumbnailUrl
            let thumbnailUrl = canvasThumbnailUrl;
            if (!thumbnailUrl) {
                const genNodesWithImage = nodes.filter((n: any) => n.type === 'generationNode' && n.data?.resultUrl);
                if (genNodesWithImage.length > 0) {
                    thumbnailUrl = genNodesWithImage[genNodesWithImage.length - 1].data.resultUrl as string;
                }
            }

            await persistCanvasState(nodes, edges, canvasTitle, thumbnailUrl);

            // Sync comparison representation to avoid autosaving on next render
            initialDataRef.current = getSavableData(nodes, edges, canvasTitle, canvasThumbnailUrl);
            setSaveState('saved');
        } catch (error) {
            console.error("Manual save hit DB issue:", error);
            setSaveState('saved');
        } finally {
            setIsSavingInFlight(false);
        }
    }, [nodes, edges, canvasTitle, canvasThumbnailUrl, isLoaded, canvasId, asin, isSavingInFlight, persistCanvasState]);

    // Save state on changes
    useEffect(() => {
        if (!isLoaded || !asin || !canvasId) return; // Don't save empty state over existing state while loading

        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        // Compare current clean state to initial loaded/saved state to filter out measuring layout snaps
        const currentDataStr = getSavableData(nodes, edges, canvasTitle, canvasThumbnailUrl);
        console.log("[Canvas Autosave Hook] nodes state:", nodes.map(n => ({ id: n.id, type: n.type, items: (n.data?.items as any[])?.map((i: any) => i.text?.substring(0, 30)) })));
        console.log("[Canvas Autosave Hook] lengths:", initialDataRef.current?.length, "vs", currentDataStr.length);
        if (initialDataRef.current === null) {
            return;
        }
        if (initialDataRef.current === currentDataStr) {
            console.log("[Canvas] No actual user changes detected. Skipping autosave.");
            return;
        }

        setSaveState('saving');

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        const saveFlow = async () => {
            setIsSavingInFlight(true);
            try {
                // Calculate thumbnailUrl
                let thumbnailUrl = canvasThumbnailUrl;
                if (!thumbnailUrl) {
                    const genNodesWithImage = nodes.filter((n: any) => n.type === 'generationNode' && n.data?.resultUrl);
                    if (genNodesWithImage.length > 0) {
                        thumbnailUrl = genNodesWithImage[genNodesWithImage.length - 1].data.resultUrl as string;
                    }
                }

                await persistCanvasState(nodes, edges, canvasTitle, thumbnailUrl);

                initialDataRef.current = currentDataStr;
                setSaveState('saved');
            } catch (error) {
                console.error("Autosave hit DB issue:", error);
                setSaveState('saved');
            } finally {
                setIsSavingInFlight(false);
            }
        };

        saveTimeoutRef.current = setTimeout(saveFlow, 2000); // 2-second debounce

        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
                // Synchronously flush changes to localStorage so they are not lost on navigation/refresh
                try {
                    let thumbnailUrl = canvasThumbnailUrl;
                    if (!thumbnailUrl) {
                        const genNodesWithImage = nodes.filter((n: any) => n.type === 'generationNode' && n.data?.resultUrl);
                        if (genNodesWithImage.length > 0) {
                            thumbnailUrl = genNodesWithImage[genNodesWithImage.length - 1].data.resultUrl as string;
                        }
                    }
                    const prunedNodes = pruneNodesBase64(nodes);
                    const flowData = { nodes: prunedNodes, edges, title: canvasTitle, asin, thumbnailUrl };
                    const updatedAt = new Date().toISOString();
                    const storedData = {
                        ...flowData,
                        id: canvasId,
                        updatedAt
                    };
                    localStorage.setItem(`canvas_data_${canvasId}`, JSON.stringify(storedData));

                    const storedList = localStorage.getItem('canvas_projects');
                    const localProjects = storedList ? JSON.parse(storedList) : [];
                    const existingIndex = localProjects.findIndex((c: any) => c.id === canvasId);
                    const newMeta = {
                        id: canvasId,
                        title: canvasTitle,
                        updatedAt,
                        thumbnailUrl,
                        nodeCount: nodes.length
                    };
                    if (existingIndex > -1) {
                        localProjects[existingIndex] = newMeta;
                    } else {
                        localProjects.push(newMeta);
                    }
                    localStorage.setItem('canvas_projects', JSON.stringify(localProjects));
                    console.log("[Canvas] Flushed pending changes to localStorage on unmount.");
                } catch (e) {
                    console.error("[Canvas] Failed to flush to localStorage on unmount:", e);
                }
            }
        };
    }, [nodes, edges, canvasTitle, canvasThumbnailUrl, isLoaded, canvasId, asin, persistCanvasState]);

    // useOnSelectionChange is removed in favor of derived state

    // --- NEW: Handle Spacebar to open gallery ---
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space' && !isGalleryOpen) {
                // Check if the user is typing in an input or textarea
                const activeEl = document.activeElement;
                if (activeEl && (
                    activeEl.tagName === 'INPUT' ||
                    activeEl.tagName === 'TEXTAREA' ||
                    activeEl.getAttribute('contenteditable') === 'true'
                )) {
                    return;
                }

                // Check if a node is selected and has generated images
                const selectedGenNodes = nodes.filter(n => n.selected && n.type === 'generationNode');
                if (selectedGenNodes.length > 0) {
                    const node = selectedGenNodes[0];
                    const selectedIdx = typeof node.data?.selectedIndex === 'number' ? node.data.selectedIndex : 0;
                    if (node.data?.batchId) {
                        e.preventDefault();
                        const batchNodes = nodes.filter(n => n.data?.batchId === node.data?.batchId);
                        const allUrls: string[] = [];

                        batchNodes.forEach(n => {
                            if (n.data?.generatedImages && Array.isArray(n.data.generatedImages) && n.data.generatedImages.length > 0) {
                                allUrls.push(...n.data.generatedImages as string[]);
                            } else if (n.data?.resultUrl) {
                                allUrls.push(n.data.resultUrl as string);
                            }
                        });

                        if (allUrls.length > 0) {
                            const clickedUrl = (node.data?.generatedImages && Array.isArray(node.data.generatedImages) && node.data.generatedImages.length > 0)
                                ? node.data.generatedImages[selectedIdx]
                                : node.data?.resultUrl;
                            const foundIdx = allUrls.findIndex(u => u === clickedUrl);
                            setGalleryImages(allUrls);
                            setGalleryIndex(Math.max(0, foundIdx));
                            setIsGalleryOpen(true);
                            return;
                        }
                    }

                    if (node.data?.generatedImages && Array.isArray(node.data.generatedImages) && node.data.generatedImages.length > 0) {
                        e.preventDefault(); // Stop page scroll
                        setGalleryImages(node.data.generatedImages);
                        setGalleryIndex(selectedIdx);
                        setIsGalleryOpen(true);
                    } else if (node.data?.resultUrl) {
                        e.preventDefault();
                        setGalleryImages([node.data.resultUrl as string]);
                        setGalleryIndex(0);
                        setIsGalleryOpen(true);
                    }
                }
            } else if ((e.code === 'ArrowLeft' || e.code === 'ArrowUp') && isGalleryOpen) {
                setGalleryIndex(i => Math.max(0, i - 1));
            } else if ((e.code === 'ArrowRight' || e.code === 'ArrowDown') && isGalleryOpen) {
                setGalleryIndex(i => Math.min(galleryImages.length - 1, i + 1));
            } else if (e.code === 'Escape' && isGalleryOpen) {
                setIsGalleryOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [nodes, isGalleryOpen, galleryImages.length]);

    const onConnect = useCallback(
        (params: Connection | Edge) => {
            takeSnapshot();
            setEdges((eds) => {
                // Enforce single connection limit for target handle of storyFlowAnalyzerNode and animationPromptGeneratorNode
                let filteredEdges = eds;
                if (params.target) {
                    const targetNode = nodes.find(n => n.id === params.target);
                    if (targetNode?.type === 'storyFlowAnalyzerNode' || targetNode?.type === 'animationPromptGeneratorNode') {
                        console.log(`[onConnect] Enforcing single connection for target: ${params.target}`);
                        filteredEdges = eds.filter(e => e.target !== params.target || e.targetHandle !== params.targetHandle);
                    }
                }

                const sourceNode = nodes.find(n => n.id === params.source);
                const isPrompt = sourceNode?.type === 'promptNode';

                return addEdge({
                    ...params,
                    sourceHandle: params.sourceHandle,
                    targetHandle: params.targetHandle,
                    animated: false,
                    style: {
                        stroke: isPrompt ? '#c084fc' : '#4ade80',
                        strokeWidth: 2
                    }
                } as any, filteredEdges);
            });
        },
        [setEdges, nodes, takeSnapshot]
    );

    const onAddNode = (type: 'imageNode' | 'promptNode' | 'generationNode' | 'textIteratorNode' | 'storyFlowAnalyzerNode' | 'animationPromptGeneratorNode', modelStr?: 'gemini-3-pro-image-preview' | 'gemini-3.1-flash-image-preview' | 'gpt-image-2' | 'fal-flux', imageLabel?: string, referenceType?: string) => {
        takeSnapshot();
        // Calculate the center of the current window/viewport
        const centerPosition = screenToFlowPosition({
            x: window.innerWidth / 2,
            y: window.innerHeight / 2
        });

        const position = {
            x: centerPosition.x + (Math.random() * 50 - 25),
            y: centerPosition.y + (Math.random() * 50 - 25) - (type === 'promptNode' || type === 'textIteratorNode' ? 300 : 0)
        };

        // Determine initial dimensions
        let initialWidth = 320;
        let initialHeight = 350;
        if (type === 'textIteratorNode') {
            initialWidth = 380;
            initialHeight = 450;
        } else if (type === 'imageNode') {
            initialWidth = 280;
            initialHeight = 380;
        } else if (type === 'generationNode') {
            initialWidth = 350;
            initialHeight = 520;
        } else if (type === 'storyFlowAnalyzerNode') {
            initialWidth = 380;
            initialHeight = 420;
        } else if (type === 'animationPromptGeneratorNode') {
            initialWidth = 350;
            initialHeight = 480;
        } else if (type === 'promptNode') {
            initialWidth = 320;
            initialHeight = 300;
        }

        const newNode: Node = {
            id: getId(),
            type,
            position,
            selected: true,
            style: { width: initialWidth, height: initialHeight },
            data: type === 'promptNode'
                ? { prompts: [''] }
                : type === 'textIteratorNode'
                    ? { items: [{ id: `item-0-${Date.now()}`, text: '', checked: true, status: 'idle' }] }
                    : type === 'imageNode'
                        ? { imageUrl: null, label: imageLabel, referenceType }
                        : type === 'storyFlowAnalyzerNode'
                            ? { isLoading: false, analysis: null, agentVersion: 'v2' }
                            : type === 'animationPromptGeneratorNode'
                                ? { targetModel: 'kling_3.0', animationPrompt: '', negativePrompt: '', firstFrameDescription: '', lastFrameDescription: '' }
                                : { aiModel: modelStr || 'gemini-3.1-flash-image-preview', isLoading: false, resultUrl: null, imageInputCount: 1, generatedImages: [], resolution: '4K', aspectRatio: '1:1', isTextFree: false, mode: 'LIFESTYLE' },
        };

        let siblingNode: Node | null = null;
        let siblingEdge: Edge | null = null;
        if (type === 'generationNode') {
            const genNodeId = newNode.id;
            const animNodeId = `node_vibe_${Date.now()}_anim_${Math.random().toString(36).substring(2, 6)}`;
            siblingNode = {
                id: animNodeId,
                type: 'animationPromptGeneratorNode',
                position: { x: position.x + 420, y: position.y + 20 },
                style: { width: 350, height: 480 },
                data: {
                    targetModel: 'kling_3.0',
                    animationPrompt: '',
                    negativePrompt: '',
                    firstFrameDescription: '',
                    lastFrameDescription: ''
                }
            };
            siblingEdge = {
                id: `edge_${genNodeId}_to_${animNodeId}`,
                source: genNodeId,
                sourceHandle: 'result',
                target: animNodeId,
                targetHandle: 'generation',
                animated: false,
                style: { stroke: '#4ade80', strokeWidth: 2 }
            };
        }

        setNodes((nds) => nds.map(n => ({ ...n, selected: false } as Node)).concat(newNode).concat(siblingNode ? [siblingNode] : []));
        if (siblingEdge) {
            setEdges((eds) => eds.concat(siblingEdge));
        }
    };

    const handleRunGeneration = async (nodeId: string, overridePrompt?: string) => {
        console.log('Running node:', nodeId);

        const sanitizeFolderName = (name: string) => {
            return name
                .replace(/[\\/:*?"<>|]/g, '-') // Replace invalid characters with dashes
                .trim();
        };
        const projectFolder = (canvasTitle && canvasTitle !== "Loading Canvas...") 
            ? sanitizeFolderName(canvasTitle) 
            : "global";

        const incomingEdges = edges.filter(e => e.target === nodeId);
        const originalNode = nodes.find(n => n.id === nodeId);
        if (!originalNode) return;

        // Find connected prompt node
        const promptNodeEdges = incomingEdges.filter(e => e.targetHandle === 'prompt');

        let promptsToRun: { value: string, sourceId: string | null, itemId?: string }[] = [{ value: "", sourceId: null }];
        if (overridePrompt !== undefined) {
            promptsToRun = [{ value: overridePrompt, sourceId: null }]; // Skip extraction, use direct assignment
        } else if (promptNodeEdges.length > 0) {
            // Aggregate all prompts from all connected prompt nodes (and groups)
            promptsToRun = promptNodeEdges.flatMap(edge => {
                const pNode = nodes.find(n => n.id === edge.source);
                if (!pNode) return [];

                if (pNode.type === 'groupNode') {
                    const childNodes = nodes.filter(n => n.parentId === pNode.id && (n.type === 'promptNode' || n.type === 'textIteratorNode'));
                    return childNodes.flatMap(child => {
                        if (child.type === 'promptNode') {
                            const nodePrompts = child.data.prompts as string[] | undefined;
                            if (nodePrompts && nodePrompts.length > 0) return nodePrompts.map(p => ({ value: p, sourceId: child.id }));
                            if (child.data.prompt) return [{ value: child.data.prompt as string, sourceId: child.id }];
                        } else if (child.type === 'textIteratorNode') {
                            const items = child.data.items as any[] | undefined;
                            if (items && items.length > 0) {
                                return items
                                    .filter(item => item.checked)
                                    .map(item => ({ value: item.text, sourceId: child.id, itemId: item.id }));
                            }
                        }
                        return [];
                    });
                } else if (pNode.type === 'promptNode') {
                    const nodePrompts = pNode.data.prompts as string[] | undefined;
                    if (nodePrompts && nodePrompts.length > 0) return nodePrompts.map(p => ({ value: p, sourceId: edge.source }));
                    if (pNode.data.prompt) return [{ value: pNode.data.prompt as string, sourceId: edge.source }];
                } else if (pNode.type === 'textIteratorNode') {
                    const items = pNode.data.items as any[] | undefined;
                    if (items && items.length > 0) {
                        return items
                            .filter(item => item.checked)
                            .map(item => ({ value: item.text, sourceId: edge.source, itemId: item.id }));
                    }
                }
                return [];
            });
            const validPrompts = promptsToRun.filter(p => p && typeof p.value === 'string' && p.value.trim() !== "");
            if (validPrompts.length > 0) {
                promptsToRun = validPrompts;
            } else {
                promptsToRun = [{ value: "", sourceId: null }];
            }
        }

        // Helper to get image from specific handle connection, supporting multiple from groupNodes
        const getImagesForHandle = (handleId: string): { url: string | null, sourceId: string | null }[] => {
            const edge = incomingEdges.find(e => e.targetHandle === handleId);
            if (!edge) return [{ url: null, sourceId: null }];
            const node = nodes.find(n => n.id === edge.source);

            if (node?.type === 'groupNode') {
                const childImageNodes = nodes.filter(n => n.parentId === node.id && (n.type === 'imageNode' || n.type === 'generationNode'));
                const urls: { url: string, sourceId: string | null }[] = [];
                for (const child of childImageNodes) {
                    if (child.type === 'imageNode' && child.data.imageUrl) urls.push({ url: child.data.imageUrl as string, sourceId: edge.source });
                    if (child.type === 'generationNode' && child.data.resultUrl) urls.push({ url: child.data.resultUrl as string, sourceId: edge.source });
                }
                return urls.length > 0 ? urls : [{ url: null, sourceId: edge.source }];
            }

            if (node?.type === 'imageNode') return [{ url: node.data.imageUrl as string | null, sourceId: edge.source }];
            if (node?.type === 'generationNode') return [{ url: node.data.resultUrl as string | null, sourceId: edge.source }];
            return [{ url: null, sourceId: edge.source }];
        };

        // Derived active inputs to know semantic labels
        const activeInputs = (originalNode.data.imageInputs as { id: string, label: string }[]) ||
            Array.from({ length: Math.max(1, (originalNode.data.imageInputCount as number) || 1) }).map((_, i) => {
                const labels = ["Main Subject", "Style Ref", "Detail/Macro", "Texture"];
                return { id: `image-${i}`, label: i < labels.length ? labels[i] : `Image ${i + 1}` };
            });

        // Collect all connected images along with the source node's custom label (name) and target handle semantic label
        const getConnectedImages = () => {
            const connected: { url: string; sourceId: string | null; label: string; handleLabel: string; targetHandle: string; referenceType?: string }[] = [];

            activeInputs.forEach(input => {
                const edge = incomingEdges.find(e => e.targetHandle === input.id);
                if (!edge) return;
                const node = nodes.find(n => n.id === edge.source);
                if (!node) return;

                if (node.type === 'groupNode') {
                    const childImageNodes = nodes.filter(n => n.parentId === node.id && (n.type === 'imageNode' || n.type === 'generationNode'));
                    for (const child of childImageNodes) {
                        let url: string | null = null;
                        let label = 'Image';
                        let referenceType = undefined;
                        if (child.type === 'imageNode') {
                            url = child.data?.imageUrl as string | null;
                            label = (child.data?.label as string) || 'Image';
                            referenceType = (child.data as any)?.referenceType;
                        } else if (child.type === 'generationNode') {
                            const selectedIndex = (child.data as any)?.selectedIndex ?? 0;
                            url = ((child.data as any)?.generatedImages && (child.data as any)?.generatedImages.length > 0)
                                ? (child.data as any)?.generatedImages[Math.min(selectedIndex, (child.data as any)?.generatedImages.length - 1)]
                                : (child.data as any)?.resultUrl as string | null;
                            label = ((child.data as any)?.label as string) || 'Image';
                            referenceType = (child.data as any)?.referenceType;
                        }
                        if (url) {
                            connected.push({ url, sourceId: child.id, label, handleLabel: input.label, targetHandle: input.id, referenceType });
                        }
                    }
                } else if (node.type === 'imageNode') {
                    const url = node.data?.imageUrl as string | null;
                    const label = (node.data?.label as string) || 'Image';
                    if (url) {
                        connected.push({ url, sourceId: edge.source, label, handleLabel: input.label, targetHandle: input.id, referenceType: (node.data as any)?.referenceType });
                    }
                } else if (node.type === 'generationNode') {
                    const selectedIndex = (node.data as any)?.selectedIndex ?? 0;
                    const url = ((node.data as any)?.generatedImages && (node.data as any)?.generatedImages.length > 0)
                        ? (node.data as any)?.generatedImages[Math.min(selectedIndex, (node.data as any)?.generatedImages.length - 1)]
                        : (node.data as any)?.resultUrl as string | null;
                    const label = ((node.data as any)?.label as string) || 'Image';
                    if (url) {
                        connected.push({ url, sourceId: edge.source, label, handleLabel: input.label, targetHandle: input.id, referenceType: (node.data as any)?.referenceType });
                    }
                }
            });

            return connected;
        };

        const connectedImages = getConnectedImages();

        // Synonym-aware mention check to match character labels
        const checkMentioned = (promptVal: string, label: string) => {
            const cleanPrompt = (promptVal || '').toLowerCase();
            const cleanLabel = (label || '').toLowerCase();
            if (cleanPrompt.includes(cleanLabel)) return true;

            // Common synonyms/roles mapping
            const synonyms: Record<string, string[]> = {
                doctor: ["dentist", "physician", "clinician", "practitioner", "orthodontist", "surgeon", "medical professional", "female doctor", "female dentist"],
                dentist: ["doctor", "physician", "clinician", "practitioner", "orthodontist", "surgeon", "female doctor", "female dentist"],
                patient: ["client", "visitor", "customer", "subject", "person in chair", "woman", "girl"],
                brand: ["ridgeway dental", "ridgeway", "logo", "sign", "dental clinic logo", "office sign", "reception signage"]
            };

            for (const key of Object.keys(synonyms)) {
                if (cleanLabel.includes(key) || key.includes(cleanLabel)) {
                    const words = synonyms[key];
                    if (words.some(w => cleanPrompt.includes(w))) {
                        return true;
                    }
                }
            }
            return false;
        };

        // Context-aware at-home patient scene detector
        const isPatientAtHome = (promptText: string): boolean => {
            const lower = (promptText || '').toLowerCase();
            return lower.includes("home") || 
                   lower.includes("bed") || 
                   lower.includes("couch") || 
                   lower.includes("sofa") || 
                   lower.includes("room") || 
                   lower.includes("house") || 
                   lower.includes("waking") || 
                   lower.includes("night") || 
                   lower.includes("morning");
        };

        const combinations: {
            prompt: { value: string, sourceId: string | null, itemId?: string },
            mains: { url: string | null, sourceId: string | null, targetHandle: string }[],
            styles: { url: string | null, sourceId: string | null, targetHandle: string }[],
            details: { url: string | null, sourceId: string | null, targetHandle: string }[],
            textures: { url: string | null, sourceId: string | null, targetHandle: string }[],
            mask: { url: string | null, sourceId: string | null, targetHandle: string },
            lightings: { url: string | null, sourceId: string | null, targetHandle: string }[],
            characters: { url: string; label: string }[]
        }[] = [];

        for (const prompt of promptsToRun) {
            const promptValue = prompt.value;
            
            const comboMains: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboStyles: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboDetails: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboTextures: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboLightings: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboMasks: { url: string | null, sourceId: string | null, targetHandle: string }[] = [];
            const comboCharacters: { url: string; label: string }[] = [];

            connectedImages.forEach(img => {
                const labelLower = (img.label || '').toLowerCase();
                const handleLabelLower = (img.handleLabel || '').toLowerCase();
                const isMentioned = checkMentioned(promptValue, img.label || '');
                
                const isCharacter = img.referenceType === 'CHARACTER_REFERENCE' || 
                                    handleLabelLower.includes("character") ||
                                    labelLower.includes("character") || 
                                    labelLower.includes("doctor") || 
                                    labelLower.includes("patient") || 
                                    labelLower.includes("person") || 
                                    labelLower.includes("face") || 
                                    labelLower.includes("man") || 
                                    labelLower.includes("woman") || 
                                    labelLower.includes("girl") || 
                                    labelLower.includes("boy");

                const isBrandLogo = handleLabelLower.includes("brand") || 
                                    img.referenceType === 'BRAND_STYLE' || 
                                    labelLower === "brand" || 
                                    labelLower.includes("logo") || 
                                    labelLower.includes("sign");

                const isStyleRef = handleLabelLower.includes("style reference") || 
                                   (!handleLabelLower && (
                                       (labelLower.includes("style") || labelLower.includes("brand") || labelLower.includes("vibe") || labelLower.includes("look")) && 
                                       !isBrandLogo
                                   ));

                if (isCharacter) {
                    if (isMentioned || handleLabelLower.includes("character")) {
                        // Check if it's the patient node to partition home vs outdoor outfits
                        if (labelLower.includes("patient")) {
                            const isAtHome = isPatientAtHome(promptValue);
                            const isHouseOutfitNode = labelLower.includes("house") || labelLower.includes("home");
                            
                            if (isAtHome && isHouseOutfitNode) {
                                comboCharacters.push({ url: img.url, label: "patient" });
                            } else if (!isAtHome && !isHouseOutfitNode) {
                                comboCharacters.push({ url: img.url, label: "patient" });
                            }
                        } else {
                            // Map other characters normally (e.g. doctor)
                            comboCharacters.push({ url: img.url, label: img.label });
                        }
                    }
                    // If not mentioned, do NOT add to comboCharacters or comboMains!
                } else if (isStyleRef) {
                    // Style references are always applied to establish visual continuity
                    comboStyles.push(img);
                } else {
                    if (isMentioned) {
                        if (labelLower.includes("texture") || labelLower.includes("pattern") || labelLower.includes("color")) {
                            comboTextures.push(img);
                        } else if (labelLower.includes("lighting") || labelLower.includes("shadow")) {
                            comboLightings.push(img);
                        } else if (labelLower.includes("mask") || labelLower.includes("sketch")) {
                            comboMasks.push(img);
                        } else {
                            comboMains.push(img);
                        }
                    } else {
                        if (labelLower.includes("mask") || labelLower.includes("sketch")) {
                            comboMasks.push(img);
                        } else {
                            // Brand and logos should only be included if explicitly mentioned
                            if (!isBrandLogo) {
                                comboMains.push(img);
                            }
                        }
                    }
                }
            });

            const finalMask = comboMasks.length > 0 ? comboMasks[0] : { url: null, sourceId: null, targetHandle: 'mask' };

            combinations.push({
                prompt,
                mains: comboMains,
                styles: comboStyles,
                details: comboDetails,
                textures: comboTextures,
                mask: finalMask,
                lightings: comboLightings,
                characters: comboCharacters
            });
        }


        // --- PREPARE GENERATION ---
        const batchId = `batch_${Date.now()}`;
        const controller = new AbortController();
        abortControllersRef.current.set(nodeId, controller);
        updateNodeData(nodeId, { 
            isLoading: true, 
            batchId,
            progressCount: 0,
            totalCount: combinations.length
        });

        // Mark all checked items that are about to run as 'generating' in connected textIteratorNodes
        combinations.forEach(combo => {
            if (combo.prompt.sourceId && combo.prompt.itemId) {
                setNodes((nds) => nds.map((n) => {
                    if (n.id === combo.prompt.sourceId) {
                        const items = (n.data.items as any[] || []).map(item => {
                            if (item.id === combo.prompt.itemId) {
                                return { ...item, status: 'generating' };
                            }
                            return item;
                        });
                        return { ...n, data: { ...n.data, items } };
                    }
                    return n;
                }));
            }
        });

        // --- ASYNC API FETCHING WITH CONCURRENCY QUEUE ---
        // Prevent 120s Gateway Timeouts by throttling how many Next.js API requests hit the upstream Proxy simultaneously
        const limitConcurrency = async <T,>(items: T[], limit: number, fn: (item: T, idx: number) => Promise<void>) => {
            const results: Promise<void>[] = [];
            const executing = new Set<Promise<void>>();
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const p = fn(item, i).finally(() => executing.delete(p));
                results.push(p);
                executing.add(p);
                if (executing.size >= limit) {
                    await Promise.race(executing);
                }
            }
            return Promise.all(results);
        };

        let activeRequests = combinations.length;

        try {
            await limitConcurrency(combinations, 1, async (combo, idx) => {
                if (controller.signal.aborted) {
                    throw new DOMException('Aborted', 'AbortError');
                }
                const currentTargetNodeId = nodeId;

                // Determine if we should force Edit Mode based on Mask presence
                const forceEditMode = combo.mask.url ? 'EDIT' : (originalNode.data.mode || 'LIFESTYLE');

                const payload = {
                    asin: projectFolder,
                    localInstructions: combo.prompt.value,
                    mainImages: combo.mains.map(m => m.url).filter(Boolean),
                    visualStyleImages: combo.styles.map(s => s.url).filter(Boolean),
                    detailImages: combo.details.map(d => d.url).filter(Boolean),
                    textureImages: combo.textures.map(t => t.url).filter(Boolean),
                    maskImage: combo.mask.url,
                    lightingImages: combo.lightings.map(l => l.url).filter(Boolean),
                    characterImages: combo.characters, // NEW: Pass characters list
                    restraintLevel: 'MINIMAL',
                    marketingRole: 'DESIRE_AMPLIFIER',
                    mode: forceEditMode,
                    isTextFree: originalNode.data.isTextFree || false,
                    resolution: originalNode.data.resolution || '4K',
                    quality: originalNode.data.quality || 'best',
                    aspectRatio: originalNode.data.aspectRatio || '1:1',
                    aiModel: originalNode.data.aiModel || 'gemini-3.1-flash-image-preview',
                    quantity: generationCount, // Pass the global run count per tab!
                    provider: activeProvider
                };

                try {
                    const res = await fetch('/api/generate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                        signal: controller.signal
                    });
                    const responseData = await res.json();

                    activeRequests--;
                    const isFinished = activeRequests === 0;

                    if (responseData.success && responseData.images && responseData.images.length > 0) {
                        // Cache base64 images in IndexedDB
                        try {
                            const { storage } = await import('@/lib/storage');
                            for (let index = 0; index < responseData.images.length; index++) {
                                const url = responseData.images[index];
                                const base64 = responseData.base64Images?.[index];
                                if (base64) {
                                    console.log(`[Canvas] Saving generated image ${index} to IndexedDB...`);
                                    await storage.setItem(`image_data_${url}`, base64);
                                }
                            }
                        } catch (cacheErr) {
                            console.error("[Canvas] Failed to cache base64 images in IndexedDB:", cacheErr);
                        }

                        // Save dynamic short URLs to local_library_images inside localStorage
                        try {
                            const localLibRaw = localStorage.getItem('local_library_images');
                            const localLib = localLibRaw ? JSON.parse(localLibRaw) : [];
                            responseData.images.forEach((url: string, index: number) => {
                                const base64 = responseData.base64Images?.[index];
                                if (base64) {
                                    const newImg = {
                                        asin: projectFolder,
                                        name: url.split('/').pop() || `img-${Date.now()}-${index}.png`,
                                        url: url,
                                        createdAt: new Date().toISOString(),
                                        prompt: combo.prompt.value || responseData.promptUsed || "",
                                        aspectRatio: originalNode.data.aspectRatio || '1:1',
                                        resolution: originalNode.data.resolution || '4K',
                                        style: originalNode.data.globalStyle || '',
                                        variantId: originalNode.data.variantId || 'default',
                                        model: originalNode.data.aiModel || 'gemini-3.1-flash-image-preview'
                                    };
                                    localLib.push(newImg);
                                }
                            });
                            localStorage.setItem('local_library_images', JSON.stringify(localLib));
                        } catch (libErr) {
                            console.error("[Canvas] Failed to save local library images:", libErr);
                        }

                        setNodes((currentNodes) => {
                            const updatedNodes = currentNodes.map((n) => {
                                if (n.id === currentTargetNodeId) {
                                    const historyKey = (n.data.generatedImages as string[]) || [];
                                    const combinedImages = [...responseData.images, ...historyKey];

                                    const oldBase64 = (n.data.generatedImagesBase64 as Record<string, string>) || {};
                                    const newBase64 = { ...oldBase64 };
                                    responseData.images.forEach((url: string, index: number) => {
                                        const b64 = responseData.base64Images?.[index];
                                        if (b64) {
                                            newBase64[url] = b64;
                                        }
                                    });

                                    return {
                                        ...n,
                                        data: {
                                            ...n.data,
                                            isLoading: !isFinished,
                                            resultUrl: responseData.images[0],
                                            generatedImages: combinedImages,
                                            generatedImagesBase64: newBase64,
                                            progressCount: idx + 1,
                                            totalCount: combinations.length
                                        }
                                    };
                                }
                                return n;
                            });

                            const finalNodes = (combo.prompt.sourceId && combo.prompt.itemId)
                                ? updatedNodes.map((n) => {
                                    if (n.id === combo.prompt.sourceId) {
                                        const items = ((n.data as any).items as any[] || []).map(item => {
                                            if (item.id === combo.prompt.itemId) {
                                                return { ...item, status: 'success', resultUrl: responseData.images[0] };
                                            }
                                            return item;
                                        });
                                        return { ...n, data: { ...(n.data as any), items } };
                                    }
                                    return n;
                                })
                                : updatedNodes;

                            // Save immediately to avoid losing results on navigation
                            const newThumbnail = responseData.images[0] || canvasThumbnailUrl;
                            persistCanvasState(finalNodes, edges, canvasTitle, newThumbnail);

                            return finalNodes;
                        });
                    } else {
                        console.error("[CANVAS] API Error during batch run on node " + currentTargetNodeId + ":", responseData);
                        const errorMsg = responseData.error || JSON.stringify(responseData);
                        
                        // Dynamically detect queue full / overloaded status for models
                        if (errorMsg.includes('503') || errorMsg.includes('429') || errorMsg.includes('queue') || errorMsg.includes('队列已满')) {
                            const failedModel = payload.aiModel as string;
                            setOfflineModels((prev: string[]) => {
                                if (!prev.includes(failedModel)) return [...prev, failedModel];
                                return prev;
                            });
                            // Automatically clear/retry after 2 minutes
                            setTimeout(() => {
                                setOfflineModels((prev: string[]) => prev.filter(m => m !== failedModel));
                            }, 120000);
                        }

                        alert(`API Error on node ${currentTargetNodeId}:\n${errorMsg}`);
                        
                        updateNodeData(currentTargetNodeId, { 
                            isLoading: !isFinished,
                            progressCount: idx + 1,
                            totalCount: combinations.length
                        });

                        // Update TextIteratorNode item to error
                        if (combo.prompt.sourceId && combo.prompt.itemId) {
                            setNodes((nds) => nds.map((n) => {
                                if (n.id === combo.prompt.sourceId) {
                                    const items = (n.data.items as any[] || []).map(item => {
                                        if (item.id === combo.prompt.itemId) {
                                            return { ...item, status: 'error' };
                                        }
                                        return item;
                                    });
                                    return { ...n, data: { ...n.data, items } };
                                }
                                return n;
                            }));
                        }
                    }
                } catch (err: any) {
                    activeRequests--;
                    const isFinished = activeRequests === 0;

                    if (err.name === 'AbortError') {
                        console.log(`Generation for node ${currentTargetNodeId} was cancelled by user.`);
                        if (isFinished) {
                            updateNodeData(currentTargetNodeId, { isLoading: false });
                        }
                        throw err; // Re-throw to stop the limitConcurrency loop
                    }

                    console.error("[CANVAS] Fetch exception on node " + currentTargetNodeId + ":", err);
                    
                    // Mark model as offline on network failure/timeout
                    const failedModel = payload.aiModel as string;
                    setOfflineModels((prev: string[]) => {
                        if (!prev.includes(failedModel)) return [...prev, failedModel];
                        return prev;
                    });
                    setTimeout(() => {
                        setOfflineModels((prev: string[]) => prev.filter(m => m !== failedModel));
                    }, 120000);

                    alert(`Network Fetch Failed. The Proxy might be overloaded:\n${err.message}`);
                    
                    updateNodeData(currentTargetNodeId, { 
                        isLoading: !isFinished,
                        progressCount: idx + 1,
                        totalCount: combinations.length
                    });

                    // Update TextIteratorNode item to error
                    if (combo.prompt.sourceId && combo.prompt.itemId) {
                        setNodes((nds) => nds.map((n) => {
                            if (n.id === combo.prompt.sourceId) {
                                const items = (n.data.items as any[] || []).map(item => {
                                    if (item.id === combo.prompt.itemId) {
                                        return { ...item, status: 'error' };
                                    }
                                    return item;
                                });
                                return { ...n, data: { ...n.data, items } };
                            }
                            return n;
                        }));
                    }
                }
            });
        } catch (err: any) {
            if (err.name === 'AbortError') {
                console.log('limitConcurrency halted due to user abort.');
            } else {
                console.error('limitConcurrency failed:', err);
            }
        } finally {
            abortControllersRef.current.delete(nodeId);
        }
    };

    const updateNodeData = (nodeId: string, newData: any) => {
        console.log(`[updateNodeData] called for nodeId: ${nodeId}`, newData);
        setNodes((nds) => {
            let matched = false;
            const updated = nds.map((node) => {
                if (node.id === nodeId) {
                    matched = true;
                    const mergedData = { ...node.data, ...newData };
                    console.log(`[updateNodeData] Node ${nodeId} matched. Old items length: ${(node.data as any)?.items?.length || 0}, New items length: ${newData?.items?.length || 0}`);
                    return { ...node, data: mergedData };
                }
                return node;
            });
            if (!matched) {
                console.warn(`[updateNodeData] Warning: No node found with id: ${nodeId} in the current state list!`);
            }
            return updated;
        });
    };

    const handleDistributeHorizontally = () => {
        const selected = nodes.filter(n => n.selected);
        if (selected.length < 3) return;

        takeSnapshot();

        const sorted = [...selected].sort((a, b) => a.position.x - b.position.x);
        const nodeWidths = sorted.map(n => getNodeDimensions(n).width);

        const leftmostNode = sorted[0];
        const rightmostNode = sorted[sorted.length - 1];

        const leftmostLeft = leftmostNode.position.x;
        const rightmostRight = rightmostNode.position.x + nodeWidths[nodeWidths.length - 1];
        const totalSpan = rightmostRight - leftmostLeft;

        const sumNodeWidths = nodeWidths.reduce((sum, w) => sum + w, 0);
        const gap = (totalSpan - sumNodeWidths) / (sorted.length - 1);

        let currentX = leftmostLeft;
        const newNodes = nodes.map(n => {
            const idx = sorted.findIndex(sn => sn.id === n.id);
            if (idx === -1) return n;
            if (idx === 0) {
                currentX = leftmostLeft + nodeWidths[0] + gap;
                return n;
            }
            if (idx === sorted.length - 1) {
                return n;
            }
            const updatedNode = {
                ...n,
                position: {
                    ...n.position,
                    x: currentX
                }
            };
            currentX += nodeWidths[idx] + gap;
            return updatedNode;
        });

        setNodes(newNodes);
    };

    const handleDistributeVertically = () => {
        const selected = nodes.filter(n => n.selected);
        if (selected.length < 3) return;

        takeSnapshot();

        const sorted = [...selected].sort((a, b) => a.position.y - b.position.y);
        const nodeHeights = sorted.map(n => getNodeDimensions(n).height);

        const topmostNode = sorted[0];
        const bottommostNode = sorted[sorted.length - 1];

        const topmostTop = topmostNode.position.y;
        const bottommostBottom = bottommostNode.position.y + nodeHeights[nodeHeights.length - 1];
        const totalSpan = bottommostBottom - topmostTop;

        const sumNodeHeights = nodeHeights.reduce((sum, h) => sum + h, 0);
        const gap = (totalSpan - sumNodeHeights) / (sorted.length - 1);

        let currentY = topmostTop;
        const newNodes = nodes.map(n => {
            const idx = sorted.findIndex(sn => sn.id === n.id);
            if (idx === -1) return n;
            if (idx === 0) {
                currentY = topmostTop + nodeHeights[0] + gap;
                return n;
            }
            if (idx === sorted.length - 1) {
                return n;
            }
            const updatedNode = {
                ...n,
                position: {
                    ...n.position,
                    y: currentY
                }
            };
            currentY += nodeHeights[idx] + gap;
            return updatedNode;
        });

        setNodes(newNodes);
    };

    const handleGroupNodes = () => {
        const selectedNds = nodes.filter(n => n.selected && n.type !== 'groupNode');
        if (selectedNds.length < 2) return;

        takeSnapshot();
        const cols = 2; // Fixed to 2 columns for a clean gallery look
        const padding = 60;
        const gapX = 60;
        const gapY = 80;
        const headerSpace = 40; // Extra room for a group label

        let minX = Infinity, minY = Infinity;
        selectedNds.forEach(n => {
            if (n.position.x < minX) minX = n.position.x;
            if (n.position.y < minY) minY = n.position.y;
        });

        // 1. Calculate Grid Dimensions based on node contents
        const colWidths = [0, 0];
        const rowHeights: number[] = [];

        selectedNds.forEach((n, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            // Default sizes based on observed Tailwind CSS class dimensions in nodes
            const w = n.measured?.width || (n.type === 'generationNode' ? 400 : n.type === 'imageNode' ? 300 : n.type === 'animationPromptGeneratorNode' ? 350 : 350);
            const h = n.measured?.height || (n.type === 'generationNode' ? 500 : n.type === 'animationPromptGeneratorNode' ? 480 : 350);

            if (w > colWidths[col]) colWidths[col] = w;

            // Expand row heights array if needed
            while (rowHeights.length <= row) rowHeights.push(0);
            if (h > rowHeights[row]) rowHeights[row] = h;
        });

        // 2. Assign Positions and Calculate Total Bounds
        const newPositions = new Map();
        let maxX = 0;
        let maxY = 0;

        selectedNds.forEach((n, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);

            let relX = padding;
            for (let c = 0; c < col; c++) relX += colWidths[c] + gapX;

            let relY = padding + headerSpace;
            for (let r = 0; r < row; r++) relY += rowHeights[r] + gapY;

            newPositions.set(n.id, { x: relX, y: relY });

            const w = n.measured?.width || (n.type === 'generationNode' ? 380 : n.type === 'imageNode' ? 280 : n.type === 'animationPromptGeneratorNode' ? 350 : 320);
            const h = n.measured?.height || (n.type === 'generationNode' ? 440 : n.type === 'animationPromptGeneratorNode' ? 480 : 200);

            if (relX + w > maxX) maxX = relX + w;
            if (relY + h > maxY) maxY = relY + h;
        });

        const groupId = `group_${Date.now()}`;

        const groupNode: Node = {
            id: groupId,
            type: 'groupNode',
            position: { x: minX, y: minY },
            style: {
                width: maxX + padding,
                height: maxY + padding,
            },
            data: { label: `Group ${nodes.filter(n => n.type === 'groupNode').length + 1}` },
            zIndex: -1
        };

        setNodes(nds => {
            const newNodes = nds.map(n => {
                if (n.selected && n.type !== 'groupNode') {
                    return {
                        ...n,
                        parentId: groupId,
                        position: newPositions.get(n.id),
                        extent: 'parent' as const,
                        selected: false
                    };
                }
                return n;
            });
            return [groupNode, ...newNodes];
        });
    };

    const handleUngroupNodes = () => {
        const selectedGroupIds = nodes.filter(n => n.selected && n.type === 'groupNode').map(n => n.id);
        if (selectedGroupIds.length === 0) return;

        takeSnapshot();
        setNodes(nds => {
            const newNodes = nds.filter(n => !selectedGroupIds.includes(n.id)).map(n => {
                if (n.parentId && selectedGroupIds.includes(n.parentId)) {
                    // Node was inside a deleted group, remove parentId and make its position absolute again
                    const groupNode = nds.find(g => g.id === n.parentId);
                    return {
                        ...n,
                        parentId: undefined,
                        position: groupNode ? { x: groupNode.position.x + n.position.x, y: groupNode.position.y + n.position.y } : n.position,
                        extent: undefined,
                        selected: true // Select the ungrouped items
                    };
                }
                return n;
            });
            return newNodes;
        });
    };

    const nodesWithHandlers = nodes.map(node => {
        if (node.type === 'imageNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onSetThumbnail: (url: string) => {
                        setCanvasThumbnailUrl(url);
                    },
                    onUpload: () => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.multiple = true;
                        input.accept = 'image/*,.heic,.HEIC';
                        input.onchange = async (e: any) => {
                            const files = Array.from(e.target.files || []) as File[];
                            if (files.length === 0) return;

                            takeSnapshot();

                            // Process the first file for the clicked node
                            const firstUrl = await processFile(files[0]);
                            if (firstUrl) {
                                updateNodeData(node.id, { imageUrl: firstUrl });
                            }

                            // Process additional files as cascaded imageNodes
                            if (files.length > 1) {
                                const newNodesToAppend: Node[] = [];
                                for (let i = 1; i < files.length; i++) {
                                    const url = await processFile(files[i]);
                                    if (url) {
                                        const offset = i * 40;
                                        const newNode: Node = {
                                            id: getId(),
                                            type: 'imageNode',
                                            position: {
                                                x: node.position.x + offset,
                                                y: node.position.y + offset
                                            },
                                            style: { width: node.style?.width ?? 280, height: node.style?.height ?? 380 },
                                            data: {
                                                imageUrl: url,
                                                label: node.data.label ? `${node.data.label} (${i + 1})` : `Image ${i + 1}`,
                                                referenceType: node.data.referenceType
                                            }
                                        };
                                        newNodesToAppend.push(newNode);
                                    }
                                }
                                if (newNodesToAppend.length > 0) {
                                    setNodes(nds => nds.concat(newNodesToAppend));
                                }
                            }
                        };
                        input.click();
                    },
                    onRemove: () => updateNodeData(node.id, { imageUrl: null })
                }
            };
        }
        if (node.type === 'promptNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onChange: (val: string[]) => updateNodeData(node.id, { prompts: val })
                }
            };
        }
        if (node.type === 'textIteratorNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onChange: (items: any[]) => updateNodeData(node.id, { items })
                }
            };
        }
        if (node.type === 'storyFlowAnalyzerNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onChange: (newData: any) => {
                        if (newData && typeof newData === 'object' && !newData.scores) {
                            updateNodeData(node.id, newData);
                        } else {
                            updateNodeData(node.id, { analysis: newData });
                        }
                    }
                }
            };
        }
        if (node.type === 'animationPromptGeneratorNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onChange: (newData: any) => updateNodeData(node.id, newData)
                }
            };
        }
        if (node.type === 'generationNode') {
            return {
                ...node,
                data: {
                    ...node.data,
                    onChange: (newData: any) => updateNodeData(node.id, newData),
                    onRun: () => handleRunGeneration(node.id),
                    onCancel: () => handleCancelGeneration(node.id),
                    onSetThumbnail: (url: string) => {
                        setCanvasThumbnailUrl(url);
                    },
                    onEnlarge: (images: string[], index: number = 0) => {
                        if (images.length > 0) {
                            setGalleryImages(images);
                            setGalleryIndex(index);
                            setIsGalleryOpen(true);
                        }
                    },
                    onAddImageInput: (label?: string) => {
                        const currentInputs = (node.data.imageInputs as { id: string, label: string }[]) ||
                            Array.from({ length: Math.max(1, (node.data.imageInputCount as number) || 1) }).map((_, i) => {
                                const labels = ["Main Subject", "Style Ref", "Detail/Macro", "Texture"];
                                return { id: `image-${i}`, label: i < labels.length ? labels[i] : `Image ${i + 1}` };
                            });

                        if (currentInputs.length < 10) {
                            const newInputs = [
                                ...currentInputs,
                                { id: `image-${currentInputs.length}`, label: label || `Image ${currentInputs.length + 1}` }
                            ];
                            updateNodeData(node.id, {
                                imageInputs: newInputs,
                                imageInputCount: newInputs.length
                            });
                        }
                    },
                    onRemoveImageInput: (indexToRemove: number) => {
                        const currentInputs = (node.data.imageInputs as { id: string, label: string }[]) ||
                            Array.from({ length: Math.max(1, (node.data.imageInputCount as number) || 1) }).map((_, i) => {
                                const labels = ["Main Subject", "Style Ref", "Detail/Macro", "Texture"];
                                return { id: `image-${i}`, label: i < labels.length ? labels[i] : `Image ${i + 1}` };
                            });

                        if (currentInputs.length > 1) {
                            const newInputs = currentInputs
                                .filter((_, i) => i !== indexToRemove)
                                .map((input, i) => ({ ...input, id: `image-${i}` })); // Re-assign IDs sequentially

                            updateNodeData(node.id, {
                                imageInputs: newInputs,
                                imageInputCount: newInputs.length
                            });

                            // We also must clean up any edges that were attached to the removed handle
                            // or any handles strictly AFTER it, because their indices just shifted down by 1.
                            setEdges((eds) => {
                                const targetHandleToRemove = `image-${indexToRemove}`;
                                return eds.filter(e => !(e.target === node.id && e.targetHandle === targetHandleToRemove))
                                    .map(e => {
                                        // Shift down handle IDs for anything after the removed index
                                        if (e.target === node.id && e.targetHandle && e.targetHandle.startsWith('image-')) {
                                            const handleIndex = parseInt(e.targetHandle.replace('image-', ''), 10);
                                            if (handleIndex > indexToRemove) {
                                                return { ...e, targetHandle: `image-${handleIndex - 1}` };
                                            }
                                        }
                                        return e;
                                    });
                            });
                        }
                    },
                    onSelect: () => {
                        setNodes((nds) => nds.map(n => ({
                            ...n,
                            selected: n.id === node.id
                        })));
                    }
                }
            };
        }
        return node;
    });

    const selectedNodes = nodes.filter(n => n.selected);
    const selectedGenNode = selectedNodes.length === 1 && selectedNodes[0].type === 'generationNode' ? selectedNodes[0] : undefined;
    const selectedStoryFlowNode = selectedNodes.length === 1 && selectedNodes[0].type === 'storyFlowAnalyzerNode' ? selectedNodes[0] : undefined;
    const isGenerating = !!(selectedGenNode?.data.isLoading);

    // Calculate runs and pricing dynamically based on connected prompt/iterator nodes
    let totalRuns = generationCount;
    let totalPrice = 0;
    if (selectedGenNode) {
        const incomingEdges = edges.filter(e => e.target === selectedGenNode.id);
        const promptNodeEdges = incomingEdges.filter(e => e.targetHandle === 'prompt');
        
        let promptCount = 1;
        if (promptNodeEdges.length > 0) {
            let prompts: string[] = [];
            promptNodeEdges.forEach(edge => {
                const pNode = nodes.find(n => n.id === edge.source);
                if (!pNode) return;
                
                if (pNode.type === 'groupNode') {
                    const childNodes = nodes.filter(n => n.parentId === pNode.id && (n.type === 'promptNode' || n.type === 'textIteratorNode'));
                    childNodes.forEach(child => {
                        if (child.type === 'promptNode') {
                            const nodePrompts = child.data.prompts as string[] | undefined;
                            if (nodePrompts && nodePrompts.length > 0) {
                                prompts.push(...nodePrompts);
                            } else if (child.data.prompt) {
                                prompts.push(child.data.prompt as string);
                            }
                        } else if (child.type === 'textIteratorNode') {
                            const items = child.data.items as any[] | undefined;
                            if (items && items.length > 0) {
                                const activeItems = items.filter(item => item.checked).map(item => item.text);
                                prompts.push(...activeItems);
                            }
                        }
                    });
                } else if (pNode.type === 'promptNode') {
                    const nodePrompts = pNode.data.prompts as string[] | undefined;
                    if (nodePrompts && nodePrompts.length > 0) {
                        prompts.push(...nodePrompts);
                    } else if (pNode.data.prompt) {
                        prompts.push(pNode.data.prompt as string);
                    }
                } else if (pNode.type === 'textIteratorNode') {
                    const items = pNode.data.items as any[] | undefined;
                    if (items && items.length > 0) {
                        const activeItems = items.filter(item => item.checked).map(item => item.text);
                        prompts.push(...activeItems);
                    }
                }
            });
            const validPrompts = prompts.filter(p => p.trim() !== "");
            promptCount = validPrompts.length > 0 ? validPrompts.length : 1;
        }

        totalRuns = promptCount * generationCount;

        const model = (selectedGenNode.data.aiModel as string) || 'gemini-3.1-flash-image-preview';
        const resolution = (selectedGenNode.data.resolution as string) || '4K';
        
        let pricePerImage = 0.055;
        if (activeProvider === 'kie') {
            if (model === 'gpt-image-2') {
                pricePerImage = 0.06;
            } else if (model === 'gemini-3-pro-image-preview') {
                pricePerImage = 0.03;
            } else if (model === 'fal-flux') {
                pricePerImage = 0.05;
            } else {
                pricePerImage = 0.015;
            }
        } else if (activeProvider === 'fal') {
            pricePerImage = 0.05; // Fal.ai flat rate
        } else {
            if (model === 'gemini-3-pro-image-preview') {
                pricePerImage = resolution === '1K' ? 0.035 : resolution === '2K' ? 0.048 : 0.05;
            } else if (model === 'gpt-image-2') {
                const quality = (selectedGenNode.data.quality as string) || 'best';
                if (quality === 'low') {
                    pricePerImage = resolution === '1K' ? 0.010 : resolution === '2K' ? 0.015 : 0.020;
                } else if (quality === 'medium') {
                    pricePerImage = resolution === '1K' ? 0.015 : resolution === '2K' ? 0.020 : 0.025;
                } else {
                    pricePerImage = resolution === '1K' ? 0.020 : resolution === '2K' ? 0.025 : 0.030;
                }
            } else if (model === 'fal-flux') {
                pricePerImage = 0.05;
            } else {
                pricePerImage = resolution === '1K' ? 0.030 : resolution === '2K' ? 0.045 : 0.055;
            }
        }
        
        totalPrice = totalRuns * pricePerImage;
    }

    return (
        <div className="w-full h-full flex bg-[#0f0f10] overflow-hidden relative">
            <style>{`
                .react-flow__pane.selection {
                    cursor: default !important;
                }
            `}</style>
            
            {/* Left Sidebar: Creative Director Agent */}
            {selectedStoryFlowNode && (
                <CreativeDirectorSidebar
                    node={selectedStoryFlowNode}
                    nodes={nodes}
                    edges={edges}
                    updateNodeData={(updates) => updateNodeData(selectedStoryFlowNode.id, updates)}
                    setNodes={setNodes}
                    setEdges={setEdges}
                    onClose={() => {
                        setNodes((nds) => nds.map((n) => n.id === selectedStoryFlowNode.id ? { ...n, selected: false } : n));
                    }}
                    isOpen={true}
                />
            )}

            {/* Canvas Area */}
            <div className={`h-full transition-all duration-300 ${selectedGenNode ? 'w-[calc(100%-320px)]' : selectedStoryFlowNode ? 'w-[calc(100%-550px)]' : 'w-full'} relative`}>
                <ReactFlow
                    nodes={nodesWithHandlers}
                    edges={edges}
                    onNodesChange={onNodesChangeCustom}
                    onEdgesChange={onEdgesChangeCustom}
                    onConnect={onConnect}
                    onNodeDragStart={handleNodeDragStart}
                    onNodeDragStop={handleNodeDragStop}
                    nodeTypes={nodeTypes}
                    deleteKeyCode={['Backspace', 'Delete']}
                    selectionKeyCode={['Shift', 'Meta']}
                    multiSelectionKeyCode={['Shift', 'Meta']}
                    proOptions={{ hideAttribution: true }}
                    colorMode="dark"
                    minZoom={0.2}
                    panOnScroll={true}
                    selectionOnDrag={true}
                    defaultEdgeOptions={{ animated: false }}
                    panOnDrag={false}
                    selectionMode={SelectionMode.Partial}
                    panActivationKeyCode="Space"
                >
                    <Background gap={24} size={2} color="#2C2C2E" />
                    <Controls className="bg-[#1a1a1c] border-[#2C2C2E] fill-gray-400" />

                    <Panel position="top-left" className="m-4 flex gap-3">
                        <button onClick={() => router.push(`/canvas`)} className="flex items-center gap-2 px-4 py-2 bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] text-gray-300 rounded-lg text-sm transition-colors shadow-lg">
                            <ArrowLeft className="w-4 h-4" /> Gallery
                        </button>
                        <input
                            value={canvasTitle}
                            onChange={(e) => { setCanvasTitle(e.target.value); }}
                            className="px-4 py-2 bg-[#1C1C1E]/50 border border-[#2C2C2E] text-white rounded-lg text-sm font-semibold focus:outline-none focus:border-purple-500 backdrop-blur-md min-w-[200px]"
                        />
                        {saveState === 'saving' ? (
                            <div className="px-4 py-2 bg-[#1C1C1E]/50 border border-orange-500/30 text-orange-400 rounded-lg text-sm flex items-center gap-2 backdrop-blur-md transition-all duration-200">
                                <Loader2 className="w-3.5 h-3.5 text-orange-400 animate-spin" />
                                <span>Saving</span>
                            </div>
                        ) : (
                            <div className="px-4 py-2 bg-[#1C1C1E]/50 border border-green-500/20 text-gray-300 rounded-lg text-sm flex items-center gap-2 backdrop-blur-md transition-all duration-200">
                                <Check className="w-3.5 h-3.5 text-green-500" />
                                <span>Saved</span>
                            </div>
                        )}
                        <button
                            onClick={handleManualSave}
                            disabled={isSavingInFlight}
                            className="flex items-center gap-1.5 px-4 py-2 bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] disabled:opacity-50 text-gray-300 hover:text-white rounded-lg text-sm transition-colors shadow-lg cursor-pointer"
                            title="Save changes manually"
                        >
                            {isSavingInFlight ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
                            ) : (
                                <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save Now</span>
                        </button>

                        <div className="h-9 w-px bg-[#2C2C2E] mx-1 align-middle self-center"></div>

                        <button
                            onClick={undo}
                            disabled={past.length === 0}
                            className="p-2 bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] disabled:opacity-40 disabled:hover:bg-[#1C1C1E] disabled:cursor-not-allowed text-gray-300 hover:text-white rounded-lg text-sm transition-colors shadow-lg flex items-center justify-center"
                            title="Undo (Cmd+Z)"
                        >
                            <Undo2 className="w-4.5 h-4.5" />
                        </button>
                        <button
                            onClick={redo}
                            disabled={future.length === 0}
                            className="p-2 bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] disabled:opacity-40 disabled:hover:bg-[#1C1C1E] disabled:cursor-not-allowed text-gray-300 hover:text-white rounded-lg text-sm transition-colors shadow-lg flex items-center justify-center"
                            title="Redo (Cmd+Shift+Z)"
                        >
                            <Redo2 className="w-4.5 h-4.5" />
                        </button>
                        <button
                            onClick={handleExportCanvas}
                            className="p-2 bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] text-gray-300 hover:text-white rounded-lg text-sm transition-colors shadow-lg flex items-center justify-center"
                            title="Export Workspace (Download JSON)"
                        >
                            <Download className="w-4.5 h-4.5" />
                        </button>
                    </Panel>

                    {selectedNodes.length === 1 && selectedNodes[0].type === 'groupNode' && (
                        <Panel position="top-center" className="mt-8 z-50">
                            <div className="flex flex-col items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
                                <div className="bg-[#E5D5BA] text-[#3a3026] px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg">
                                    Group Selected
                                </div>
                                <div className="flex items-center bg-[#1C1C1E] border border-[#2C2C2E] rounded-full shadow-2xl px-2 py-1.5 gap-1 backdrop-blur-xl">
                                    <button
                                        onClick={handleUngroupNodes}
                                        className="flex items-center gap-2 px-5 py-2 hover:bg-[#2C2C2E] text-gray-200 rounded-full text-sm font-semibold transition-colors"
                                    >
                                        <BoxSelect className="w-4 h-4 text-orange-400" />
                                        Ungroup
                                    </button>
                                </div>
                            </div>
                        </Panel>
                    )}

                    {selectedNodes.length > 1 && !selectedNodes.some(n => n.type === 'groupNode') && (
                        <Panel position="top-center" className="mt-8 z-50">
                            <div className="flex flex-col items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
                                <div className="bg-[#E5D5BA] text-[#3a3026] px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg">
                                    {selectedNodes.length} Items Selected
                                </div>
                                <div className="flex items-center bg-[#1C1C1E] border border-[#2C2C2E] rounded-full shadow-2xl px-2 py-1.5 gap-1 backdrop-blur-xl">
                                    <button
                                        onClick={handleGroupNodes}
                                        className="flex items-center gap-2 px-5 py-2 hover:bg-[#2C2C2E] text-gray-200 rounded-full text-sm font-semibold transition-colors"
                                    >
                                        <BoxSelect className="w-4 h-4 text-blue-400" />
                                        Group
                                    </button>
                                    {selectedNodes.length >= 3 && (
                                        <>
                                            <div className="w-px h-6 bg-[#2C2C2E] mx-1"></div>
                                            <button
                                                onClick={handleDistributeHorizontally}
                                                className="flex items-center gap-1.5 px-4 py-2 hover:bg-[#2C2C2E] text-gray-200 rounded-full text-sm font-semibold transition-colors"
                                                title="Distribute Horizontally"
                                            >
                                                <AlignHorizontalSpaceAround className="w-4 h-4 text-cyan-400" />
                                                Distribute H
                                            </button>
                                            <button
                                                onClick={handleDistributeVertically}
                                                className="flex items-center gap-1.5 px-4 py-2 hover:bg-[#2C2C2E] text-gray-200 rounded-full text-sm font-semibold transition-colors"
                                                title="Distribute Vertically"
                                            >
                                                <AlignVerticalSpaceAround className="w-4 h-4 text-cyan-400" />
                                                Distribute V
                                            </button>
                                        </>
                                    )}
                                    <div className="w-px h-6 bg-[#2C2C2E] mx-1"></div>
                                    <button className="p-2 hover:bg-[#2C2C2E] text-gray-400 rounded-full transition-colors" title="Link">
                                        <Link className="w-4 h-4" />
                                    </button>
                                    <button className="p-2 hover:bg-[#2C2C2E] text-gray-400 rounded-full transition-colors" title="Duplicate">
                                        <Copy className="w-4 h-4" />
                                    </button>
                                    <button className="p-2 hover:bg-[#2C2C2E] text-gray-400 rounded-full transition-colors" title="Delete">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </Panel>
                    )}

                    <Panel position="bottom-center">
                        {/* Add Nodes Group */}
                        <div className="flex items-center gap-2 p-1 bg-[#1a1a1c] rounded-2xl border border-[#2C2C2E] shadow-xl">
                            <AddImageNodeButton onSelect={(label, type) => onAddNode('imageNode', undefined, label, type)} />
                            <button
                                onClick={() => onAddNode('promptNode')}
                                className="flex items-center gap-2 px-4 py-2 hover:bg-[#2C2C2E] text-gray-300 rounded-xl text-sm font-medium transition-colors"
                            >
                                <Type className="w-4 h-4 text-purple-400" />
                                Add Prompt
                            </button>
                            <button
                                onClick={() => onAddNode('textIteratorNode')}
                                className="flex items-center gap-2 px-4 py-2 hover:bg-[#2C2C2E] text-gray-300 rounded-xl text-sm font-medium transition-colors"
                            >
                                <Type className="w-4 h-4 text-purple-400" />
                                Add Text Iterator
                            </button>
                            <button
                                onClick={() => {
                                    const existingNode = nodes.find(n => n.type === 'storyFlowAnalyzerNode');
                                    if (existingNode) {
                                        setNodes((nds) => nds.map((n) => n.id === existingNode.id ? { ...n, selected: true } : { ...n, selected: false }));
                                    } else {
                                        onAddNode('storyFlowAnalyzerNode');
                                    }
                                }}
                                className="flex items-center gap-2 px-4 py-2 hover:bg-[#2C2C2E] text-gray-300 rounded-xl text-sm font-medium transition-colors"
                            >
                                <Brain className="w-4 h-4 text-amber-400" />
                                Creative Director Agent
                            </button>
                            <div className="w-px bg-[#2C2C2E] my-1 mx-1"></div>
                            <ModelSelectorButton onSelect={(model) => onAddNode('generationNode', model)} statuses={modelStatuses} />
                        </div>
                    </Panel>
                </ReactFlow>

                {/* Snapping Helper Lines Overlay */}
                {helperLines.map((line) => {
                    const screenPos = line.position * zoom + (line.type === 'vertical' ? x : y);
                    if (line.type === 'vertical') {
                        return (
                            <div
                                key={line.id}
                                className="absolute top-0 bottom-0 pointer-events-none border-l border-dashed border-cyan-400/80 z-[9999]"
                                style={{ left: `${screenPos}px` }}
                            />
                        );
                    } else {
                        return (
                            <div
                                key={line.id}
                                className="absolute left-0 right-0 pointer-events-none border-t border-dashed border-cyan-400/80 z-[9999]"
                                style={{ top: `${screenPos}px` }}
                            />
                        );
                    }
                })}
            </div>

            {/* Right Properties Panel */}
            <div className={`h-full bg-[#1C1C1E] border-l border-[#2C2C2E] transition-all duration-300 flex flex-col ${selectedGenNode ? 'w-[320px] opacity-100 translate-x-0' : 'w-0 opacity-0 translate-x-full overflow-hidden absolute right-0'}`}>
                {/* Header */}
                <div className="px-5 py-4 flex items-center justify-between border-b border-[#2C2C2E]">
                    <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-cyan-400" />
                        <span className="text-sm font-semibold text-gray-200">Properties</span>
                    </div>
                    <button className="px-3 py-1.5 bg-[#2C2C2E] hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors">
                        <ArrowLeft className="w-3.5 h-3.5 rotate-[135deg]" /> Share
                    </button>
                </div>

                {/* Form Content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                    {/* Node Header */}
                    <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-purple-400" />
                            <span className="text-sm text-gray-200">
                                {selectedGenNode?.data.aiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : selectedGenNode?.data.aiModel === 'gpt-image-2' ? 'GPT-2' : selectedGenNode?.data.aiModel === 'fal-flux' ? 'Fal.ai' : 'Nano Banana 2'}
                            </span>
                        </div>
                    </div>

                    {/* Seed */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            Seed <Info className="w-3 h-3" />
                        </div>
                        <div className="flex items-center gap-3">
                            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                                <div className="w-4 h-4 rounded bg-gray-200 flex items-center justify-center text-black">
                                    <div className="w-2.5 h-2.5 bg-black clip-path-check" style={{ "clipPath": "polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%)" }}></div>
                                </div>
                                Random
                            </label>
                            <input
                                type="text"
                                disabled
                                className="flex-1 bg-transparent border border-[#2C2C2E] rounded-md px-3 py-1.5 text-sm text-gray-500 opacity-50"
                                value="678228"
                            />
                        </div>
                    </div>

                    {/* Resolution */}
                    <div className="space-y-2 relative z-40">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            Resolution <Info className="w-3 h-3" />
                        </div>
                        <CustomSelect
                            options={['1K', '2K', '4K']}
                            value={(selectedGenNode?.data.resolution as string) || '4K'}
                            onChange={(val) => selectedGenNode && updateNodeData(selectedGenNode.id, { resolution: val })}
                        />
                    </div>

                    {/* Aspect Ratio */}
                    <div className="space-y-2 relative z-30">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            Aspect Ratio <Info className="w-3 h-3" />
                        </div>
                        <CustomSelect
                            options={['auto', '1:1', '21:9', '16:9', '3:2', '4:3', '5:4', '4:5', '3:4', '2:3', '9:16']}
                            value={(selectedGenNode?.data.aspectRatio as string) || '1:1'}
                            onChange={(val) => selectedGenNode && updateNodeData(selectedGenNode.id, { aspectRatio: val })}
                        />
                    </div>

                    {/* AI Model */}
                    <div className="space-y-2 relative z-20">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            AI Model <Info className="w-3 h-3" />
                        </div>
                        <CustomSelect
                            options={['Nano Banana 2', 'Nano Banana Pro', 'GPT-2']}
                            value={selectedGenNode?.data.aiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : selectedGenNode?.data.aiModel === 'gpt-image-2' ? 'GPT-2' : 'Nano Banana 2'}
                            statuses={modelStatuses}
                            onChange={(val) => {
                                if (selectedGenNode) {
                                    const modelKey = val === 'Nano Banana Pro' ? 'gemini-3-pro-image-preview' : val === 'GPT-2' ? 'gpt-image-2' : 'gemini-3.1-flash-image-preview';
                                    updateNodeData(selectedGenNode.id, { aiModel: modelKey });
                                }
                            }}
                        />
                    </div>

                    {selectedGenNode?.data.aiModel === 'gpt-image-2' && (
                        <div className="space-y-2 relative z-10 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="flex items-center gap-1.5 text-xs text-gray-400">
                                Quality <Info className="w-3 h-3" />
                            </div>
                            <CustomSelect
                                options={['low', 'medium', 'best']}
                                value={(selectedGenNode?.data.quality as string) || 'best'}
                                onChange={(val) => selectedGenNode && updateNodeData(selectedGenNode.id, { quality: val })}
                            />
                        </div>
                    )}

                    {/* Text-Free Mode */}
                    <div className="pt-2">
                        <label
                            className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer hover:text-gray-300 transition-colors"
                            onClick={() => selectedGenNode && updateNodeData(selectedGenNode.id, { isTextFree: !selectedGenNode.data.isTextFree })}
                        >
                            {selectedGenNode?.data.isTextFree ? <CheckSquare className="w-4 h-4 text-[#4ade80]" /> : <Square className="w-4 h-4 border-[#2C2C2E]" />}
                            Text-Free Mode <Info className="w-3 h-3 text-gray-500 ml-1" />
                        </label>
                    </div>
                </div>

                {/* Footer / Runner */}
                <div className="p-5 border-t border-[#2C2C2E] bg-[#1a1a1c] space-y-4">
                    <div className="text-xs text-gray-500">Run selected nodes</div>

                    <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-300">Runs per prompt</span>
                        <div className="flex items-center bg-transparent border border-[#2C2C2E] rounded-md overflow-hidden">
                            <button onClick={() => setGenerationCount(Math.max(1, generationCount - 1))} className="px-2 py-1 hover:bg-[#2C2C2E] text-gray-400 transition-colors"><Minus className="w-3.5 h-3.5" /></button>
                            <div className="px-3 py-1 text-sm text-gray-200 border-x border-[#2C2C2E] min-w-[32px] text-center">{generationCount}</div>
                            <button onClick={() => setGenerationCount(generationCount + 1)} className="px-2 py-1 hover:bg-[#2C2C2E] text-gray-400 transition-colors"><Plus className="w-3.5 h-3.5" /></button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between text-sm text-gray-400">
                        <span>Total runs</span>
                        <span className="text-gray-200 font-medium">{totalRuns}</span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-400">Total Price {activeProvider === 'kie' ? '(Kie)' : activeProvider === 'fal' ? '(Fal.ai)' : '(LaoZhang)'}</span>
                        <span className="text-[#a855f7] font-semibold">${totalPrice.toFixed(3)}</span>
                    </div>

                    <button
                        onClick={() => {
                            // Find ALL selected generation nodes
                            const targetNodes = nodes.filter(n => n.selected && n.type === 'generationNode');
                            if (targetNodes.length > 0) {
                                // Deselect all nodes to prevent UI sync issues
                                setNodes(nds => nds.map(n => ({ ...n, selected: false })));

                                // Run each node independently. Because of the recent refactor, 
                                // each node will internally process ALL tabs from its connected prompt node
                                // and build its own internal carousel.
                                const runAllSequential = async () => {
                                    for (const node of targetNodes) {
                                        await handleRunGeneration(node.id);
                                    }
                                };
                                runAllSequential();
                            }
                        }}
                        disabled={nodes.filter(n => n.selected && n.type === 'generationNode').length === 0 || isGenerating}
                        className="w-full bg-[#E5D5BA] hover:bg-[#d4c3a8] text-[#3a3026] font-semibold py-2.5 rounded-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {isGenerating ? (
                            <div className="flex items-center gap-1.5 justify-center">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Generating ({(selectedGenNode?.data as any)?.progressCount ?? 0} of {(selectedGenNode?.data as any)?.totalCount ?? 0})</span>
                            </div>
                        ) : (
                            "Run selected →"
                        )}
                    </button>
                </div>
            </div>

            {/* FULL-SCREEN GALLERY OVERLAY */}
            {isGalleryOpen && galleryImages.length > 0 && (
                <div className="absolute inset-0 z-50 bg-[#0f0f10] flex flex-col animate-in fade-in duration-200">
                    <div className="flex-1 flex overflow-hidden min-h-0">
                        {/* Main Center Area */}
                        <div className="flex-1 flex flex-col relative min-h-0 min-w-0">
                            {/* Header overlay */}
                            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center z-10 bg-gradient-to-b from-[#0f0f10] to-transparent pointer-events-none">
                                <div className="text-gray-400 font-medium tracking-wider text-sm pointer-events-auto bg-[#1C1C1E]/80 backdrop-blur-md px-4 py-2 rounded-lg border border-[#2C2C2E]">
                                    <span className="text-white">{galleryIndex + 1}</span> / {galleryImages.length}
                                </div>
                                <div className="flex gap-3 pointer-events-auto">
                                    <a
                                        href={resolvedGalleryUrl || galleryImages[galleryIndex] || undefined}
                                        download={`generated-${asin}-${galleryIndex}.png`}
                                        className="p-3 bg-[#1C1C1E]/80 backdrop-blur-md border border-[#2C2C2E] hover:bg-[#2C2C2E] rounded-lg text-gray-400 hover:text-white transition-colors"
                                    >
                                        <Download className="w-5 h-5" />
                                    </a>
                                    <button
                                        onClick={() => setIsGalleryOpen(false)}
                                        className="p-3 bg-[#1C1C1E]/80 backdrop-blur-md border border-[#2C2C2E] hover:bg-[#2C2C2E] rounded-lg text-gray-400 hover:text-white transition-colors"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Center Image */}
                            <div className="flex-1 p-12 flex items-center justify-center group relative min-h-0 min-w-0">
                                <img
                                    src={resolvedGalleryUrl || galleryImages[galleryIndex] || undefined}
                                    alt="Gallery View"
                                    className="w-full h-full object-contain filter drop-shadow-2xl"
                                />

                                {/* Nav Arrows Overlay */}
                                {galleryIndex > 0 && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setGalleryIndex(galleryIndex - 1); }}
                                        className="absolute left-10 p-4 rounded-full bg-black/40 border border-[#2C2C2E] text-white hover:bg-[#2C2C2E] backdrop-blur-md opacity-0 group-hover:opacity-100 top-1/2 -translate-y-1/2 transition-all transform hover:scale-110"
                                    >
                                        <ChevronLeft className="w-8 h-8" />
                                    </button>
                                )}
                                {galleryIndex < galleryImages.length - 1 && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setGalleryIndex(galleryIndex + 1); }}
                                        className="absolute right-10 p-4 rounded-full bg-black/40 border border-[#2C2C2E] text-white hover:bg-[#2C2C2E] backdrop-blur-md opacity-0 group-hover:opacity-100 top-1/2 -translate-y-1/2 transition-all transform hover:scale-110"
                                    >
                                        <ChevronRight className="w-8 h-8" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Right Sidebar - Vertical Film Strip */}
                        {galleryImages.length > 1 && (
                            <div className="w-[180px] bg-[#151516] border-l border-[#2C2C2E] flex flex-col overflow-y-auto scrollbar-thin scrollbar-thumb-gray-800 p-4 gap-4" style={{ height: '100vh' }}>
                                {galleryImages.map((img, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setGalleryIndex(idx)}
                                        className={`relative w-full aspect-square rounded-xl overflow-hidden border-[3px] transition-all flex-shrink-0 ${idx === galleryIndex ? 'border-cyan-400 scale-100 shadow-[0_0_20px_rgba(34,211,238,0.3)] opacity-100' : 'border-[#2C2C2E] opacity-50 hover:opacity-100 scale-95 hover:scale-100'}`}
                                    >
                                        <GalleryThumbnail url={img} alt={`Thumbnail ${idx}`} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none"></div>
                                        <div className="absolute bottom-2 left-2 right-2 text-center text-[10px] font-mono font-bold text-white drop-shadow-md">
                                            Variation {idx + 1}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function NodeEditorRoute() {
    return (
        <div className="w-full h-screen">
            <ReactFlowProvider>
                <FlowEditor />
            </ReactFlowProvider>
        </div>
    );
}
