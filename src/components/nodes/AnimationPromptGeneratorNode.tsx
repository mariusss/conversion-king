import { useState, useEffect } from 'react';
import { Handle, Position, NodeProps, useReactFlow, useNodes, useEdges, NodeResizer } from '@xyflow/react';
import { Play, Copy, Check, Loader2, AlertTriangle, X, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';

function PreviewImage({ url, alt, className }: { url: string; alt: string; className?: string }) {
    const resolved = useResolvedImageUrl(url);
    return <img src={resolved || url || undefined} alt={alt} className={className} />;
}

const SYSTEM_PROMPT_ANIMATION = `You are a cinematic animation prompt specialist. Your task is to generate:
1. An action-focused, clip-ready animation prompt.
2. A matching negative prompt.
3. A first-frame description.
4. A last-frame description.

The animation prompt MUST be structured around four layers in this exact order:
1. Camera motion: direction, speed, lens behavior (push-in, orbit, parallax drift, handheld micro-motion).
2. Primary subject motion: what the character does in the clip (breathing, head turn, looking down at phone, walking forward, hand gesture). Keep it small - 3-second clips can only carry one or two beats of action.
3. Secondary/environmental motion: fabric drift, hair movement, steam, light flicker, UI fade-in, monitor glow pulse, dust in beam.
4. Negative prompt: model-specific.

CRITICAL: Design motion for the cut, not just the clip. Reason about the visual continuity:
- If Shot N-1 ended with a camera push-in towards an object, Shot N (this shot) should open on a continuation of that energy, and end with motion that hands off to Shot N+1.
- If Shot N+1 opens on a wide exterior, Shot N should end on an outward gesture or a held beat rather than a tight inward push.

FORMATTING REQUIREMENTS:
- Kling 3.0: Concise, action-first sentences. Lead with camera move, then subject, then environment. Avoid prose paragraphs. Roughly 60-120 words.
- Seedance 2.0: More descriptive, full cinematographic language is acceptable. Can include lens/shutter language and atmospheric details. Roughly 100-180 words.

JSON SCHEMA:
{
  "animationPrompt": "string",
  "negativePrompt": "string",
  "firstFrameDescription": "string",
  "lastFrameDescription": "string"
}
`;

const fetchUrlAsBase64 = async (url: string): Promise<{ mimeType: string; data: string } | null> => {
    try {
        const res = await fetch(url);
        const blob = await res.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64data = (reader.result as string).split(',')[1];
                resolve({ mimeType: blob.type || 'image/jpeg', data: base64data });
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.error("[Animation Node] Failed to fetch image as base64:", e);
        return null;
    }
};

export function AnimationPromptGeneratorNode({ id, data, selected }: NodeProps<any>) {
    const { setNodes, deleteElements } = useReactFlow();
    const [isLoading, setIsLoading] = useState(false);
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
    const [expandedDescriptors, setExpandedDescriptors] = useState(false);

    const edges = useEdges();
    const nodes = useNodes();

    // 1. Resolve connected GenerationNode (image-output node)
    const incomingEdges = edges.filter((e) => e.target === id);
    const genEdge = incomingEdges.find((e) => e.targetHandle === 'generation');
    const genNode = genEdge ? nodes.find((n) => n.id === genEdge.source) : null;
    
    // Resolve generated image URL
    const genNodeData = genNode?.data as any;
    const resultUrl = genNodeData?.resultUrl || (genNodeData?.generatedImages && genNodeData.generatedImages[0]) || null;
    const resolvedResultUrl = useResolvedImageUrl(resultUrl);

    // 2. Trace upstream from GN to find prompt source (PromptNode or TextIteratorNode)
    let originalPrompt = '';
    let shotIndex = -1;
    let iteratorNode: any = null;
    let prevPromptText = '';
    let nextPromptText = '';

    if (genNode) {
        const genIncomingEdges = edges.filter((e) => e.target === genNode.id);
        const promptEdge = genIncomingEdges.find((e) => e.targetHandle === 'prompt');
        const promptSource = promptEdge ? nodes.find((n) => n.id === promptEdge.source) : null;
        const promptSourceData = promptSource?.data as any;

        if (promptSource?.type === 'textIteratorNode') {
            iteratorNode = promptSource;
            const items = (promptSourceData?.items || []) as any[];
            
            // Match by resultUrl
            let itemIdx = -1;
            if (resultUrl) {
                itemIdx = items.findIndex(item => item.resultUrl === resultUrl);
            }
            if (itemIdx === -1) {
                // fallback to first item
                itemIdx = 0;
            }

            if (itemIdx >= 0 && itemIdx < items.length) {
                originalPrompt = items[itemIdx].text || '';
                shotIndex = itemIdx;
                
                if (itemIdx > 0) prevPromptText = items[itemIdx - 1]?.text || '';
                if (itemIdx < items.length - 1) nextPromptText = items[itemIdx + 1]?.text || '';
            }
        } else if (promptSource?.type === 'promptNode') {
            originalPrompt = promptSourceData?.prompt || (promptSourceData?.prompts && promptSourceData.prompts[0]) || '';
        }
    }

    // 3. Find Creative Director Node (StoryFlowAnalyzerNode) and its metadata
    const analyzerNode = nodes.find((n) => n.type === 'storyFlowAnalyzerNode');
    const analysis = (analyzerNode?.data as any)?.analysis;
    const shotMetadata = (analysis?.shots && shotIndex >= 0 && shotIndex < analysis.shots.length) ? analysis.shots[shotIndex] : null;
    const prevMetadata = (analysis?.shots && shotIndex > 0) ? analysis.shots[shotIndex - 1] : null;
    const nextMetadata = (analysis?.shots && shotIndex >= 0 && shotIndex < analysis.shots.length - 1) ? analysis.shots[shotIndex + 1] : null;

    // 4. Check for neighbor changes warning
    const lastGeneratedWith = data?.lastGeneratedWith || null;
    const targetModel = data?.targetModel || 'kling_3.0';

    const hasWarning = lastGeneratedWith && (
        lastGeneratedWith.imageUrl !== resultUrl ||
        lastGeneratedWith.promptText !== originalPrompt ||
        lastGeneratedWith.prevPromptText !== prevPromptText ||
        lastGeneratedWith.nextPromptText !== nextPromptText ||
        lastGeneratedWith.targetModel !== targetModel
    );

    const handleCopy = (text: string, fieldName: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(null), 1500);
    };

    const handleGenerate = async () => {
        setIsLoading(true);
        setFeedbackMessage(null);

        let base64Image: { mimeType: string; data: string } | null = null;
        if (resolvedResultUrl) {
            base64Image = await fetchUrlAsBase64(resolvedResultUrl);
        }

        let userMsg = `You are designing a motion/animation prompt for Shot ${shotIndex + 1}.\n`;
        userMsg += `Original Shot Prompt: "${originalPrompt}"\n\n`;
        if (shotMetadata) {
            userMsg += `Cinematography Metadata for this shot: ${JSON.stringify(shotMetadata, null, 2)}\n\n`;
        }
        if (prevMetadata) {
            userMsg += `Metadata of previous Shot ${shotIndex}: ${JSON.stringify(prevMetadata, null, 2)}\n\n`;
        }
        if (nextMetadata) {
            userMsg += `Metadata of next Shot ${shotIndex + 2}: ${JSON.stringify(nextMetadata, null, 2)}\n\n`;
        }
        userMsg += `Target Video Model Format: ${targetModel === 'kling_3.0' ? 'Kling 3.0' : 'Seedance 2.0'}\n\n`;
        userMsg += `Generate animationPrompt, negativePrompt, firstFrameDescription, and lastFrameDescription.`;

        try {
            const geminiKey = "AIzaSyBFV_QaVNObvvFNLT_L3P5-nex7JhzjXz8";
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;

            const parts: any[] = [];
            if (base64Image) {
                parts.push({ inlineData: { mimeType: base64Image.mimeType, data: base64Image.data } });
            }
            parts.push({ text: userMsg });

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts }],
                    systemInstruction: { parts: [{ text: SYSTEM_PROMPT_ANIMATION }] },
                    generationConfig: {
                        responseMimeType: 'application/json',
                        thinkingConfig: { thinkingBudget: 0 }
                    }
                })
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(`Gemini direct API failed: ${errText}`);
            }

            const resData = await res.json();
            let text = resData.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
            text = text.trim();
            if (text.startsWith("```")) {
                text = text.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
            }

            const parsed = JSON.parse(text);

            const updatedData = {
                ...data,
                animationPrompt: parsed.animationPrompt || '',
                negativePrompt: parsed.negativePrompt || '',
                firstFrameDescription: parsed.firstFrameDescription || '',
                lastFrameDescription: parsed.lastFrameDescription || '',
                lastGeneratedWith: {
                    imageUrl: resultUrl,
                    promptText: originalPrompt,
                    prevPromptText: prevPromptText,
                    nextPromptText: nextPromptText,
                    targetModel: targetModel
                }
            };

            if (data?.onChange) {
                data.onChange(updatedData);
            } else {
                setNodes((nds) =>
                    nds.map((n) => {
                        if (n.id === id) {
                            return { ...n, data: updatedData };
                        }
                        return n;
                    })
                );
            }

            setFeedbackMessage('Animation prompt generated successfully!');
        } catch (err: any) {
            console.error(err);
            setFeedbackMessage('Generation failed: ' + (err.message || 'API error'));
        } finally {
            setIsLoading(false);
        }
    };

    const handleModelChange = (model: string) => {
        const updatedData = {
            ...data,
            targetModel: model
        };
        if (data?.onChange) {
            data.onChange(updatedData);
        } else {
            setNodes((nds) =>
                nds.map((n) => {
                    if (n.id === id) {
                        return { ...n, data: updatedData };
                    }
                    return n;
                })
            );
        }
    };

    return (
        <div className={`bg-[#1C1C1E] border ${selected ? 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)]' : 'border-[#2C2C2E]'} rounded-xl w-full h-full shadow-2xl group transition-all duration-300 flex flex-col relative`}>
            {selected && (
                <NodeResizer
                    minWidth={320}
                    minHeight={350}
                    lineClassName="border-emerald-500/50"
                    handleClassName="bg-[#1C1C1E] border border-[#2C2C2E] rounded-sm w-2.5 h-2.5"
                />
            )}

            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#2C2C2E] bg-[#1a1a1c] rounded-t-xl flex-shrink-0">
                <div className="flex items-center gap-2">
                    <Play className="w-4 h-4 text-emerald-400 fill-current" />
                    <div className="text-xs font-semibold text-gray-200 uppercase tracking-wider">Animation Prompt Gen</div>
                </div>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        deleteElements({ nodes: [{ id }] });
                    }}
                    className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-red-400 group/btn"
                    title="Delete Prompt Gen Node"
                >
                    <X className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
            </div>

            {/* Connection status and thumbnail preview */}
            <div className="px-4 py-2 border-b border-[#2C2C2E] bg-[#141415] flex items-center justify-between gap-2 flex-shrink-0">
                {genNode ? (
                    <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-medium min-w-0">
                        {resolvedResultUrl ? (
                            <div className="w-7 h-7 rounded border border-emerald-950 overflow-hidden bg-black flex-shrink-0">
                                <PreviewImage url={resolvedResultUrl} alt="source" className="w-full h-full object-cover" />
                            </div>
                        ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
                        )}
                        <span className="truncate">Source: {(genNode.data as any).label || 'Generation Node'}</span>
                    </div>
                ) : (
                    <span className="text-amber-400 text-[10px]">Connect output of Generation Node</span>
                )}

                {/* Model dropdown */}
                <select
                    value={targetModel}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="bg-[#1C1C1E] border border-[#2C2C2E] text-[10px] text-gray-300 rounded px-1.5 py-0.5 focus:outline-none focus:border-emerald-500"
                >
                    <option value="kling_3.0">Kling 3.0</option>
                    <option value="seedance_2.0">Seedance 2.0</option>
                </select>
            </div>

            {/* Neighbor continuity warning */}
            {hasWarning && !isLoading && (
                <div className="mx-3 mt-3 p-2 bg-amber-950/15 border border-amber-900/40 rounded text-[10px] text-amber-400 flex items-start gap-1.5 flex-shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                    <div>
                        <span className="font-semibold block">Shot neighbor or inputs updated!</span>
                        Re-generate animation prompt to ensure visual cut continuity.
                    </div>
                </div>
            )}

            {/* Scrollable node content */}
            <div className="p-4 flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-[#1C1C1E] space-y-4 nodrag nowheel">
                
                {isLoading && (
                    <div className="flex flex-col items-center justify-center py-12 gap-3">
                        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                        <span className="text-xs text-gray-400 font-medium">Generating motion layers for model template...</span>
                    </div>
                )}

                {!data?.animationPrompt && !isLoading && (
                    <div className="text-center py-8 text-xs text-gray-500 flex flex-col items-center justify-center gap-2.5">
                        <Play className="w-10 h-10 text-emerald-500/10" />
                        <p className="max-w-[200px]">Click generate to output structured cinematic motion instructions.</p>
                        <button
                            onClick={handleGenerate}
                            disabled={!genNode || isLoading}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                            Generate Motion
                        </button>
                    </div>
                )}

                {data?.animationPrompt && !isLoading && (
                    <div className="space-y-3.5 animate-in fade-in duration-200">
                        {/* Neighbor indicator */}
                        {shotIndex >= 0 && (
                            <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                Shows continuity with: Shot {shotIndex} and Shot {shotIndex + 2}
                            </div>
                        )}

                        {/* Prompt Field */}
                        <div className="space-y-1">
                            <div className="flex justify-between items-center text-[10px] uppercase font-bold text-gray-400">
                                <span>Animation Motion Prompt</span>
                                <button
                                    onClick={() => handleCopy(data?.animationPrompt || '', 'prompt')}
                                    className="p-1 hover:bg-[#2C2C2E] rounded text-gray-500 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                                >
                                    {copiedField === 'prompt' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                    <span>Copy</span>
                                </button>
                            </div>
                            <div className="bg-[#141415] border border-[#2C2C2E] rounded-lg p-2.5 text-xs text-gray-300 leading-relaxed font-mono whitespace-pre-wrap select-all">
                                {data?.animationPrompt}
                            </div>
                        </div>

                        {/* Negative Prompt */}
                        <div className="space-y-1">
                            <div className="flex justify-between items-center text-[10px] uppercase font-bold text-gray-400">
                                <span>Negative Prompt</span>
                                <button
                                    onClick={() => handleCopy(data?.negativePrompt || '', 'negative')}
                                    className="p-1 hover:bg-[#2C2C2E] rounded text-gray-500 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                                >
                                    {copiedField === 'negative' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                    <span>Copy</span>
                                </button>
                            </div>
                            <div className="bg-[#141415] border border-[#2C2C2E] rounded-lg p-2.5 text-[11px] text-gray-400 leading-relaxed font-mono select-all">
                                {data?.negativePrompt}
                            </div>
                        </div>

                        {/* Pose Descriptors (First/Last Frames) */}
                        <div className="border border-[#2C2C2E] bg-[#141415]/50 rounded-lg overflow-hidden">
                            <button
                                onClick={() => setExpandedDescriptors(!expandedDescriptors)}
                                className="w-full px-3 py-2 flex items-center justify-between text-xs hover:bg-[#232326] transition-colors"
                            >
                                <span className="font-semibold text-gray-400 uppercase text-[10px] tracking-wider">First / Last Frame Descriptors</span>
                                {expandedDescriptors ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
                            </button>

                            {expandedDescriptors && (
                                <div className="p-3 border-t border-[#2C2C2E] space-y-3 text-[11px] text-gray-400 leading-relaxed font-medium">
                                    <div className="space-y-1">
                                        <span className="text-[9px] uppercase tracking-wider font-semibold text-gray-500 block">First Frame (I2I Start)</span>
                                        <p className="text-gray-300">{data?.firstFrameDescription || 'None'}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <span className="text-[9px] uppercase tracking-wider font-semibold text-gray-500 block">Last Frame (Pose Lock for Cut)</span>
                                        <p className="text-gray-300">{data?.lastFrameDescription || 'None'}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Actions and status footer */}
            {data?.animationPrompt && !isLoading && (
                <div className="px-4 py-2.5 border-t border-[#2C2C2E] bg-[#1a1a1c] flex justify-between items-center rounded-b-xl flex-shrink-0">
                    {feedbackMessage && (
                        <div className="absolute top-1/2 left-4 right-4 -translate-y-1/2 z-50 p-2 bg-black/95 border border-[#2C2C2E] text-emerald-400 text-[10px] rounded text-center flex items-center justify-between">
                            <span className="truncate">{feedbackMessage}</span>
                            <button onClick={() => setFeedbackMessage(null)} className="p-0.5 hover:bg-gray-800 rounded">
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    )}
                    <button
                        onClick={handleGenerate}
                        className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold cursor-pointer active:scale-95 flex items-center justify-center gap-1"
                    >
                        <RefreshCw className="w-3 h-3" />
                        Regenerate
                    </button>
                </div>
            )}

            {/* Target handle on left side (receives GN output result connection) */}
            <Handle
                type="target"
                id="generation"
                position={Position.Left}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#06b6d4] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(6,182,212,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', left: '-9px', transform: 'translate(0, -50%)' }}
            />
            
            {/* Source handle on right side */}
            <Handle
                type="source"
                id="animationOutput"
                position={Position.Right}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#34d399] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(52,211,153,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', right: '-9px', transform: 'translate(0, -50%)' }}
            />
        </div>
    );
}
