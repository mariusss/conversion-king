import { useEffect, useState, useRef } from 'react';
import { Handle, Position, useUpdateNodeInternals, useReactFlow, NodeResizer } from '@xyflow/react';
import { ImagePlus, X, MoreHorizontal, Loader2 } from 'lucide-react';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';

export type ImageNodeData = {
    imageUrl: string | null;
    label?: string; // e.g. "Color Reference", "Main Subject"
    referenceType?: string; // e.g. "PRODUCT_GEOMETRY", "BRAND_STYLE"
    onUpload?: () => void;
    onRemove?: () => void;
    onSetThumbnail?: (url: string) => void;
    isLoading?: boolean;
};

export function ImageNode({ id, data, selected }: { id: string, data: ImageNodeData, selected: boolean }) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const updateNodeInternals = useUpdateNodeInternals();
    const { deleteElements, setNodes } = useReactFlow();
    const resolvedImageUrl = useResolvedImageUrl(data.imageUrl);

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

    const handleLabelChange = (newLabel: string) => {
        setNodes((nds) =>
            nds.map((n) => {
                if (n.id === id) {
                    return {
                        ...n,
                        data: {
                            ...n.data,
                            label: newLabel
                        }
                    };
                }
                return n;
            })
        );
    };

    useEffect(() => {
        updateNodeInternals(id);
    }, [data.imageUrl, id, updateNodeInternals]);

    // Determine visual style based on referenceType
    let borderColor = '#2C2C2E';
    let labelColor = 'text-gray-300';
    let iconColor = 'text-gray-500';

    if (selected) {
        borderColor = 'border-blue-500';
    } else if (data.referenceType === 'PRODUCT_GEOMETRY') {
        borderColor = 'border-emerald-500/50';
        labelColor = 'text-emerald-400';
    } else if (data.referenceType === 'BRAND_STYLE') {
        borderColor = 'border-fuchsia-500/50';
        labelColor = 'text-fuchsia-400';
    } else if (data.referenceType === 'CHARACTER_REFERENCE') {
        borderColor = 'border-amber-500/50';
        labelColor = 'text-amber-400';
    }

    return (
        <div className={`bg-[#1C1C1E] border ${borderColor} rounded-xl w-full h-full shadow-2xl group transition-all duration-300 flex flex-col relative`}>
            {selected && (
                <NodeResizer
                    minWidth={200}
                    minHeight={200}
                    lineClassName="border-blue-500/50"
                    handleClassName="bg-[#1C1C1E] border border-[#2C2C2E] rounded-sm w-2.5 h-2.5"
                />
            )}

            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#2C2C2E] bg-[#1a1a1c] rounded-t-xl flex-shrink-0 relative">
                <input
                    type="text"
                    value={data.label || 'Image'}
                    onChange={(e) => handleLabelChange(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()} // stop event propagation so typing doesn't delete the node
                    className="bg-transparent text-xs font-semibold text-gray-300 focus:outline-none focus:text-white border-b border-transparent focus:border-gray-800/80 w-[140px] truncate"
                />
                <div className="flex items-center gap-1">
                    <button
                        onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
                        className={`p-1 hover:bg-[#2C2C2E] rounded-md transition-colors ${iconColor} hover:text-red-400 group/btn`}
                        title="Delete Node"
                    >
                        <X className="w-3.5 h-3.5 group-hover/btn:scale-110 transition-transform" />
                    </button>
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={(e) => { e.stopPropagation(); setIsMenuOpen(!isMenuOpen); }}
                            className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-gray-300"
                            title="Options"
                        >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                        {isMenuOpen && (
                            <div className="absolute right-0 top-full mt-1 w-52 bg-[#1a1a1c] border border-[#2C2C2E] rounded-md shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                                {data.onSetThumbnail && data.imageUrl && (
                                    <div className="py-1 border-b border-[#2C2C2E]">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                data.onSetThumbnail?.(data.imageUrl!);
                                                setIsMenuOpen(false);
                                            }}
                                            className="w-full text-left px-3 py-1.5 text-xs text-amber-400 hover:bg-[#2C2C2E] hover:text-amber-300 transition-colors"
                                        >
                                            Set as Project Thumbnail
                                        </button>
                                    </div>
                                )}
                                <div className="py-1">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
                                        className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-[#2C2C2E] transition-colors"
                                    >
                                        Delete Node
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Body */}
            <div className="p-3 flex-1 min-h-0 flex flex-col bg-[#1C1C1E]">
                {data.isLoading ? (
                    <div className="w-full flex-1 rounded-lg border border-[#2C2C2E] flex flex-col items-center justify-center text-blue-400 bg-black/30">
                        <div className="relative flex items-center justify-center">
                            <Loader2 className="animate-spin h-8 w-8 text-blue-500" />
                            <div className="absolute h-8 w-8 rounded-full bg-blue-500/10 blur-sm"></div>
                        </div>
                        <span className="text-[10px] font-medium mt-3 text-blue-400/80 animate-pulse uppercase tracking-wider font-sans">Generating...</span>
                    </div>
                ) : data.imageUrl ? (
                    <div className="relative flex-1 w-full rounded-lg overflow-hidden bg-black/50 group/img">
                        <img src={resolvedImageUrl || data.imageUrl || undefined} alt="Reference" className="w-full h-full object-cover" draggable={false} />
                        {data.onRemove && (
                            <button
                                onClick={data.onRemove}
                                className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-red-500 text-white rounded-md opacity-0 group-hover/img:opacity-100 transition-all"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                ) : (
                    <button
                        onClick={data.onUpload}
                        className="w-full flex-1 rounded-lg border-2 border-dashed border-[#2C2C2E] flex flex-col items-center justify-center text-gray-400 hover:text-white hover:border-gray-500 transition-colors cursor-pointer"
                    >
                        <ImagePlus className="w-8 h-8 mb-2 opacity-50" />
                        <span className="text-xs font-medium">Add Image</span>
                    </button>
                )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 bg-[#1a1a1c] border-t border-[#2C2C2E] rounded-b-xl flex-shrink-0">
                <button onClick={data.onUpload} className="text-[10px] text-gray-400 hover:text-white transition-colors cursor-pointer">
                    + Add image
                </button>
            </div>

            {/* Out Handle */}
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#4ade80] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(74,222,128,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', right: '-9px', transform: 'translate(0, -50%)' }}
            />
        </div>
    );
}
