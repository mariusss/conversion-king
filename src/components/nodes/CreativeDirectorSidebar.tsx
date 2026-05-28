import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { 
    Brain, Play, Check, AlertTriangle, Loader2, X, 
    ChevronDown, ChevronUp, ArrowRight, Eye, Film, 
    Sparkles, Settings2, ChevronLeft, ChevronRight, HelpCircle
} from 'lucide-react';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';
import { storage } from '@/lib/storage';

function getYoutubeVideoId(url: string): string | null {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

function getAnalysisValue(result: any, snakeKey: string, camelKey: string): string {
    if (!result) return '';
    if (result[snakeKey] !== undefined) return result[snakeKey];
    if (result[camelKey] !== undefined) return result[camelKey];
    const lowerSnake = snakeKey.toLowerCase();
    const lowerCamel = camelKey.toLowerCase();
    for (const key of Object.keys(result)) {
        const kl = key.toLowerCase();
        if (kl === lowerSnake || kl === lowerCamel) {
            return result[key];
        }
    }
    return '';
}

function parsePacingFromText(text: string): 'fast' | 'standard' | 'cinematic' | 'dynamic' {
    if (!text) return 'dynamic';
    const clean = text.toLowerCase();
    
    if (clean.includes('fast pacing') || clean.includes('fast-paced') || clean.includes('rapid') || clean.includes('quick')) {
        return 'fast';
    }
    if (clean.includes('cinematic pacing') || clean.includes('slow pacing') || clean.includes('slower') || clean.includes('deliberate')) {
        return 'cinematic';
    }
    if (clean.includes('standard pacing') || clean.includes('moderate') || clean.includes('standard')) {
        return 'standard';
    }

    // Require a separator like dash, en-dash, or 'to' for rangeMatch
    const rangeMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|second|seconds)\b/);
    if (rangeMatch) {
        const val1 = parseFloat(rangeMatch[1]);
        const val2 = parseFloat(rangeMatch[2]);
        const avg = (val1 + val2) / 2;
        if (avg < 3) return 'fast';
        if (avg > 5) return 'cinematic';
        return 'standard';
    }
    
    const singleMatch = clean.match(/(?:every|around|approx|approximately)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|second|seconds)\b/);
    if (singleMatch) {
        const val = parseFloat(singleMatch[1]);
        if (val < 3) return 'fast';
        if (val > 5) return 'cinematic';
        return 'standard';
    }

    return 'dynamic';
}

function parseDurationFromText(text: string): number | null {
    if (!text) return null;
    const cleanText = text.toLowerCase();
    
    // 1. Look for total/length patterns first, e.g. "totaling 57 seconds", "duration of 60 seconds", "length of 90s"
    const totalMatch = cleanText.match(/(?:totaling|total|duration of|length of)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|second|seconds|seconds-long|min|minute|minutes)\b/);
    if (totalMatch) {
        const val = parseFloat(totalMatch[1]);
        if (totalMatch[0].includes('minute') || totalMatch[0].includes('min')) {
            if (val > 0 && val <= 10) return Math.round(val * 60);
        } else {
            if (val > 0 && val <= 600) return Math.round(val);
        }
    }

    // 2. Look for patterns like "1.5-minute", "1.5 minute", "2 min", etc.
    const minuteMatch = cleanText.match(/(\d+(?:\.\d+)?)\s*(?:-|m|min|minute|minutes|minutes-long)\b/);
    if (minuteMatch) {
        const val = parseFloat(minuteMatch[1]);
        if (val > 0 && val <= 10) return Math.round(val * 60);
    }

    // 3. Look for patterns like "90-second", "90 second", "90s", etc.
    const secondMatch = cleanText.match(/(\d+)\s*(?:-|s|sec|second|seconds|seconds-long)\b/);
    if (secondMatch) {
        const val = parseInt(secondMatch[1], 10);
        if (val > 0 && val <= 600) return val;
    }
    
    return null;
}

function parseTotalDurationFromText(text: string): number | null {
    if (!text) return null;
    const cleanText = text.toLowerCase();
    
    // ONLY look for patterns indicating the total video duration/length
    const totalMatch = cleanText.match(/(?:totaling|total duration|total length|duration of|length of|video is)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|second|seconds|seconds-long|min|minute|minutes)\b/);
    if (totalMatch) {
        const val = parseFloat(totalMatch[1]);
        if (totalMatch[0].includes('minute') || totalMatch[0].includes('min')) {
            if (val > 0 && val <= 10) return Math.round(val * 60);
        } else {
            if (val > 0 && val <= 600) return Math.round(val);
        }
    }
    return null;
}


export type ShotMetadata = {
    lens: string;
    shotSize: string;
    cameraAngle: string;
    cameraMovement: string;
    subjectPositionAndEyeline: string;
    depthOfField: string;
    lighting: {
        location: string;
        timeOfDay: string;
        direction: string;
        colorTemp: string;
    };
    colorPalette: string[];
    characters: {
        name: string;
        wardrobeOrState: string;
    }[];
    uiOverlay: {
        present: boolean;
        style: string;
    };
    emotionalBeat: string;
    duration: number;
};

export type PairwiseAnalysis = {
    pairIndex: number;
    eyelineMatch: { score: number; issue: string; suggestion: string };
    rule180: { score: number; issue: string; suggestion: string };
    motionContinuity: { score: number; issue: string; suggestion: string };
    matchOnAction: { present: boolean; issue: string; suggestion: string };
    lensAngleVariety: { score: number; issue: string; suggestion: string };
    lightColorJump: { score: number; issue: string; suggestion: string };
    pacing: { score: number; issue: string; suggestion: string };
    recommendedTransition: { type: string; reason: string };
};

export type SequenceAnalysis = {
    narrativeArc: { score: number; feedback: string };
    coverage: { score: number; feedback: string };
    characterContinuity: { score: number; feedback: string };
    locationContinuity: { score: number; feedback: string };
};

export type CreativeDirectorOutput = {
    scores: {
        cinematography: number;
        editFlow: number;
        continuity: number;
    };
    issues: {
        id: string;
        shotIndices: number[];
        category: 'cinematography' | 'editFlow' | 'continuity';
        description: string;
        suggestedRewrite: {
            shotIndex: number;
            revisedPrompt: string;
        };
    }[];
    shots: ShotMetadata[];
    pairwiseAnalyses: PairwiseAnalysis[];
    sequenceAnalysis: SequenceAnalysis;
    plan?: string;
    videoPrompts?: {
        shotIndex: number;
        videoPrompt: string;
        negativePrompt: string;
    }[];
    chatResponse?: string;
    prompts?: string[];
    script?: string;
};

interface CreativeDirectorSidebarProps {
    node: any;
    nodes: any[];
    edges: any[];
    updateNodeData: (updates: Record<string, any>) => void;
    setNodes: any;
    setEdges: any;
    onClose: () => void;
    isOpen: boolean;
}

function PreviewImage({ url, alt, className }: { url: string | null; alt: string; className?: string }) {
    const resolved = useResolvedImageUrl(url || '');
    return <img src={resolved || url || undefined} alt={alt} className={className} />;
}

