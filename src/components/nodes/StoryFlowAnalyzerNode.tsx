import { useMemo } from 'react';
import { Handle, Position, NodeProps, useReactFlow, useNodes, useEdges } from '@xyflow/react';
import { Brain, X, Settings2 } from 'lucide-react';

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

export function StoryFlowAnalyzerNode({ id, data, selected }: NodeProps<any>) {
    const { setNodes, deleteElements } = useReactFlow();
    const edges = useEdges();
    const nodes = useNodes();

    const agentVersion = data?.agentVersion || 'v2';
    
    // Find outgoing connection to TextIteratorNode
    const outgoingEdges = edges.filter((e) => e.source === id);
    const iteratorEdge = outgoingEdges.find((e) => {
        const targetNode = nodes.find((n) => n.id === e.target);
        return targetNode?.type === 'textIteratorNode';
    });

    const connectedNode = iteratorEdge ? nodes.find((n) => n.id === iteratorEdge.target) : null;
    const connectedItems = ((connectedNode?.data as any)?.items || []) as any[];

    const rawAnalysis = data?.analysis || null;
    const isNewAnalysis = !!(rawAnalysis && rawAnalysis.scores && Array.isArray(rawAnalysis.shots));
    const analysis: CreativeDirectorOutput | null = useMemo(() => {
        if (!isNewAnalysis) return null;
        return {
            ...rawAnalysis,
            issues: rawAnalysis.issues || [],
            pairwiseAnalyses: rawAnalysis.pairwiseAnalyses || [],
            shots: rawAnalysis.shots || []
        };
    }, [rawAnalysis, isNewAnalysis]);

    const getShotSizeColor = (size: string) => {
        const s = (size || '').toUpperCase();
        if (s.includes('CU') || s.includes('ECU')) return 'bg-purple-900/50 border-purple-700/60 text-purple-300';
        if (s.includes('MS') || s.includes('MCU') || s.includes('MW')) return 'bg-blue-900/50 border-blue-700/60 text-blue-300';
        return 'bg-emerald-900/50 border-emerald-700/60 text-emerald-300';
    };

    return (
        <div className={`bg-[#1C1C1E]/95 backdrop-blur-md border ${selected ? 'border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'border-[#2C2C2E]'} rounded-xl w-[280px] shadow-2xl group transition-all duration-300 flex flex-col relative`}>
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#2C2C2E] bg-[#1a1a1c]/80 rounded-t-xl select-none">
                <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-amber-400 animate-pulse" />
                    <div className="text-[10px] font-bold text-gray-200 uppercase tracking-wider">Creative Director</div>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 text-[8px] font-semibold uppercase">
                        {agentVersion.toUpperCase()}
                    </span>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            deleteElements({ nodes: [{ id }] });
                        }}
                        className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-red-400"
                        title="Delete Director"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Content Summary */}
            <div className="p-3.5 space-y-3">
                {/* Connection Status */}
                <div className="flex items-center justify-between text-[10px] select-none">
                    <span className="text-gray-400">Sequence Source</span>
                    {connectedNode ? (
                        <span className="text-emerald-400 font-medium flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {connectedItems.length} Shots Connected
                        </span>
                    ) : (
                        <span className="text-amber-400 font-medium flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            Disconnected
                        </span>
                    )}
                </div>

                {/* Score meters if analysis exists */}
                {analysis ? (
                    <div className="space-y-2 pt-1 border-t border-[#2C2C2E]/50">
                        <div className="grid grid-cols-3 gap-1.5 select-none">
                            <div className="bg-black/30 border border-[#2C2C2E]/60 rounded-md p-1.5 text-center flex flex-col justify-between">
                                <span className="text-[7px] uppercase tracking-wider font-semibold text-gray-500">Cinema</span>
                                <span className={`text-[11px] font-mono font-bold mt-0.5 ${analysis.scores.cinematography >= 80 ? 'text-emerald-400' : analysis.scores.cinematography >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                                    {analysis.scores.cinematography}
                                </span>
                            </div>
                            <div className="bg-black/30 border border-[#2C2C2E]/60 rounded-md p-1.5 text-center flex flex-col justify-between">
                                <span className="text-[7px] uppercase tracking-wider font-semibold text-gray-500">Edit Flow</span>
                                <span className={`text-[11px] font-mono font-bold mt-0.5 ${analysis.scores.editFlow >= 80 ? 'text-emerald-400' : analysis.scores.editFlow >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                                    {analysis.scores.editFlow}
                                </span>
                            </div>
                            <div className="bg-black/30 border border-[#2C2C2E]/60 rounded-md p-1.5 text-center flex flex-col justify-between">
                                <span className="text-[7px] uppercase tracking-wider font-semibold text-gray-500">Continuity</span>
                                <span className={`text-[11px] font-mono font-bold mt-0.5 ${analysis.scores.continuity >= 80 ? 'text-emerald-400' : analysis.scores.continuity >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                                    {analysis.scores.continuity}
                                </span>
                            </div>
                        </div>

                        {/* Rhythm Visualizer Strip */}
                        <div className="pt-1 select-none">
                            <div className="flex h-3 rounded-sm bg-black/40 overflow-hidden border border-[#2C2C2E] relative">
                                {analysis.shots.map((shot, idx) => {
                                    const totalDuration = analysis.shots.reduce((acc, s) => acc + (s.duration || 3), 0);
                                    const percent = ((shot.duration || 3) / totalDuration) * 100;
                                    return (
                                        <div
                                            key={idx}
                                            style={{ width: `${percent}%` }}
                                            className={`h-full border-r border-[#1a1a1c] last:border-0 ${getShotSizeColor(shot.shotSize)}`}
                                            title={`Shot ${idx + 1}: ${shot.shotSize} (${shot.duration}s)`}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-4 text-[10px] text-gray-500 italic bg-black/15 border border-dashed border-[#2C2C2E] rounded-lg select-none">
                        No active story analysis
                    </div>
                )}

                {/* Open Sidebar Button */}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setNodes((nds) => nds.map((n) => n.id === id ? { ...n, selected: true } : { ...n, selected: false }));
                    }}
                    className="w-full py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-all text-[10px] font-bold cursor-pointer select-none active:scale-95 shadow-md flex items-center justify-center gap-1"
                >
                    <Settings2 className="w-3 h-3" />
                    Open Sidebar Editor
                </button>
            </div>

            {/* Target Connection Handle (Reference image inputs) */}
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={true}
                className="!w-[14px] !h-[14px] !bg-[#1a1a1c] !border-2 !border-[#c084fc] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(192,132,252,0.3)] relative"
                style={{ top: '50%', left: '-7px', transform: 'translate(0, -50%)' }}
            />

            {/* Source Connection Handle (Iterator connection output) */}
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={true}
                className="!w-[14px] !h-[14px] !bg-[#1a1a1c] !border-2 !border-[#c084fc] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(192,132,252,0.3)] relative"
                style={{ top: '50%', right: '-7px', transform: 'translate(0, -50%)' }}
            />
        </div>
    );
}
