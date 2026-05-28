import { useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow, NodeResizer } from '@xyflow/react';
import { Plus, X, Loader2, Image, AlertTriangle, Check } from 'lucide-react';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';

function PreviewImage({ url, alt, className }: { url: string; alt: string; className?: string }) {
    const resolved = useResolvedImageUrl(url);
    return <img src={resolved || url || undefined} alt={alt} className={className} />;
}

export type TextIteratorItem = {
    id: string;
    text: string;
    checked: boolean;
    status: 'idle' | 'generating' | 'success' | 'error';
    resultUrl?: string;
};

export type TextIteratorNodeData = {
    items?: TextIteratorItem[];
    onChange?: (items: TextIteratorItem[]) => void;
};

export function TextIteratorNode({ id, data, selected }: NodeProps<any>) {
    const { deleteElements, setNodes } = useReactFlow();
    
    console.log(`[TextIteratorNode ${id}] rendering. Items count: ${data?.items?.length || 0}`, data?.items?.map((i: any) => i.text?.substring(0, 30)));

    // Default to at least one empty item
    const items: TextIteratorItem[] = data.items || [
        { id: `item-0-${Date.now()}`, text: '', checked: true, status: 'idle' }
    ];

    const updateItems = (newItems: TextIteratorItem[]) => {
        setNodes((nds) =>
            nds.map((node) => {
                if (node.id === id) {
                    return {
                        ...node,
                        data: {
                            ...node.data,
                            items: newItems
                        }
                    };
                }
                return node;
            })
        );
        if (data.onChange) {
            data.onChange(newItems);
        }
    };

    const handleTextChange = (itemId: string, text: string) => {
        const newItems = items.map((item) =>
            item.id === itemId ? { ...item, text } : item
        );
        updateItems(newItems);
    };

    const handleCheckboxChange = (itemId: string, checked: boolean) => {
        const newItems = items.map((item) =>
            item.id === itemId ? { ...item, checked } : item
        );
        updateItems(newItems);
    };

    const addItem = () => {
        const newItem: TextIteratorItem = {
            id: `item-${items.length}-${Date.now()}`,
            text: '',
            checked: true,
            status: 'idle'
        };
        updateItems([...items, newItem]);
    };

    const removeItem = (itemId: string) => {
        if (items.length > 1) {
            const newItems = items.filter((item) => item.id !== itemId);
            updateItems(newItems);
        }
    };

    const toggleSelectAll = () => {
        const allChecked = items.every((i) => i.checked);
        const newItems = items.map((item) => ({ ...item, checked: !allChecked }));
        updateItems(newItems);
    };

    const checkedCount = items.filter((i) => i.checked).length;
    const allChecked = items.every((i) => i.checked);

    return (
        <div className={`bg-[#1C1C1E] border ${selected ? 'border-purple-500 shadow-[0_0_15px_rgba(192,132,252,0.2)]' : 'border-[#2C2C2E]'} rounded-xl w-full h-full shadow-2xl group transition-all duration-300 flex flex-col relative`}>
            {selected && (
                <NodeResizer
                    minWidth={280}
                    minHeight={200}
                    lineClassName="border-purple-500/50"
                    handleClassName="bg-[#1C1C1E] border border-[#2C2C2E] rounded-sm w-2.5 h-2.5"
                />
            )}

            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#2C2C2E] bg-[#1a1a1c] rounded-t-xl flex-shrink-0">
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse" />
                    <div className="text-xs font-semibold text-gray-200 uppercase tracking-wider">Text Iterator</div>
                    <div className="text-[10px] bg-purple-950/40 text-purple-400 px-2 py-0.5 rounded-full border border-purple-900/50">
                        {checkedCount}/{items.length} Selected
                    </div>
                </div>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        deleteElements({ nodes: [{ id }] });
                    }}
                    className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-red-400 group/btn"
                    title="Delete Iterator Node"
                >
                    <X className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
            </div>

            {/* List Toolbar */}
            <div className="flex justify-between items-center px-4 py-1.5 border-b border-[#2C2C2E] bg-[#141415] text-[10px] text-gray-400 flex-shrink-0">
                <button
                    onClick={toggleSelectAll}
                    className="hover:text-white transition-colors flex items-center gap-1 font-medium"
                >
                    {allChecked ? 'Deselect All' : 'Select All'}
                </button>
                <span>Drag to move • Typing won't pan</span>
            </div>

            {/* Prompt List */}
            <div className="p-3 bg-[#1C1C1E] space-y-2.5 flex-1 min-h-0 overflow-y-auto custom-scrollbar nodrag nowheel">
                {items.map((item, index) => (
                    <div
                        key={item.id}
                        className="group/item flex items-start gap-2.5 bg-[#141415] border border-[#2C2C2E] rounded-lg p-2 hover:border-[#3C3C3E] transition-all relative overflow-visible"
                    >
                        {/* Checkbox */}
                        <div className="pt-1 flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={(e) => handleCheckboxChange(item.id, e.target.checked)}
                                className="w-3.5 h-3.5 rounded bg-transparent border-gray-600 text-purple-600 focus:ring-purple-500 focus:ring-offset-[#1C1C1E] cursor-pointer"
                            />
                        </div>

                        {/* Number Index */}
                        <div className="pt-1 text-[10px] font-mono text-gray-500 min-w-[14px]">
                            {(index + 1).toString().padStart(2, '0')}
                        </div>

                        {/* Text Input / Textarea */}
                        <div className="flex-1 min-w-0">
                            <textarea
                                value={item.text}
                                onChange={(e) => handleTextChange(item.id, e.target.value)}
                                placeholder="Enter prompt instructions..."
                                className="w-full bg-transparent text-xs text-gray-300 placeholder-gray-600 resize-none focus:outline-none h-[40px] leading-relaxed custom-scrollbar"
                                onKeyDown={(e) => e.stopPropagation()} // Prevents canvas delete/hotkeys
                                onWheelCapture={(e) => e.stopPropagation()} // Prevents canvas zooming
                                onBlur={(e) => { e.target.scrollTop = 0; }}
                            />
                        </div>

                        {/* Status & Preview Overlay */}
                        <div className="flex items-center gap-1.5 flex-shrink-0 pt-0.5 min-w-[20px] justify-end">
                            {item.status === 'generating' && (
                                <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                            )}
                            {item.status === 'error' && (
                                <span title="Generation Failed">
                                    <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                                </span>
                            )}
                            {item.status === 'success' && (
                                <span title="Image Generated Successfully">
                                    <Check className="w-4 h-4 text-emerald-400 font-bold" />
                                </span>
                            )}
                        </div>

                        {/* Delete Button (X) on Hover */}
                        {items.length > 1 && (
                            <button
                                onClick={() => removeItem(item.id)}
                                className="absolute top-1.5 right-1.5 p-0.5 bg-[#1C1C1E] border border-[#2C2C2E] hover:border-red-900/50 hover:bg-red-950/20 text-gray-500 hover:text-red-400 rounded-md transition-all opacity-0 group-hover/item:opacity-100"
                                title="Delete row"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {/* Footer */}
            <div className="px-3.5 py-2.5 bg-[#1a1a1c] border-t border-[#2C2C2E] flex justify-between items-center rounded-b-xl flex-shrink-0">
                <button
                    onClick={addItem}
                    className="text-[11px] font-medium text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1.5 px-2 py-1 hover:bg-[#2C2C2E] rounded-md"
                >
                    <Plus className="w-3.5 h-3.5" />
                    Add another item
                </button>
            </div>

            {/* In Handle (Connected from Creative Director Agent output source handle) */}
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#c084fc] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(192,132,252,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', left: '-9px', transform: 'translate(0, -50%)' }}
            />

            {/* Out Handle (Connected to GenerationNode input handle) */}
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={true}
                className="!w-[18px] !h-[18px] !bg-[#1a1a1c] !border-2 !border-[#c084fc] rounded-full z-50 hover:scale-110 transition-transform shadow-[0_0_12px_rgba(192,132,252,0.3)] relative after:content-[''] after:absolute after:-top-4 after:-bottom-4 after:-left-4 after:-right-4"
                style={{ top: '50%', right: '-9px', transform: 'translate(0, -50%)' }}
            />
        </div>
    );
}