export function CreativeDirectorSidebar({
    node,
    nodes,
    edges,
    updateNodeData,
    setNodes,
    setEdges,
    onClose,
    isOpen
}: CreativeDirectorSidebarProps) {
    const { fitBounds } = useReactFlow();
    const [currentStep, setCurrentStep] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(false);
    const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
    const [expandedShotIdx, setExpandedShotIdx] = useState<number | null>(null);
    const [selectedIssues, setSelectedIssues] = useState<Record<string, boolean>>({});
    const [customInstruction, setCustomInstruction] = useState<string>('');

    // Reference Video Style Analysis States
    const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
    const [videoAnalysisError, setVideoAnalysisError] = useState<string | null>(null);
    const [expandedBreakdown, setExpandedBreakdown] = useState<Record<string, boolean>>({
        'Hook Structure (First 3-5s)': true, // Open the first item by default
    });
    const pollIntervalRef = useRef<any>(null);
    const lastProcessedAnalysisRef = useRef<any>(null);
    const [showAddDropdown, setShowAddDropdown] = useState(false);
    const addDropdownRef = useRef<HTMLDivElement>(null);

    // URL Scraping States
    const [scrapeUrl, setScrapeUrl] = useState(node?.data?.scrapeUrl || '');
    const [isScrapingCopy, setIsScrapingCopy] = useState(false);
    const [scrapeError, setScrapeError] = useState<string | null>(null);

    // Asset Variant Inputs
    const [newAssetKey, setNewAssetKey] = useState('');
    const [newAssetVal, setNewAssetVal] = useState('');

    // Re-route legacy refine mode to goal mode
    useEffect(() => {
        if (node?.data?.v2Mode === 'refine') {
            updateNodeData({ v2Mode: 'goal' });
        }
    }, [node?.data?.v2Mode]);

    // Force agentVersion to 'v2' if we are in goal or script mode
    useEffect(() => {
        if (node?.data?.agentVersion === 'v1') {
            console.log('[Sidebar] Upgrading legacy agentVersion from v1 to v2');
            updateNodeData({ agentVersion: 'v2' });
        }
    }, [node?.data?.agentVersion]);

    const handleScrapeCopy = async () => {
        if (!scrapeUrl.trim()) return;
        setIsScrapingCopy(true);
        setScrapeError(null);
        try {
            const res = await fetch('/api/scrape', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: scrapeUrl })
            });
            const data = await res.json();
            if (data.error) {
                throw new Error(data.error);
            }
            if (data.success && data.text) {
                updateNodeData({
                    scrapeUrl: scrapeUrl,
                    scrapedCopy: data.text
                });
                setFeedbackMessage('Website copywriting scraped successfully!');
                setTimeout(() => setFeedbackMessage(null), 3000);
            }
        } catch (err: any) {
            console.error(err);
            setScrapeError(err.message || 'Failed to scrape copy');
            throw err;
        } finally {
            setIsScrapingCopy(false);
        }
    };

    const handleUnifiedInspirationAnalysis = async () => {
        const hasScrape = !!scrapeUrl.trim();
        const hasVideo = !!referenceVideoUrl.trim();
        if (!hasScrape && !hasVideo) return;

        setScrapeError(null);
        setVideoAnalysisError(null);

        const tasks: Promise<any>[] = [];

        if (hasScrape) {
            tasks.push(handleScrapeCopy().catch(err => {
                console.warn('Scraping copy failed during unified analysis:', err);
            }));
        }
        if (hasVideo) {
            tasks.push(analyzeVideoStyle().catch(err => {
                console.warn('Analyzing video style failed during unified analysis:', err);
            }));
        }

        await Promise.all(tasks);
    };

    const addAssetVariant = () => {
        if (!newAssetKey.trim() || !newAssetVal.trim()) return;
        const currentVariants = node.data?.assetVariants || [];
        const updated = [
            ...currentVariants,
            { id: `asset_${Date.now()}`, key: newAssetKey.trim(), value: newAssetVal.trim() }
        ];
        updateNodeData({ assetVariants: updated });
        setNewAssetKey('');
        setNewAssetVal('');
    };

    const removeAssetVariant = (id: string) => {
        const currentVariants = node.data?.assetVariants || [];
        const updated = currentVariants.filter((v: any) => v.id !== id);
        updateNodeData({ assetVariants: updated });
    };

    const spawnKeyframeNodes = (analysisResult: any) => {
        const cx = node.position?.x || 0;
        const cy = node.position?.y || 0;
        
        const videoId = getYoutubeVideoId(referenceVideoUrl);
        
        const keyframeId1 = `keyframe_${Date.now()}_1`;
        const keyframeId2 = `keyframe_${Date.now()}_2`;
        const keyframeId3 = `keyframe_${Date.now()}_3`;
        const keyframeId4 = `keyframe_${Date.now()}_4`;
        const keyframeId5 = `keyframe_${Date.now()}_5`;

        // Stack 5 image references vertically to the left of the Creative Director
        const keyframeNodes = [
            {
                id: keyframeId1,
                type: 'imageNode',
                position: { x: cx - 380, y: cy - 430 },
                style: { width: 300, height: 260 },
                data: {
                    label: 'Keyframe Style A',
                    imageUrl: null,
                    isLoading: true,
                    referenceType: 'PRODUCT_GEOMETRY' // Style reference
                }
            },
            {
                id: keyframeId2,
                type: 'imageNode',
                position: { x: cx - 380, y: cy - 150 },
                style: { width: 300, height: 260 },
                data: {
                    label: 'Keyframe Style B',
                    imageUrl: null,
                    isLoading: true,
                    referenceType: 'PRODUCT_GEOMETRY'
                }
            },
            {
                id: keyframeId3,
                type: 'imageNode',
                position: { x: cx - 380, y: cy + 130 },
                style: { width: 300, height: 260 },
                data: {
                    label: 'Keyframe Style C',
                    imageUrl: null,
                    isLoading: true,
                    referenceType: 'PRODUCT_GEOMETRY'
                }
            },
            {
                id: keyframeId4,
                type: 'imageNode',
                position: { x: cx - 380, y: cy + 410 },
                style: { width: 300, height: 260 },
                data: {
                    label: 'Keyframe Style D',
                    imageUrl: null,
                    isLoading: true,
                    referenceType: 'PRODUCT_GEOMETRY'
                }
            },
            {
                id: keyframeId5,
                type: 'imageNode',
                position: { x: cx - 380, y: cy + 690 },
                style: { width: 300, height: 260 },
                data: {
                    label: 'Keyframe Style E',
                    imageUrl: null,
                    isLoading: true,
                    referenceType: 'PRODUCT_GEOMETRY'
                }
            }
        ];

        const newEdges = keyframeNodes.map((n) => ({
            id: `edge_${n.id}_to_${node.id}`,
            source: n.id,
            target: node.id,
            animated: false,
            style: { stroke: '#22c55e', strokeWidth: 2 } // Green style reference edge
        }));

        // De-duplicate: filter out existing nodes and edges starting with keyframe_
        setNodes((nds: any[]) => {
            const filtered = nds.filter((n) => !n.id?.startsWith?.('keyframe_'));
            return [...filtered, ...keyframeNodes];
        });
        setEdges((eds: any[]) => {
            const filtered = eds.filter((e) => !e.source?.startsWith?.('keyframe_') && !e.target?.startsWith?.('keyframe_'));
            return [...filtered, ...newEdges];
        });

        // De-duplicate selected references map keys
        const updatedRefs: Record<string, string> = {};
        Object.keys(selectedReferences).forEach((key) => {
            if (!key.startsWith('keyframe_')) {
                updatedRefs[key] = selectedReferences[key];
            }
        });
        keyframeNodes.forEach((n) => {
            updatedRefs[n.id] = 'style';
        });
        updateNodeData({ selectedReferences: updatedRefs });

        // If it is a YouTube video, we extract actual screenshots of the video dynamically via API
        if (videoId) {
            // Check if Manus already extracted screenshots and attached them
            if (analysisResult?.screenshotUrls && Array.isArray(analysisResult.screenshotUrls) && analysisResult.screenshotUrls.length >= 5) {
                const [urlA, urlB, urlC, urlD, urlE] = analysisResult.screenshotUrls;
                console.log('[Sidebar] Using screenshots attached directly by Manus:', analysisResult.screenshotUrls);
                
                setNodes((nds: any[]) => nds.map(n => {
                    if (n.id === keyframeId1) return { ...n, data: { ...n.data, imageUrl: urlA, isLoading: false } };
                    if (n.id === keyframeId2) return { ...n, data: { ...n.data, imageUrl: urlB, isLoading: false } };
                    if (n.id === keyframeId3) return { ...n, data: { ...n.data, imageUrl: urlC, isLoading: false } };
                    if (n.id === keyframeId4) return { ...n, data: { ...n.data, imageUrl: urlD, isLoading: false } };
                    if (n.id === keyframeId5) return { ...n, data: { ...n.data, imageUrl: urlE, isLoading: false } };
                    return n;
                }));
                setFeedbackMessage('Restored 5 screenshots from the Manus video analysis!');
                setTimeout(() => setFeedbackMessage(null), 4000);
                return;
            }

            console.log('[Sidebar] Starting extraction of YouTube video frames...');
            
            const keyTimestamps = analysisResult?.key_timestamps || analysisResult?.keyTimestamps || null;
            let apiUrl = `/api/manus/screenshots?videoUrl=${encodeURIComponent(referenceVideoUrl)}&nocache=true`;
            if (Array.isArray(keyTimestamps) && keyTimestamps.length >= 5) {
                apiUrl += `&timestamps=${encodeURIComponent(keyTimestamps.join(','))}`;
            }

            fetch(apiUrl)
                .then(res => {
                    if (!res.ok) throw new Error('Failed to fetch screenshots');
                    return res.json();
                })
                .then(data => {
                    if (data.success && data.frames && data.frames.length >= 5) {
                        const [urlA, urlB, urlC, urlD, urlE] = data.frames;
                        console.log('[Sidebar] Successfully extracted actual YouTube screenshots:', data.frames);
                        
                        setNodes((nds: any[]) => nds.map(n => {
                            if (n.id === keyframeId1) return { ...n, data: { ...n.data, imageUrl: urlA, isLoading: false } };
                            if (n.id === keyframeId2) return { ...n, data: { ...n.data, imageUrl: urlB, isLoading: false } };
                            if (n.id === keyframeId3) return { ...n, data: { ...n.data, imageUrl: urlC, isLoading: false } };
                            if (n.id === keyframeId4) return { ...n, data: { ...n.data, imageUrl: urlD, isLoading: false } };
                            if (n.id === keyframeId5) return { ...n, data: { ...n.data, imageUrl: urlE, isLoading: false } };
                            return n;
                        }));
                    } else {
                        throw new Error('Invalid response data');
                    }
                })
                .catch(err => {
                    console.error('[Sidebar] Error fetching YouTube screenshots, falling back to native frame thumbnails:', err);
                    // Fallback to YouTube's native individual frame thumbnails (different timestamps)
                    setNodes((nds: any[]) => nds.map(n => {
                        if (n.id === keyframeId1) return { ...n, data: { ...n.data, imageUrl: `https://img.youtube.com/vi/${videoId}/hq1.jpg`, isLoading: false } };
                        if (n.id === keyframeId2) return { ...n, data: { ...n.data, imageUrl: `https://img.youtube.com/vi/${videoId}/hq2.jpg`, isLoading: false } };
                        if (n.id === keyframeId3) return { ...n, data: { ...n.data, imageUrl: `https://img.youtube.com/vi/${videoId}/hq3.jpg`, isLoading: false } };
                        if (n.id === keyframeId4) return { ...n, data: { ...n.data, imageUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`, isLoading: false } };
                        if (n.id === keyframeId5) return { ...n, data: { ...n.data, imageUrl: `https://img.youtube.com/vi/${videoId}/hq1.jpg?index=fallback`, isLoading: false } };
                        return n;
                    }));
                });

            setFeedbackMessage('Extracting 5 screenshots from the YouTube video...');
            setTimeout(() => setFeedbackMessage(null), 4000);
            return;
        }

        // Resolve visual aesthetic details to generate actual keyframes
        const visualAesthetic = getAnalysisValue(analysisResult, 'visual_aesthetic', 'visualAesthetic') || 'Cinematic lighting and color grading';

        const prompts = [
            `Cinematic style keyframe. General scene layout. ${visualAesthetic}. Professional product-commercial photography, high-end, clean composition.`,
            `Cinematic style keyframe. Mid-shot character performance. ${visualAesthetic}. Warm commercial color grading, high-end production, professional cinematography.`,
            `Cinematic style keyframe. Close-up detail shot. ${visualAesthetic}. Intimate lighting, beautiful depth of field, premium advertising aesthetic.`,
            `Cinematic style keyframe. Wide-angle environment shot showing atmosphere and mood. ${visualAesthetic}. Editorial commercial style, high fidelity.`,
            `Cinematic style keyframe. Dynamic movement or action shot. ${visualAesthetic}. High shutter speed, premium commercial production.`
        ];

        const runImageGen = async (nodeId: string, promptText: string, label: string) => {
            try {
                const response = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        prompt: promptText,
                        aiModel: 'gemini-3.1-flash-image-preview',
                        provider: 'laozhang',
                        isTextFree: true,
                        isFullPrompt: true
                    })
                });

                if (!response.ok) {
                    throw new Error(`Generation API returned status ${response.status}`);
                }

                const data = await response.json();
                if (data.success && data.base64Images && data.base64Images[0]) {
                    const base64Data = data.base64Images[0];
                    const localUrl = `/generated/keyframe_${Date.now()}_${Math.random().toString(36).substring(7)}.png`;

                    // Cache in IndexedDB
                    await storage.setItem(`image_data_${localUrl}`, base64Data);

                    // Update the canvas node with the cached URL and isLoading: false
                    setNodes((nds: any[]) => nds.map(n => {
                        if (n.id === nodeId) {
                            return {
                                ...n,
                                data: {
                                    ...n.data,
                                    imageUrl: localUrl,
                                    isLoading: false
                                }
                            };
                        }
                        return n;
                    }));
                } else {
                    throw new Error('No base64 image returned from generator');
                }
            } catch (err) {
                console.error(`Failed to generate keyframe style for node ${nodeId}:`, err);
                
                // Fallback to Unsplash images on failure
                let fallbackUrl = 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=600&q=80';
                if (label.includes('B')) {
                    fallbackUrl = 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80';
                } else if (label.includes('C')) {
                    fallbackUrl = 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80';
                } else if (label.includes('D')) {
                    fallbackUrl = 'https://images.unsplash.com/photo-1473163928189-364b2c4e1135?auto=format&fit=crop&w=600&q=80';
                } else if (label.includes('E')) {
                    fallbackUrl = 'https://images.unsplash.com/photo-1504701954957-2390f806e9f4?auto=format&fit=crop&w=600&q=80';
                }

                setNodes((nds: any[]) => nds.map(n => {
                    if (n.id === nodeId) {
                        return {
                            ...n,
                            data: {
                                ...n.data,
                                imageUrl: fallbackUrl,
                                isLoading: false
                            }
                        };
                    }
                    return n;
                }));
            }
        };

        // Fire all 5 in parallel
        Promise.all([
            runImageGen(keyframeId1, prompts[0], 'Keyframe Style A'),
            runImageGen(keyframeId2, prompts[1], 'Keyframe Style B'),
            runImageGen(keyframeId3, prompts[2], 'Keyframe Style C'),
            runImageGen(keyframeId4, prompts[3], 'Keyframe Style D'),
            runImageGen(keyframeId5, prompts[4], 'Keyframe Style E')
        ]).catch(err => {
            console.error('Error during parallel image generation:', err);
        });
        
        setFeedbackMessage('Automatically spawned 5 keyframe nodes on the canvas!');
        setTimeout(() => setFeedbackMessage(null), 4000);
    };

    // Step 5 Builder Settings
    const [imageModel, setImageModel] = useState<'gemini-3-pro-image-preview' | 'gemini-3.1-flash-image-preview' | 'gpt-image-2' | 'fal-flux'>('gemini-3.1-flash-image-preview');
    const [aspectRatio, setAspectRatio] = useState<string>('1:1');
    const [videoModel, setVideoModel] = useState<string>('kling_3.0');

    useEffect(() => {
        return () => {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
            }
        };
    }, []);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (addDropdownRef.current && !addDropdownRef.current.contains(event.target as Node)) {
                setShowAddDropdown(false);
            }
        }
        if (showAddDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showAddDropdown]);

    // Extracting fields from node data
    const agentVersion = node?.data?.agentVersion || 'v2';
    const v2Mode = node?.data?.v2Mode || 'goal';
    const marketingGoal = node?.data?.marketingGoal || '';
    const scriptInput = node?.data?.scriptInput || '';
    const typography = node?.data?.typography || 'none';
    const targetDuration = node?.data?.targetDuration || 'auto';
    const targetShotCount = node?.data?.targetShotCount || 'auto';
    const shotPacing = node?.data?.shotPacing || 'dynamic';
    const selectedReferences = node?.data?.selectedReferences || {}; 
    const referenceVideoUrl = node?.data?.referenceVideoUrl || '';
    const videoAnalysisResult = node?.data?.videoAnalysisResult || null;

    const parsedAnalysisResult = useMemo(() => {
        if (!videoAnalysisResult) return null;
        let res = videoAnalysisResult;
        if (typeof videoAnalysisResult === 'string') {
            let cleanStr = videoAnalysisResult.trim();
            if (cleanStr.startsWith('```')) {
                cleanStr = cleanStr.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '').trim();
            }
            try {
                res = JSON.parse(cleanStr);
            } catch (e) {
                console.error('[Sidebar] Failed to parse videoAnalysisResult string:', e);
                try {
                    const fields = [
                        'hook_structure', 'hookStructure',
                        'pacing_and_rhythm', 'pacingAndRhythm',
                        'visual_aesthetic', 'visualAesthetic',
                        'psychology_and_persuasion', 'psychologyAndPersuasion',
                        'text_and_typography', 'textAndTypography',
                        'voiceover_tone', 'voiceoverTone',
                        'cta_execution', 'ctaExecution',
                        'replication_instructions', 'replicationInstructions'
                    ];
                    const obj: any = {};
                    fields.forEach(f => {
                        const regex = new RegExp(`"${f}"\\s*:\\s*"([^"]+)"`);
                        const match = cleanStr.match(regex);
                        if (match) {
                            obj[f] = match[1];
                        }
                    });
                    if (Object.keys(obj).length > 0) return obj;
                } catch (regexErr) {
                    console.error('[Sidebar] Regex extraction failed:', regexErr);
                }
                return { errorRawText: videoAnalysisResult };
            }
        }

        // Unwrap nested value structures if they are wrapped
        if (res && typeof res === 'object') {
            if (res.value && typeof res.value === 'object') {
                res = res.value;
            } else if (res.structured_output_result && typeof res.structured_output_result === 'object') {
                const inner = res.structured_output_result;
                if (inner.value && typeof inner.value === 'object') {
                    res = inner.value;
                } else {
                    res = inner;
                }
            }
        }
        return res;
    }, [videoAnalysisResult]);

    const estimatedDuration = useMemo(() => {
        // Prioritize parsing duration from reference video analysis pacing report
        if (parsedAnalysisResult) {
            const pacingText = getAnalysisValue(parsedAnalysisResult, 'pacing_and_rhythm', 'pacingAndRhythm');
            if (pacingText) {
                const parsedRefDur = parseTotalDurationFromText(pacingText);
                if (parsedRefDur) {
                    return parsedRefDur;
                }
            }
        }

        if (v2Mode === 'goal') {
            const parsed = parseDurationFromText(marketingGoal);
            return parsed || 30;
        }
        if (!scriptInput || !scriptInput.trim()) return null;
        const wordsCount = scriptInput.trim().split(/\s+/).filter(Boolean).length;
        return Math.max(15, Math.ceil((wordsCount / 140) * 60));
    }, [v2Mode, marketingGoal, scriptInput, parsedAnalysisResult]);

    const estimatedShots = useMemo(() => {
        const activeDuration = targetDuration === 'auto' ? (estimatedDuration || 30) : parseInt(targetDuration, 10);
        const avgShotDuration = 
            shotPacing === 'fast' ? 2.5 : 
            shotPacing === 'cinematic' ? 6.5 : 
            shotPacing === 'standard' ? 4.0 : 3.5;
        let count = Math.round(activeDuration / avgShotDuration);
        return Math.max(4, Math.min(25, count));
    }, [targetDuration, estimatedDuration, shotPacing]);

    const hasVideoAnalysis = useMemo(() => {
        if (!parsedAnalysisResult || typeof parsedAnalysisResult !== 'object') return false;
        return !!(parsedAnalysisResult.hook_structure || parsedAnalysisResult.hookStructure);
    }, [parsedAnalysisResult]);

    const rawAnalysis = node?.data?.analysis || null;
    const cache = node?.data?.cache || {};

    const analysis: CreativeDirectorOutput | null = useMemo(() => {
        if (!rawAnalysis || !rawAnalysis.scores || !Array.isArray(rawAnalysis.shots)) return null;
        return {
            ...rawAnalysis,
            issues: rawAnalysis.issues || [],
            pairwiseAnalyses: rawAnalysis.pairwiseAnalyses || [],
            shots: rawAnalysis.shots || []
        };
    }, [rawAnalysis]);

    // Find outgoing connected textIteratorNode
    const outgoingEdges = edges.filter((e) => e.source === node?.id);
    const incomingEdges = edges.filter((e) => e.target === node?.id);
    
    const iteratorEdge = outgoingEdges.find((e) => {
        const targetNode = nodes.find((n) => n.id === e.target);
        return targetNode?.type === 'textIteratorNode';
    });
    const connectedNode = iteratorEdge ? nodes.find((n) => n.id === iteratorEdge.target) : null;
    const connectedItems = ((connectedNode?.data as any)?.items || []) as any[];
    const promptsToAnalyze = connectedItems.map((item: any) => item.text).filter(Boolean);

    const connectedImageIds = useMemo(() => {
        const ids: string[] = [];
        incomingEdges.forEach((e) => {
            const sourceNode = nodes.find((n) => n.id === e.source);
            if (!sourceNode) return;

            if (sourceNode.type === 'groupNode' || sourceNode.type === 'group') {
                const children = nodes.filter((n) => 
                    n.parentId === sourceNode.id && 
                    (n.type === 'imageNode' || 
                     n.type === 'image' || 
                     n.type === 'generationNode' || 
                     n.data?.imageUrl || 
                     n.data?.resultUrl)
                );
                children.forEach((c) => {
                    if (!ids.includes(c.id)) ids.push(c.id);
                });
            } else if (
                sourceNode.type === 'imageNode' || 
                sourceNode.type === 'image' || 
                sourceNode.type === 'generationNode' || 
                sourceNode.data?.imageUrl || 
                sourceNode.data?.resultUrl
            ) {
                if (!ids.includes(sourceNode.id)) ids.push(sourceNode.id);
            }
        });
        return ids;
    }, [incomingEdges, nodes]);

    const getImageUrlAndLabel = useCallback((n: any) => {
        if (n.type === 'imageNode' || n.type === 'image' || (!n.type && n.data?.imageUrl)) {
            return {
                imageUrl: n.data?.imageUrl || null,
                label: n.data?.label || 'Image Node'
            };
        } else if (n.type === 'generationNode' || n.data?.resultUrl) {
            const selectedIndex = n.data?.selectedIndex ?? 0;
            const displayUrl = (n.data?.generatedImages && n.data?.generatedImages.length > 0)
                ? n.data?.generatedImages[Math.min(selectedIndex, n.data?.generatedImages.length - 1)]
                : n.data?.resultUrl;
            return {
                imageUrl: displayUrl || null,
                label: n.data?.label || `Generated Image (${n.id.substring(5, 10)})`
            };
        }
        return { imageUrl: null, label: '' };
    }, []);

    const availableImageNodes = useMemo(() => {
        return nodes.filter((n) => {
            if (n.type === 'imageNode' || n.type === 'image') return true;
            if (n.type === 'generationNode') {
                const hasImages = n.data?.resultUrl || (n.data?.generatedImages && n.data?.generatedImages.length > 0);
                return !!hasImages;
            }
            if (n.data?.imageUrl || n.data?.resultUrl) return true;
            return false;
        });
    }, [nodes]);

    const activeReferenceNodes = useMemo(() => {
        return availableImageNodes.filter(imgNode => 
            connectedImageIds.includes(imgNode.id) || 
            (selectedReferences[imgNode.id] && selectedReferences[imgNode.id] !== 'none')
        );
    }, [availableImageNodes, connectedImageIds, selectedReferences]);

    const candidateNodes = useMemo(() => {
        return availableImageNodes.filter(imgNode => !activeReferenceNodes.some(a => a.id === imgNode.id));
    }, [availableImageNodes, activeReferenceNodes]);


    // Auto-update references selection if new image nodes are connected
    useEffect(() => {
        if (connectedImageIds.length > 0) {
            let updated = false;
            const nextRefs = { ...selectedReferences };
            connectedImageIds.forEach((imgId) => {
                if (nextRefs[imgId] === undefined) {
                    const imgNode = nodes.find((n) => n.id === imgId);
                    const refType = imgNode?.data?.referenceType;
                    if (refType === 'CHARACTER_REFERENCE') {
                        nextRefs[imgId] = 'character';
                    } else if (refType === 'BRAND_STYLE') {
                        nextRefs[imgId] = 'logo';
                    } else if (refType === 'PRODUCT_GEOMETRY') {
                        nextRefs[imgId] = 'style';
                    } else {
                        nextRefs[imgId] = 'character';
                    }
                    updated = true;
                }
            });
            if (updated) {
                updateNodeData({ selectedReferences: nextRefs });
            }
        }
    }, [connectedImageIds, nodes]);

    // Initialize issue checkboxes
    useEffect(() => {
        if (analysis && analysis.issues) {
            const issueIds = analysis.issues.map((i) => i.id);
            const currentKeys = Object.keys(selectedIssues);
            const hasChanged = 
                issueIds.length !== currentKeys.length || 
                issueIds.some(id => !selectedIssues.hasOwnProperty(id));
                
            if (hasChanged) {
                const initialMap: Record<string, boolean> = {};
                analysis.issues.forEach((issue) => {
                    initialMap[issue.id] = true;
                });
                setSelectedIssues(initialMap);
            }
        }
    }, [analysis?.issues, selectedIssues]);

    // Automatically align pacing & duration when a new reference video analysis completes
    useEffect(() => {
        if (!videoAnalysisResult) {
            lastProcessedAnalysisRef.current = null;
            return;
        }
        if (videoAnalysisResult === lastProcessedAnalysisRef.current) {
            return;
        }
        lastProcessedAnalysisRef.current = videoAnalysisResult;

        if (!parsedAnalysisResult) return;
        const pacingText = getAnalysisValue(parsedAnalysisResult, 'pacing_and_rhythm', 'pacingAndRhythm');
        if (!pacingText) return;

        const updates: Record<string, any> = {};
        const parsedPacing = parsePacingFromText(pacingText);
        if (parsedPacing) {
            updates.shotPacing = parsedPacing;
        }
        updates.targetDuration = 'auto'; // Reset to auto to show the parsed duration

        updateNodeData(updates);
    }, [videoAnalysisResult, parsedAnalysisResult, updateNodeData]);

    const isRunDisabled = useMemo(() => {
        if (isLoading) return true;
        if (agentVersion === 'v1') {
            return promptsToAnalyze.length === 0;
        }
        if (v2Mode === 'refine') {
            return promptsToAnalyze.length === 0;
        }
        if (v2Mode === 'goal') {
            return !marketingGoal.trim();
        }
        if (v2Mode === 'script') {
            return !scriptInput.trim();
        }
        return false;
    }, [isLoading, agentVersion, v2Mode, promptsToAnalyze.length, marketingGoal, scriptInput]);

    const callGeminiDirect = async (systemPrompt: string, userMessage: string): Promise<string> => {
        const geminiKey = "AIzaSyBFV_QaVNObvvFNLT_L3P5-nex7JhzjXz8";
        const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
        let lastErr: any = null;

        for (const model of models) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
                        systemInstruction: { parts: [{ text: systemPrompt }] },
                        generationConfig: {
                            responseMimeType: 'application/json',
                            thinkingConfig: { thinkingBudget: 0 }
                        }
                    })
                });

                if (!response.ok) {
                    const errText = await response.text();
                    throw new Error(`Status ${response.status}: ${errText}`);
                }

                const dataRes = await response.json();
                let text = dataRes.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
                text = text.trim();
                if (text.startsWith("```")) {
                    text = text.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
                }
                return text;
            } catch (err: any) {
                console.warn(`[Sidebar] callGeminiDirect with model ${model} failed:`, err);
                lastErr = err;
            }
        }
        throw lastErr || new Error("All direct Gemini models failed.");
    };

    const analyzeVideoStyle = (): Promise<void> => {
        return new Promise<void>(async (resolve, reject) => {
            if (!referenceVideoUrl.trim()) {
                resolve();
                return;
            }
            setIsAnalyzingVideo(true);
            setVideoAnalysisError(null);

            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
            }

            try {
                const res = await fetch('/api/manus/analyze', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ videoUrl: referenceVideoUrl })
                });
                if (!res.ok) {
                    const errData = await res.json();
                    throw new Error(errData.error || 'Failed to create style analysis task');
                }
                const { taskId } = await res.json();
                if (!taskId) {
                    throw new Error('No task ID returned from analyzer');
                }

                let attempts = 0;
                const maxAttempts = 150;

                pollIntervalRef.current = setInterval(async () => {
                    try {
                        attempts++;
                        if (attempts > maxAttempts) {
                            if (pollIntervalRef.current) {
                                clearInterval(pollIntervalRef.current);
                                pollIntervalRef.current = null;
                            }
                            setIsAnalyzingVideo(false);
                            setVideoAnalysisError('Analysis timed out. Please try again.');
                            reject(new Error('Analysis timed out. Please try again.'));
                            return;
                        }

                        const pollRes = await fetch(`/api/manus/analyze?task_id=${taskId}`);
                        if (!pollRes.ok) {
                            if (pollRes.status >= 500) return;
                            const errData = await pollRes.json();
                            throw new Error(errData.error || 'Polling failed');
                        }
                        const pollData = await pollRes.json();

                        if (pollData.status === 'completed' && pollData.result) {
                            if (pollIntervalRef.current) {
                                clearInterval(pollIntervalRef.current);
                                pollIntervalRef.current = null;
                            }
                            updateNodeData({ videoAnalysisResult: pollData.result });
                            setIsAnalyzingVideo(false);
                            spawnKeyframeNodes(pollData.result);
                            resolve();
                        } else if (pollData.status === 'failed') {
                            if (pollIntervalRef.current) {
                                clearInterval(pollIntervalRef.current);
                                pollIntervalRef.current = null;
                            }
                            setIsAnalyzingVideo(false);
                            setVideoAnalysisError(pollData.error || 'Manus task execution failed');
                            reject(new Error(pollData.error || 'Manus task execution failed'));
                        }
                    } catch (pollErr: any) {
                        console.error('[Sidebar] Error during video analysis polling:', pollErr);
                    }
                }, 4000);
            } catch (err: any) {
                console.error('[Sidebar] Video analysis failed:', err);
                setVideoAnalysisError(err.message || 'Failed to start style analysis');
                setIsAnalyzingVideo(false);
                reject(err);
            }
        });
    };

    const handleAnalyze = async (instructionOverride?: string) => {
        setIsLoading(true);
        setFeedbackMessage(null);

        const activeInstruction = typeof instructionOverride === 'string' ? instructionOverride : customInstruction;

        if (agentVersion === 'v1' && promptsToAnalyze.length === 0) {
            setIsLoading(false);
            setFeedbackMessage('Please connect a Text Iterator Node with items to analyze.');
            return;
        }
        if (agentVersion === 'v2' && v2Mode === 'refine' && promptsToAnalyze.length === 0) {
            setIsLoading(false);
            setFeedbackMessage('Please connect a Text Iterator Node with items to refine.');
            return;
        }

        let finalResult: CreativeDirectorOutput | null = null;
        let currentCache = { ...cache };

        if (agentVersion === 'v2') {
            try {
                const referenceImages = availableImageNodes
                    .filter((n) => 
                        selectedReferences[n.id] === 'character' || 
                        selectedReferences[n.id] === 'logo' ||
                        selectedReferences[n.id] === 'style'
                    )
                    .map((n) => {
                        const { imageUrl, label } = getImageUrlAndLabel(n);
                        return {
                            id: n.id,
                            imageUrl: imageUrl,
                            label: label,
                            referenceType: selectedReferences[n.id] as 'character' | 'logo' | 'style'
                        };
                    })
                    .filter((ref) => ref.imageUrl);

                const res = await fetch('/api/story-analyzer', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        agentVersion: 'v2',
                        mode: v2Mode,
                        goal: v2Mode === 'goal' ? marketingGoal : undefined,
                        script: v2Mode === 'script' ? scriptInput : undefined,
                        typography: typography,
                        referenceImages: referenceImages,
                        prompts: promptsToAnalyze,
                        items: connectedItems || [],
                        cache: cache,
                        customInstruction: activeInstruction || undefined,
                        targetDuration: targetDuration,
                        targetShotCount: targetShotCount,
                        shotPacing: shotPacing,
                        videoAnalysisResult: hasVideoAnalysis ? videoAnalysisResult : undefined,
                        scrapedCopy: node.data?.scrapedCopy || undefined,
                        characterDemographics: node.data?.characterDemographics || undefined,
                        assetVariants: node.data?.assetVariants || undefined
                    })
                });

                if (!res.ok) {
                    let errMsg = 'Server analysis failed';
                    try {
                        const errData = await res.json();
                        errMsg = errData.error || errData.message || errMsg;
                    } catch (e) {}
                    throw new Error(errMsg);
                }
                finalResult = await res.json();
            } catch (serverErr: any) {
                console.error(serverErr);
                setFeedbackMessage('V2 Agent execution failed: ' + (serverErr.message || 'Server error'));
                setIsLoading(false);
                return;
            }
        } else {
            // Legacy V1 Flow
            try {
                const res = await fetch('/api/story-analyzer', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        prompts: promptsToAnalyze,
                        cache: cache,
                        customInstruction: activeInstruction || undefined
                    })
                });

                if (!res.ok) {
                    let errMsg = 'Server analysis failed';
                    try {
                        const errData = await res.json();
                        errMsg = errData.error || errData.message || errMsg;
                    } catch (e) {}
                    throw new Error(errMsg);
                }
                finalResult = await res.json();
            } catch (serverErr: any) {
                console.error(serverErr);
                setFeedbackMessage('Analysis failed: ' + (serverErr.message || 'Server error'));
                setIsLoading(false);
                return;
            }
        }

        if (finalResult) {
            const updatedCache = (finalResult as any).cache || currentCache;
            const cleanResult = { ...finalResult };
            delete (cleanResult as any).cache;

            // Update Director Node
            updateNodeData({
                analysis: cleanResult,
                cache: updatedCache,
                characterDemographics: (cleanResult as any).characterDemographics || node.data?.characterDemographics || '',
                assetVariants: (cleanResult as any).assetVariants || node.data?.assetVariants || []
            });

            // Automatically apply V2 prompts to connected Text Iterator Node
            if (agentVersion === 'v2' && cleanResult.prompts && cleanResult.prompts.length > 0 && connectedNode) {
                const updatedItems = cleanResult.prompts.map((p: any, idx: number) => ({
                    id: `item-${idx}-${Date.now()}`,
                    text: p,
                    checked: true,
                    status: 'idle' as const
                }));

                setNodes((nds: any[]) =>
                    nds.map((n) => {
                        if (n.id === connectedNode.id) {
                            return { ...n, data: { ...n.data, items: updatedItems } };
                        }
                        return n;
                    })
                );
            }
            setCustomInstruction('');
            setFeedbackMessage('Director plan generated successfully!');
            setTimeout(() => setFeedbackMessage(null), 3000);
            
            // Advance to Plan Step
            setCurrentStep(3);
        }
        setIsLoading(false);
    };

    const handleApplyFixes = () => {
        if (!analysis || !connectedNode) return;

        const updatedPrompts = [...promptsToAnalyze];
        let fixesApplied = 0;

        analysis.issues.forEach((issue) => {
            if (selectedIssues[issue.id] && issue.suggestedRewrite) {
                const { shotIndex, revisedPrompt } = issue.suggestedRewrite;
                if (shotIndex >= 0 && shotIndex < updatedPrompts.length) {
                    updatedPrompts[shotIndex] = revisedPrompt;
                    fixesApplied++;
                }
            }
        });

        if (fixesApplied === 0) {
            setFeedbackMessage('No rewrites selected to apply.');
            return;
        }

        const updatedItems = connectedItems.map((item, idx) => {
            if (idx < updatedPrompts.length) {
                return {
                    ...item,
                    id: `item-${idx}-${Date.now()}`,
                    text: updatedPrompts[idx],
                    status: 'idle' as const
                };
            }
            return item;
        });

        setNodes((nds: any[]) =>
            nds.map((n) => {
                if (n.id === connectedNode.id) {
                    return { ...n, data: { ...n.data, items: updatedItems } };
                }
                return n;
            })
        );

        const cleanAnalysis = {
            ...analysis,
            scores: { cinematography: 100, editFlow: 100, continuity: 100 },
            issues: []
        };

        updateNodeData({ analysis: cleanAnalysis });
        setFeedbackMessage(`Successfully applied ${fixesApplied} prompt rewrites!`);
        setTimeout(() => setFeedbackMessage(null), 3000);
    };

    const handleApplyPlanToIterator = () => {
        if (!analysis || !analysis.prompts || analysis.prompts.length === 0 || !connectedNode) return;

        const updatedItems = analysis.prompts.map((p, idx) => ({
            id: `item-${idx}-${Date.now()}`,
            text: p,
            checked: true,
            status: 'idle' as const
        }));

        setNodes((nds: any[]) =>
            nds.map((n) => {
                if (n.id === connectedNode.id) {
                    return { ...n, data: { ...n.data, items: updatedItems } };
                }
                return n;
            })
        );

        setFeedbackMessage(`Successfully applied ${updatedItems.length} prompts to the Text Iterator!`);
        setTimeout(() => setFeedbackMessage(null), 3000);
    };

    const handleBuildPipeline = () => {
        if (!analysis) {
            setFeedbackMessage("Please run the Creative Director analysis first to generate shot prompts.");
            setCurrentStep(3);
            return;
        }

        const prompts = analysis.prompts || [];
        if (prompts.length === 0) {
            setFeedbackMessage("No prompts found in the Director's Plan. Please generate or re-run the plan.");
            setCurrentStep(3);
            return;
        }

        const x0 = node.position.x;
        const y0 = node.position.y;

        // 1. Find or create Text Iterator Node
        const connectedIteratorEdge = edges.find(e => e.source === node.id && nodes.find(n => n.id === e.target)?.type === 'textIteratorNode');
        let iteratorNode = connectedIteratorEdge ? nodes.find(n => n.id === connectedIteratorEdge.target) : null;
        const iteratorNodeId = iteratorNode ? iteratorNode.id : `iterator_${Date.now()}`;

        const updatedItems = prompts.map((p, idx) => ({
            id: `item-${idx}-${Date.now()}`,
            text: p,
            checked: true,
            status: 'idle' as const
        }));

        if (iteratorNode) {
            setNodes((nds: any[]) => nds.map(n => n.id === iteratorNodeId ? {
                ...n,
                data: { ...n.data, items: updatedItems }
            } : n));
        } else {
            iteratorNode = {
                id: iteratorNodeId,
                type: 'textIteratorNode',
                position: { x: x0 + 380 + 100, y: y0 },
                style: { width: 380, height: 450 },
                data: { items: updatedItems }
            };
            setNodes((nds: any[]) => nds.concat(iteratorNode));
            
            const newEdge = {
                id: `edge_${node.id}_to_${iteratorNodeId}`,
                source: node.id,
                target: iteratorNodeId,
                animated: false,
                style: { stroke: '#c084fc', strokeWidth: 2 }
            };
            setEdges((eds: any[]) => eds.concat(newEdge));
        }

        // 2. Find or create Generation Node
        const connectedGenEdge = edges.find(e => e.source === iteratorNodeId && nodes.find(n => n.id === e.target)?.type === 'generationNode');
        let genNode = connectedGenEdge ? nodes.find(n => n.id === connectedGenEdge.target) : null;
        const genNodeId = genNode ? genNode.id : `gen_${Date.now()}`;

        const selectedRefs = selectedReferences;
        const refImageNodes = availableImageNodes.filter(n => 
            selectedRefs[n.id] === 'character' || 
            selectedRefs[n.id] === 'logo' ||
            selectedRefs[n.id] === 'style'
        );

        const imageInputs = refImageNodes.map((imgNode, idx) => {
            const refType = selectedRefs[imgNode.id];
            let label = 'Image Reference';
            if (refType === 'character') {
                label = 'Character Reference';
            } else if (refType === 'logo') {
                label = 'Brand Style';
            } else if (refType === 'style') {
                label = 'Style Reference';
            }
            return {
                id: `image-${idx}`,
                label
            };
        });

        const genNodeData = {
            aiModel: imageModel,
            isLoading: false,
            resultUrl: null,
            imageInputCount: refImageNodes.length,
            imageInputs: imageInputs,
            generatedImages: [],
            resolution: '4K',
            aspectRatio: aspectRatio,
            isTextFree: false,
            mode: 'LIFESTYLE'
        };

        if (genNode) {
            setNodes((nds: any[]) => nds.map(n => n.id === genNodeId ? {
                ...n,
                data: { ...n.data, ...genNodeData }
            } : n));
        } else {
            genNode = {
                id: genNodeId,
                type: 'generationNode',
                position: { x: x0 + 380 + 100 + 380 + 100, y: y0 },
                style: { width: 350, height: 520 },
                data: genNodeData
            };
            setNodes((nds: any[]) => nds.concat(genNode));

            const newEdge = {
                id: `edge_${iteratorNodeId}_to_${genNodeId}`,
                source: iteratorNodeId,
                target: genNodeId,
                targetHandle: 'prompt',
                animated: false,
                style: { stroke: '#c084fc', strokeWidth: 2 }
            };
            setEdges((eds: any[]) => eds.concat(newEdge));
        }

        // 3. Auto-wire Reference Images -> Generation Node
        setEdges((eds: any[]) => eds.filter(e => !(e.target === genNodeId && e.targetHandle?.startsWith('image-'))));

        const imageEdges = refImageNodes.map((imgNode, idx) => ({
            id: `edge_${imgNode.id}_to_${genNodeId}_image_${idx}`,
            source: imgNode.id,
            sourceHandle: imgNode.type === 'generationNode' ? 'result' : undefined,
            target: genNodeId,
            targetHandle: `image-${idx}`,
            animated: false,
            style: { stroke: '#4ade80', strokeWidth: 2 }
        }));
        if (imageEdges.length > 0) {
            setEdges((eds: any[]) => eds.concat(imageEdges));
        }

        // 4. Delete existing animation nodes connected from this Generation Node
        const oldAnimEdges = edges.filter(e => e.source === genNodeId && e.sourceHandle === 'result');
        const oldAnimNodeIds = oldAnimEdges.map(e => e.target);
        
        setNodes((nds: any[]) => nds.filter(n => !oldAnimNodeIds.includes(n.id)));
        setEdges((eds: any[]) => eds.filter(e => !oldAnimNodeIds.includes(e.target) && e.source !== genNodeId));

        // 5. Spawn new Animation Nodes (one per shot)
        const animNodes: any[] = [];
        const animEdges: any[] = [];
        const videoPrompts = analysis.videoPrompts || [];

        prompts.forEach((prompt, idx) => {
            const vp = videoPrompts.find(v => v.shotIndex === idx) || { videoPrompt: '', negativePrompt: '' };
            const animNodeId = `anim_${Date.now()}_${idx}`;

            const animNode = {
                id: animNodeId,
                type: 'animationPromptGeneratorNode',
                position: { x: x0 + 380 + 100 + 380 + 100 + 350 + 100, y: y0 + idx * 520 },
                style: { width: 350, height: 480 },
                data: {
                    targetModel: videoModel,
                    animationPrompt: vp.videoPrompt,
                    negativePrompt: vp.negativePrompt || '',
                    firstFrameDescription: prompt,
                    lastFrameDescription: ''
                }
            };
            animNodes.push(animNode);

            const animEdge = {
                id: `edge_${genNodeId}_to_${animNodeId}`,
                source: genNodeId,
                sourceHandle: 'result',
                target: animNodeId,
                targetHandle: 'generation',
                animated: false,
                style: { stroke: '#4ade80', strokeWidth: 2 }
            };
            animEdges.push(animEdge);
        });

        setNodes((nds: any[]) => nds.concat(animNodes));
        setEdges((eds: any[]) => eds.concat(animEdges));

        // 6. Smooth Pan and Zoom using fitBounds
        const minX = x0;
        const minY = y0;
        const maxX = x0 + 380 + 100 + 380 + 100 + 350 + 100 + 350;
        const maxY = y0 + prompts.length * 520;

        setTimeout(() => {
            fitBounds({
                x: minX - 100,
                y: minY - 100,
                width: maxX - minX + 200,
                height: Math.max(520, maxY - minY) + 200
            }, { duration: 1000 });
        }, 100);

        setFeedbackMessage("Successfully built the canvas pipeline! Panning viewport...");
        setTimeout(() => setFeedbackMessage(null), 3000);
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-emerald-400 border-emerald-900/50 bg-emerald-950/20';
        if (score >= 50) return 'text-amber-400 border-amber-900/50 bg-amber-950/20';
        return 'text-red-400 border-red-900/50 bg-red-950/20';
    };

    const getShotSizeColor = (size: string) => {
        const s = (size || '').toUpperCase();
        if (s.includes('CU') || s.includes('ECU')) return 'bg-purple-900/50 border-purple-700/60 text-purple-300';
        if (s.includes('MS') || s.includes('MCU') || s.includes('MW')) return 'bg-blue-900/50 border-blue-700/60 text-blue-300';
        return 'bg-emerald-900/50 border-emerald-700/60 text-emerald-300';
    };

    const steps = [
        { id: 1, label: 'Inspiration & Context' },
        { id: 2, label: 'Goal & Smart Assets' },
        { id: 3, label: 'AI Scriptwriter' },
        { id: 4, label: "Director's Cut" },
        { id: 5, label: 'Pipeline Builder' }
    ];

    if (!isOpen || !node) return null;

    return (
        <div className="h-full w-[550px] bg-[#1C1C1E] border-r border-[#2C2C2E] transition-all duration-300 flex flex-col z-[100] relative select-none">
            {/* Header */}
            <div className="px-5 py-4 flex items-center justify-between border-b border-[#2C2C2E] bg-[#1a1a1c]">
                <div className="flex items-center gap-2.5">
                    <Brain className="w-5 h-5 text-amber-500 animate-pulse" />
                    <div>
                        <span className="text-sm font-bold text-gray-200 tracking-wide">Creative Director Agent</span>
                        <div className="text-[10px] text-gray-500 font-medium">Step {currentStep} of 5: {steps[currentStep - 1].label}</div>
                    </div>
                </div>
                <button 
                    onClick={onClose}
                    className="p-1.5 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-400 hover:text-white"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Stepper Progress Bar */}
            <div className="px-4 py-3 border-b border-[#2C2C2E] bg-[#141415] flex justify-between items-center gap-1.5">
                {steps.map((s, idx) => (
                    <React.Fragment key={s.id}>
                        <button
                            onClick={() => setCurrentStep(s.id)}
                            title={s.label}
                            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-all text-xs font-semibold ${
                                currentStep === s.id
                                    ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-sm'
                                    : currentStep > s.id
                                    ? 'text-emerald-400 bg-emerald-950/10 border border-emerald-900/30'
                                    : 'text-gray-500 border border-transparent hover:text-gray-300'
                            }`}
                        >
                            <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[10px] font-bold">
                                {currentStep > s.id ? <Check className="w-2.5 h-2.5" /> : s.id}
                            </span>
                            {currentStep === s.id && (
                                <span className="text-[9px] uppercase tracking-wider font-bold animate-in fade-in slide-in-from-left-1 duration-200">{s.label}</span>
                            )}
                        </button>
                        {idx < steps.length - 1 && (
                            <div className={`h-px flex-1 ${currentStep > s.id ? 'bg-emerald-950/50' : 'bg-[#2C2C2E]'}`} />
                        )}
                    </React.Fragment>
                ))}
            </div>

            {/* Content Container */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                
                {/* STEP 1: INSPIRATION & CONTEXT */}
                {currentStep === 1 && (
                    <div className="space-y-5 font-sans text-xs">
                        {/* Website URL Scraper */}
                        <div className="space-y-2 pb-4 border-b border-[#2C2C2E]/60">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Website URL Scraper</label>
                            <input
                                type="text"
                                value={scrapeUrl}
                                onChange={(e) => {
                                    setScrapeUrl(e.target.value);
                                    updateNodeData({ scrapeUrl: e.target.value });
                                }}
                                placeholder="https://example-brand.com..."
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 font-sans"
                            />
                            {scrapeError && (
                                <p className="text-[10px] text-red-400 mt-1">{scrapeError}</p>
                            )}
                            {node.data?.scrapedCopy && (
                                <div className="space-y-1.5 mt-2">
                                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Scraped Copy Preview</span>
                                    <div className="bg-black/40 border border-[#2C2C2E] p-3 rounded-lg max-h-[120px] overflow-y-auto custom-scrollbar font-mono text-[10px] text-gray-400 whitespace-pre-wrap leading-relaxed">
                                        {node.data.scrapedCopy}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Reference Video */}
                        <div className="space-y-3 pb-4 border-b border-[#2C2C2E]/60">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Reference Video URL</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={referenceVideoUrl}
                                    onChange={(e) => updateNodeData({ referenceVideoUrl: e.target.value })}
                                    placeholder="https://www.youtube.com/watch?v=..."
                                    className="flex-1 bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 font-sans"
                                />
                                {videoAnalysisResult && (
                                    <button
                                        onClick={() => updateNodeData({ videoAnalysisResult: null })}
                                        className="p-2 bg-red-950/20 border border-red-900/40 hover:bg-red-900/30 text-red-400 rounded-lg transition-colors cursor-pointer"
                                        title="Clear Analysis"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                            {videoAnalysisError && (
                                <div className="p-3 bg-red-950/20 border border-red-900/40 rounded-lg text-xs text-red-400 flex items-start gap-2 leading-relaxed">
                                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                                    <span>{videoAnalysisError}</span>
                                </div>
                            )}

                            {hasVideoAnalysis && (
                                <div className="space-y-3 pt-2">
                                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">Extracted Style & Psychology</span>
                                    <div className="grid grid-cols-1 gap-2.5">
                                        {[
                                            { title: 'Hook Structure (First 3-5s)', text: getAnalysisValue(parsedAnalysisResult, 'hook_structure', 'hookStructure') },
                                            { title: 'Pacing & Rhythm', text: getAnalysisValue(parsedAnalysisResult, 'pacing_and_rhythm', 'pacingAndRhythm') },
                                            { title: 'Visual Aesthetic', text: getAnalysisValue(parsedAnalysisResult, 'visual_aesthetic', 'visualAesthetic') },
                                            { title: 'Psychology & Persuasion', text: getAnalysisValue(parsedAnalysisResult, 'psychology_and_persuasion', 'psychologyAndPersuasion') },
                                            { title: 'Text & Typography', text: getAnalysisValue(parsedAnalysisResult, 'text_and_typography', 'textAndTypography') },
                                            { title: 'Voiceover Tone', text: getAnalysisValue(parsedAnalysisResult, 'voiceover_tone', 'voiceoverTone') },
                                            { title: 'CTA Execution', text: getAnalysisValue(parsedAnalysisResult, 'cta_execution', 'ctaExecution') }
                                        ].map((card, idx) => {
                                            const isExpanded = !!expandedBreakdown[card.title];
                                            return (
                                                <div key={idx} className="bg-black/20 border border-[#2C2C2E] hover:border-amber-500/20 rounded-lg transition-all">
                                                    <button
                                                        onClick={() => setExpandedBreakdown(prev => ({ ...prev, [card.title]: !prev[card.title] }))}
                                                        className="w-full flex items-center justify-between p-2.5 text-left focus:outline-none cursor-pointer"
                                                    >
                                                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">{card.title}</span>
                                                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-amber-400/80" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
                                                    </button>
                                                    {isExpanded && (
                                                        <div className="px-2.5 pb-2.5 border-t border-[#2C2C2E]/40 pt-2 animate-in fade-in slide-in-from-top-1 duration-150 text-gray-300 leading-relaxed font-sans">
                                                            {card.text || 'No analysis data.'}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Visual Consistency References */}
                        <div className="space-y-3">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Visual Consistency Reference Images</label>
                            {availableImageNodes.length === 0 ? (
                                <div className="text-gray-500 text-xs italic bg-black/15 border border-dashed border-[#2C2C2E] p-4 rounded-lg text-center">
                                    No images found on the canvas. Add Image or Generation nodes to select references.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {activeReferenceNodes.length === 0 ? (
                                        <div className="text-gray-500 text-[11px] italic bg-black/15 border border-dashed border-[#2C2C2E] p-3.5 rounded-lg text-center">
                                            No reference images added yet. Click "+ Add Image" below to select from canvas.
                                        </div>
                                    ) : (
                                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                                            {activeReferenceNodes.map((imgNode) => {
                                                const { imageUrl, label } = getImageUrlAndLabel(imgNode);
                                                return (
                                                    <div key={imgNode.id} className="flex items-center gap-3 bg-black/20 border border-amber-500/20 rounded-lg p-2 animate-in fade-in duration-150">
                                                        <div className="w-10 h-10 rounded bg-[#1C1C1E] overflow-hidden border border-[#2C2C2E] flex-shrink-0 flex items-center justify-center">
                                                            {imageUrl ? <PreviewImage url={imageUrl} alt={label} className="w-full h-full object-cover" /> : <span className="text-[9px] text-gray-600 font-semibold">Empty</span>}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-xs font-bold text-gray-200 truncate">{label}</div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <select
                                                                value={selectedReferences[imgNode.id] || 'character'}
                                                                onChange={(e) => {
                                                                    const newVal = e.target.value;
                                                                    updateNodeData({ selectedReferences: { ...selectedReferences, [imgNode.id]: newVal } });
                                                                    setEdges((eds: any[]) => eds.map(edge => {
                                                                        if (edge.source === imgNode.id && edge.target === node.id) {
                                                                            const strokeColor = newVal === 'character' ? '#f59e0b' : newVal === 'logo' ? '#d946ef' : '#22c55e';
                                                                            return { ...edge, style: { ...edge.style, stroke: strokeColor } };
                                                                        }
                                                                        return edge;
                                                                    }));
                                                                    setNodes((nds: any[]) => nds.map(n => {
                                                                        if (n.id === imgNode.id) {
                                                                            let refType = 'CHARACTER_REFERENCE';
                                                                            if (newVal === 'logo') refType = 'BRAND_STYLE';
                                                                            else if (newVal === 'style') refType = 'PRODUCT_GEOMETRY';
                                                                            return { ...n, data: { ...n.data, referenceType: refType } };
                                                                        }
                                                                        return n;
                                                                    }));
                                                                }}
                                                                className="bg-black/40 border border-[#2C2C2E] text-[10px] font-bold text-gray-300 rounded px-2 py-1 focus:outline-none cursor-pointer"
                                                            >
                                                                <option value="character">As Character</option>
                                                                <option value="logo">As Logo</option>
                                                                <option value="style">As Style Reference</option>
                                                            </select>
                                                            <button
                                                                onClick={() => {
                                                                    const nextRefs = { ...selectedReferences };
                                                                    delete nextRefs[imgNode.id];
                                                                    updateNodeData({ selectedReferences: nextRefs });
                                                                    setEdges((eds: any[]) => eds.filter(edge => !(edge.source === imgNode.id && edge.target === node.id)));
                                                                }}
                                                                className="p-1 hover:bg-[#2C2C2E] rounded text-gray-400 hover:text-red-400 cursor-pointer"
                                                            >
                                                                <X className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <div className="relative w-full" ref={addDropdownRef}>
                                        <button
                                            onClick={() => setShowAddDropdown(!showAddDropdown)}
                                            disabled={candidateNodes.length === 0}
                                            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600/10 border border-amber-500/30 hover:bg-amber-600/20 disabled:opacity-40 disabled:cursor-not-allowed text-amber-400 rounded-lg text-xs font-semibold cursor-pointer"
                                        >
                                            <Sparkles className="w-3.5 h-3.5" />
                                            <span>+ Add Image Reference</span>
                                        </button>
                                        {showAddDropdown && (
                                            <div className="absolute left-0 top-full mt-2 w-full bg-[#1C1C1E] border border-[#2C2C2E] rounded-lg shadow-2xl z-50 overflow-hidden max-h-56 overflow-y-auto custom-scrollbar">
                                                {candidateNodes.map((n) => {
                                                    const { imageUrl, label } = getImageUrlAndLabel(n);
                                                    return (
                                                        <button
                                                            key={n.id}
                                                            onClick={() => {
                                                                setEdges((eds: any[]) => {
                                                                    if (eds.some(e => e.source === n.id && e.target === node.id)) return eds;
                                                                    return [...eds, { id: `edge_${n.id}_to_${node.id}`, source: n.id, target: node.id, animated: false, style: { stroke: '#f59e0b', strokeWidth: 2 } }];
                                                                });
                                                                updateNodeData({ selectedReferences: { ...selectedReferences, [n.id]: 'character' } });
                                                                setNodes((nds: any[]) => nds.map((item) => item.id === n.id ? { ...item, data: { ...item.data, referenceType: 'CHARACTER_REFERENCE' } } : item));
                                                                setShowAddDropdown(false);
                                                            }}
                                                            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#2C2C2E]/60 text-left transition-colors cursor-pointer group"
                                                        >
                                                            <div className="w-8 h-8 rounded bg-black/40 overflow-hidden border border-[#2C2C2E] flex-shrink-0 flex items-center justify-center">
                                                                {imageUrl ? <PreviewImage url={imageUrl} alt={label} className="w-full h-full object-cover" /> : <span className="text-[8px] text-gray-600 font-semibold">Empty</span>}
                                                            </div>
                                                            <span className="text-xs text-gray-300 truncate">{label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* Unified Action Button */}
                        <div className="pt-2">
                            <button
                                onClick={handleUnifiedInspirationAnalysis}
                                disabled={
                                    (isScrapingCopy || isAnalyzingVideo) || 
                                    (!scrapeUrl.trim() && !referenceVideoUrl.trim())
                                }
                                className={`w-full py-3 px-4 rounded-lg text-xs font-semibold cursor-pointer select-none transition-all flex items-center justify-center gap-2 ${
                                    (isScrapingCopy || isAnalyzingVideo)
                                        ? 'bg-amber-600/30 border border-amber-500/20 text-amber-300'
                                        : (node.data?.scrapedCopy || hasVideoAnalysis)
                                        ? 'bg-emerald-950/30 border border-emerald-500/30 text-emerald-400'
                                        : 'bg-amber-600 hover:bg-amber-500 text-white shadow-sm'
                                }`}
                            >
                                {isScrapingCopy && isAnalyzingVideo ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Scraping Website & Analyzing Video Style...
                                    </>
                                ) : isScrapingCopy ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Scraping Website Copy...
                                    </>
                                ) : isAnalyzingVideo ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Analyzing Video & Spawning Keyframes...
                                    </>
                                ) : (node.data?.scrapedCopy || hasVideoAnalysis) ? (
                                    <>
                                        <Check className="w-4 h-4" />
                                        Inspiration & Context Analyzed!
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="w-3.5 h-3.5" />
                                        Analyze Inspiration & Context
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* STEP 2: GOAL & SMART ASSETS */}
                {currentStep === 2 && (
                    <div className="space-y-5 font-sans text-xs">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Agent Mode</label>
                            <select
                                value={v2Mode}
                                onChange={(e) => updateNodeData({ v2Mode: e.target.value })}
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                            >
                                <option value="goal">Goal Mode (Starts from Goal brief)</option>
                                <option value="script">Script Mode (Starts from Script)</option>
                            </select>
                        </div>

                        {v2Mode === 'goal' && (
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Marketing Goal / Brief</label>
                                <textarea
                                    value={marketingGoal}
                                    onChange={(e) => updateNodeData({ marketingGoal: e.target.value })}
                                    placeholder="Describe your campaign goal, target audience, brand message..."
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-y min-h-[100px] font-sans leading-relaxed"
                                />
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Typography & Text Overlay Style</label>
                            <select
                                value={typography}
                                onChange={(e) => updateNodeData({ typography: e.target.value })}
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                            >
                                <option value="none">None (No text overlays)</option>
                                <option value="bold">Bold Sans-Serif</option>
                                <option value="subtle">Subtle Minimalist</option>
                                <option value="serif">Classic Serif</option>
                                <option value="sans-serif">Modern Sans-Serif</option>
                            </select>
                        </div>

                    </div>
                )}

                {/* STEP 3: AI SCRIPTWRITER */}
                {currentStep === 3 && (
                    <div className="space-y-5 font-sans text-xs">
                        <div className="flex justify-between items-center pb-2 border-b border-[#2C2C2E]">
                            <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Script & Storyboard Generation</h3>
                            <button
                                onClick={() => handleAnalyze()}
                                disabled={isRunDisabled}
                                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:hover:bg-amber-600 text-white rounded-lg transition-colors text-xs font-bold cursor-pointer select-none"
                            >
                                {isLoading ? (
                                    <div className="flex items-center gap-1.5">
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        Running Agent...
                                    </div>
                                ) : analysis ? (
                                    'Regenerate Script & Plan'
                                ) : (
                                    'Generate Script & Plan'
                                )}
                            </button>
                        </div>

                        {/* Validation Warning Alert */}
                        {isRunDisabled && !isLoading && (
                            <div className="p-3 bg-red-950/20 border border-red-900/40 rounded-lg flex items-start gap-2.5 text-red-400 text-[11px] leading-relaxed">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <div>
                                    {agentVersion === 'v1' || v2Mode === 'refine' ? (
                                        <span>To enable generation, please connect a <strong>Text Iterator Node</strong> with prompt items to this node on the canvas.</span>
                                    ) : v2Mode === 'goal' ? (
                                        <span>To enable generation, please enter your <strong>Marketing Goal / Brief</strong> in Step 2.</span>
                                    ) : (
                                        <span>To enable generation, please enter your <strong>Video Script</strong> in Step 2.</span>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Speaking Metrics */}
                        {(() => {
                            const scriptContent = (analysis as any)?.script || scriptInput || '';
                            const words = scriptContent.trim().split(/\s+/).filter(Boolean).length;
                            const dur = targetDuration === 'auto' ? (estimatedDuration || 30) : parseInt(targetDuration, 10);
                            const wpm = dur > 0 ? Math.round((words / dur) * 60) : 0;
                            return (
                                <div className="p-3 bg-black/20 border border-[#2C2C2E] rounded-lg space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Speaking Metrics</span>
                                            <span className="text-xs font-semibold text-gray-300 mt-0.5 block">{words} words / {dur}s duration</span>
                                        </div>
                                        <div>
                                            <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block text-right">Estimated Speaking Speed</span>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-1 ${
                                                wpm > 165 
                                                    ? 'bg-red-950/20 text-red-400 border-red-900/40' 
                                                    : wpm > 120 
                                                    ? 'bg-emerald-950/20 text-emerald-400 border-emerald-900/40' 
                                                    : 'bg-amber-950/20 text-amber-400 border-amber-900/40'
                                            }`}>
                                                {wpm} WPM {wpm > 165 ? '(Too Fast / Hard to Read)' : wpm > 120 ? '(Optimal Speed)' : '(Too Slow)'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Timeline & Pacing Controls (Relocated from Step 2) */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Target Duration</label>
                                <select
                                    value={targetDuration}
                                    onChange={(e) => updateNodeData({ targetDuration: e.target.value })}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="auto">{estimatedDuration ? `Auto (${estimatedDuration}s)` : 'Auto (Estimation)'}</option>
                                    <option value="30">30 Seconds</option>
                                    <option value="60">60 Seconds</option>
                                    <option value="90">90 Seconds</option>
                                    <option value="120">120 Seconds</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Target Shot Count</label>
                                <select
                                    value={targetShotCount}
                                    onChange={(e) => updateNodeData({ targetShotCount: e.target.value })}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="auto">Auto ({estimatedShots} shots)</option>
                                    <option value="5">5 Shots</option>
                                    <option value="10">10 Shots</option>
                                    <option value="15">15 Shots</option>
                                    <option value="20">20 Shots</option>
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Shot Pacing Preference</label>
                            <select
                                value={shotPacing}
                                onChange={(e) => updateNodeData({ shotPacing: e.target.value })}
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                            >
                                <option value="dynamic">Dynamic (Mix of durations)</option>
                                <option value="fast">Fast (2-3s average)</option>
                                <option value="standard">Standard (3-5s average)</option>
                                <option value="cinematic">Cinematic (5-8s average)</option>
                            </select>
                        </div>

                        {/* Script Editor */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Script / Voiceover Narration</label>
                            <textarea
                                value={(analysis as any)?.script || scriptInput || ''}
                                onChange={(e) => {
                                    if (analysis) {
                                        updateNodeData({ analysis: { ...analysis, script: e.target.value } });
                                    } else {
                                        updateNodeData({ scriptInput: e.target.value });
                                    }
                                }}
                                placeholder="Write or generate script narration..."
                                rows={6}
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-amber-500 resize-y font-sans leading-relaxed"
                            />
                        </div>

                        {analysis ? (
                            <div className="bg-black/20 border border-[#2C2C2E] rounded-lg p-4 space-y-2">
                                <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold border-b border-[#2C2C2E] pb-2 font-sans">
                                    <Brain className="w-4 h-4" />
                                    <span>Master Storyboard & Prompts Plan</span>
                                </div>
                                <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap font-sans font-medium">
                                    {analysis.plan || "No plan details generated."}
                                </p>
                            </div>
                        ) : (
                            <div className="text-center py-12 bg-black/15 border border-dashed border-[#2C2C2E] rounded-lg text-gray-400 flex flex-col items-center gap-3">
                                <Film className="w-12 h-12 text-amber-500/20 animate-pulse" />
                                <p className="text-xs leading-relaxed max-w-[280px]">No script or plan generated yet. Fill in Setup & Assets and click Generate Script & Plan above.</p>
                            </div>
                        )}

                        {/* Character Demographic Profiles */}
                        <div className="space-y-1.5 pt-4 border-t border-[#2C2C2E]">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Character Demographic Profiles</label>
                            <textarea
                                value={node.data?.characterDemographics || ''}
                                onChange={(e) => updateNodeData({ characterDemographics: e.target.value })}
                                placeholder="Detail character demographics and diversity recommendations (e.g. Female doctor, late 30s, East Asian descent)..."
                                className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-y min-h-[70px] font-sans leading-relaxed"
                            />
                        </div>

                        {/* Contextual Asset Variant Slots */}
                        <div className="space-y-2 pt-2 border-t border-[#2C2C2E]/60">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Contextual Asset Variant Slots</label>
                            
                            {/* Variants List */}
                            {(node.data?.assetVariants || []).length === 0 ? (
                                <p className="text-gray-500 text-[11px] italic bg-black/15 border border-dashed border-[#2C2C2E] p-2.5 rounded-lg text-center">No asset variant slots defined yet.</p>
                            ) : (
                                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                                    {(node.data?.assetVariants || []).map((v: any) => (
                                        <div key={v.id} className="flex gap-2 items-center bg-black/25 border border-[#2C2C2E] p-2 rounded-lg">
                                            <div className="flex-1 min-w-0">
                                                <div className="text-[10px] font-bold text-amber-500 font-mono truncate">{v.key}</div>
                                                <div className="text-[10px] text-gray-400 truncate mt-0.5">{v.value}</div>
                                            </div>
                                            <button
                                                onClick={() => removeAssetVariant(v.id)}
                                                className="p-1 hover:bg-[#2C2C2E] rounded text-gray-500 hover:text-red-400"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Add Slot Inputs */}
                            <div className="bg-black/10 border border-[#2C2C2E]/50 rounded-lg p-2.5 space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        value={newAssetKey}
                                        onChange={(e) => setNewAssetKey(e.target.value)}
                                        placeholder="Slot Key (e.g. room_day)"
                                        className="bg-black/40 border border-[#2C2C2E] rounded px-2.5 py-1.5 text-[11px] font-mono text-gray-200 focus:outline-none"
                                    />
                                    <input
                                        type="text"
                                        value={newAssetVal}
                                        onChange={(e) => setNewAssetVal(e.target.value)}
                                        placeholder="Description (e.g. Cozy kitchen)"
                                        className="bg-black/40 border border-[#2C2C2E] rounded px-2.5 py-1.5 text-[11px] text-gray-200 focus:outline-none"
                                    />
                                </div>
                                <button
                                    onClick={addAssetVariant}
                                    disabled={!newAssetKey.trim() || !newAssetVal.trim()}
                                    className="w-full py-1.5 px-3 bg-amber-600/10 border border-amber-500/30 hover:bg-amber-600/20 disabled:opacity-40 disabled:hover:bg-amber-600/10 text-amber-400 text-[10px] font-bold rounded cursor-pointer"
                                >
                                    + Add Slot
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 4: DIRECTOR'S CUT */}
                {currentStep === 4 && (
                    <div className="space-y-5 font-sans text-xs">
                        {analysis ? (
                            <div className="space-y-4">
                                {/* Timeline rhythm visualizer */}
                                <div className="p-3 bg-black/25 border border-[#2C2C2E] rounded-lg flex flex-col gap-2">
                                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500">Timeline Rhythm Graph</span>
                                    <div className="flex h-7 rounded bg-[#1C1C1E] overflow-hidden border border-[#2C2C2E] relative select-none">
                                        {analysis.shots.map((shot, idx) => {
                                            const totalDuration = analysis.shots.reduce((acc, s) => acc + (s.duration || 3), 0);
                                            const percent = ((shot.duration || 3) / totalDuration) * 100;
                                            return (
                                                <div
                                                    key={idx}
                                                    onClick={() => setExpandedShotIdx(expandedShotIdx === idx ? null : idx)}
                                                    style={{ width: `${percent}%` }}
                                                    className={`h-full border-r border-[#1a1a1c] last:border-0 flex items-center justify-center text-[9px] font-mono font-bold cursor-pointer transition-all hover:brightness-110 active:brightness-95 ${getShotSizeColor(shot.shotSize)}`}
                                                    title={`Shot ${idx + 1}: ${shot.shotSize} (${shot.duration}s)\n"${shot.emotionalBeat}"`}
                                                >
                                                    {shot.shotSize}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    {analysis.shots.map((shot, idx) => {
                                        const isExpanded = expandedShotIdx === idx;
                                        return (
                                            <div key={idx} className="bg-black/20 border border-[#2C2C2E] rounded-lg overflow-hidden">
                                                <button
                                                    onClick={() => setExpandedShotIdx(isExpanded ? null : idx)}
                                                    className="w-full px-4 py-3 flex items-center justify-between text-xs hover:bg-black/35 transition-colors"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span className="font-mono text-gray-500">{(idx + 1).toString().padStart(2, '0')}</span>
                                                        <span className="font-bold text-gray-200">{shot.shotSize} ({shot.duration}s)</span>
                                                        <span className="text-gray-600">|</span>
                                                        <span className="text-gray-400 truncate max-w-[240px] italic font-sans font-medium">"{shot.emotionalBeat}"</span>
                                                    </div>
                                                    {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                                                </button>

                                                {isExpanded && (
                                                    <div className="p-4 border-t border-[#2C2C2E] bg-black/10 text-xs grid grid-cols-2 gap-4 text-gray-400 font-medium">
                                                        <div>
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Lens & Size</span>
                                                             <span className="text-gray-300 font-sans">{shot.lens || 'unknown'} lens • {shot.shotSize || 'unknown'} size</span>
                                                        </div>
                                                        <div>
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Camera Move & Angle</span>
                                                             <span className="text-gray-300 font-sans">{shot.cameraAngle || 'unknown'} angle • {shot.cameraMovement || 'unknown'}</span>
                                                        </div>
                                                        <div>
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Lighting & Time</span>
                                                             <span className="text-gray-300 font-sans">{shot.lighting?.location || 'unknown'} • {shot.lighting?.timeOfDay || 'unknown'} • {shot.lighting?.direction || 'unknown'} ({shot.lighting?.colorTemp || 'unknown'})</span>
                                                        </div>
                                                        <div>
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Depth of Field</span>
                                                             <span className="text-gray-300 font-sans">{shot.depthOfField || 'unknown'} depth</span>
                                                        </div>
                                                        <div className="col-span-2">
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Color Palette</span>
                                                             <div className="flex gap-2 mt-2">
                                                                 {(shot.colorPalette || []).map((col, cIdx) => (
                                                                     <div key={cIdx} className="flex items-center gap-1.5">
                                                                         <span className="w-3.5 h-3.5 rounded-full border border-gray-800" style={{ backgroundColor: col }} />
                                                                         <span className="text-[10px] text-gray-500 font-mono">{col}</span>
                                                                     </div>
                                                                 ))}
                                                             </div>
                                                        </div>
                                                        <div className="col-span-2">
                                                             <span className="text-[9px] uppercase tracking-wider font-bold text-gray-500 block">Characters & Wardrobe</span>
                                                             <span className="text-gray-300 leading-relaxed block mt-1 font-sans">
                                                                 {(shot.characters || []).length > 0
                                                                     ? (shot.characters || []).map(c => `${c.name}: ${c.wardrobeOrState}`).join('; ')
                                                                     : 'No characters extracted.'}
                                                             </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Chat / Instruction box to refine plan */}
                                <div className="border-t border-[#2C2C2E] pt-4 flex flex-col gap-3">
                                    {analysis.chatResponse && (
                                        <div className="bg-black/30 border border-[#2C2C2E] rounded-lg p-3.5 space-y-1">
                                            <div className="flex items-center gap-2 text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                                                <Brain className="w-4 h-4 animate-pulse" />
                                                <span>Director AI Response</span>
                                            </div>
                                            <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap font-sans font-medium">
                                                {analysis.chatResponse}
                                            </p>
                                        </div>
                                    )}

                                    <div className="relative">
                                        <textarea
                                            value={customInstruction}
                                            onChange={(e) => setCustomInstruction(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    if (customInstruction.trim() && !isLoading) {
                                                        handleAnalyze(customInstruction);
                                                    }
                                                }
                                            }}
                                            disabled={isLoading}
                                            placeholder="Ask Director AI to refine style or rewrite prompts (e.g. 'Add cinematic rain to shots', 'make typography italic')..."
                                            rows={2}
                                            className="w-full bg-black/40 border border-[#2C2C2E] focus:border-amber-500 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none transition-colors pr-10 resize-none leading-relaxed font-sans"
                                        />
                                        <button
                                            onClick={() => {
                                                if (customInstruction.trim() && !isLoading) {
                                                    handleAnalyze(customInstruction);
                                                }
                                            }}
                                            disabled={!customInstruction.trim() || isLoading}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-amber-400 disabled:text-gray-700 transition-colors p-1.5 rounded cursor-pointer"
                                        >
                                            <ArrowRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-16 bg-black/15 border border-dashed border-[#2C2C2E] rounded-lg text-gray-400 flex flex-col items-center gap-3">
                                <HelpCircle className="w-12 h-12 text-amber-500/20" />
                                <p className="text-xs leading-relaxed max-w-[280px]">No shot metadata available. Please generate the Plan first under the AI Scriptwriter step.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* STEP 5: PIPELINE BUILDER */}
                {currentStep === 5 && (
                    <div className="space-y-6 font-sans text-xs">
                        <div className="space-y-1 bg-amber-950/10 border border-amber-900/35 rounded-lg p-4 text-xs text-amber-400">
                            <h4 className="font-bold flex items-center gap-1.5 text-xs text-amber-300">
                                <Sparkles className="w-4 h-4" />
                                Canvas Pipeline Builder
                            </h4>
                            <p className="text-gray-400 leading-relaxed text-[11px] mt-1.5">
                                Instantiates the entire downstream flow on the canvas. Creates/updates and wires:
                            </p>
                            <div className="text-gray-500 font-mono text-[9px] bg-black/35 p-2 rounded border border-[#2C2C2E] mt-2 leading-relaxed">
                                {`[Creative Director] ➔ [Text Iterator] ➔ [AI Image Generator] ➔ [Animation Nodes (one per shot)]`}
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">AI Image Generator Model</label>
                                <select
                                    value={imageModel}
                                    onChange={(e) => setImageModel(e.target.value as any)}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="gemini-3.1-flash-image-preview">Nano Banana 2</option>
                                    <option value="gemini-3-pro-image-preview">Nano Banana Pro</option>
                                    <option value="gpt-image-2">GPT-2</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Image Aspect Ratio</label>
                                <select
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value)}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="1:1">1:1 (Square)</option>
                                    <option value="16:9">16:9 (Cinematic Landscape)</option>
                                    <option value="9:16">9:16 (TikTok/Shorts Portrait)</option>
                                    <option value="4:3">4:3 (Classic Video)</option>
                                    <option value="3:2">3:2 (Camera Landscape)</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">AI Video Generator Model</label>
                                <select
                                    value={videoModel}
                                    onChange={(e) => setVideoModel(e.target.value)}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="kling_3.0">Kling 3.0</option>
                                    <option value="seedance_2.0">Seedance 2.0</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Rendering Mode</label>
                                <select
                                    value={node.data?.renderingMode || 'in-app'}
                                    onChange={(e) => updateNodeData({ renderingMode: e.target.value })}
                                    className="w-full bg-black/40 border border-[#2C2C2E] rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                                >
                                    <option value="in-app">In-App Render (Runs generation inside canvas workflow)</option>
                                    <option value="external">External Prompt Mode (Generates structured prompts for copy-paste)</option>
                                </select>
                            </div>
                        </div>

                        <button
                            onClick={handleBuildPipeline}
                            disabled={!analysis}
                            className={`w-full mt-2 py-3 px-4 rounded-lg text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-2 shadow-lg ${
                                analysis
                                    ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-950/20 active:scale-95'
                                    : 'bg-[#2C2C2E] text-gray-500 cursor-not-allowed opacity-50'
                            }`}
                        >
                            <Sparkles className="w-4 h-4 text-white animate-pulse" />
                            Build Canvas Pipeline
                        </button>
                    </div>
                )}
            </div>

            {/* Bottom Sticky Status Messages & Nav */}
            <div className="px-5 py-4 border-t border-[#2C2C2E] bg-[#1a1a1c] flex flex-col gap-3.5 flex-shrink-0">
                {feedbackMessage && (
                    <div className="p-3 rounded-lg border text-xs text-center bg-black/80 border-[#2C2C2E] text-amber-400 flex items-center justify-between shadow-lg">
                        <span className="flex-1 truncate font-medium">{feedbackMessage}</span>
                        <button onClick={() => setFeedbackMessage(null)} className="p-0.5 ml-2 hover:bg-gray-800 rounded">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}

                <div className="flex justify-between items-center gap-4">
                    <button
                        onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
                        disabled={currentStep === 1}
                        className={`px-4 py-2 border border-[#4C4C4E] hover:bg-gray-800 text-gray-300 rounded-lg transition-colors text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                            currentStep === 1 ? 'opacity-40 cursor-not-allowed' : ''
                        }`}
                    >
                        <ChevronLeft className="w-4 h-4" />
                        Back
                    </button>

                    {currentStep < 5 ? (
                        <button
                            onClick={() => setCurrentStep(prev => Math.min(5, prev + 1))}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors text-xs font-bold cursor-pointer flex items-center gap-1.5"
                        >
                            Next
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    ) : (
                        <button
                            onClick={handleBuildPipeline}
                            disabled={!analysis}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg transition-colors text-xs font-bold cursor-pointer flex items-center gap-1.5"
                        >
                            Build Pipeline
                            <Check className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
