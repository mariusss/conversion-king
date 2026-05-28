import { useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow, NodeResizer } from '@xyflow/react';
import { Plus, X } from 'lucide-react';

export type PromptNodeData = {
    prompt?: string; // Legacy support
    prompts?: string[]; // Array of prompts for tabs
    onChange?: (prompts: string[]) => void;
};

export function PromptNode({ id, data, selected }: NodeProps<any>) {
    const [activeTab, setActiveTab] = useState(0);
    const { deleteElements } = useReactFlow();

    // Ensure we have an array to work with, migrating legacy `prompt` string if needed
    const prompts = data.prompts || (data.prompt !== undefined ? [data.prompt] : ['']);

    const handleTextChange = (text: string) => {
        const newPrompts = [...prompts];
        newPrompts[activeTab] = text;
        data.onChange?.(newPrompts);
    };

    const addTab = () => {
        if (prompts.length < 10) {
            const newPrompts = [...prompts, ''];
            data.onChange?.(newPrompts);
            setActiveTab(newPrompts.length - 1);
        }
    };

    const removeTab = (index: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (prompts.length > 1) {
            const newPrompts = prompts.filter((_: string, i: number) => i !== index);
            data.onChange?.(newPrompts);
            if (activeTab >= index && activeTab > 0) {
                setActiveTab(activeTab - 1);
            }
        }
    };

    return (
        <div className={`bg-[#1C1C1E] border ${selected ? 'border-blue-500' : 'border-[#2C2C2E]'} rounded-xl w-full h-full shadow-2xl group transition-all duration-300 flex flex-col relative`}>
            {selected && (
                <NodeResizer
                    minWidth={240}
                    minHeight={180}
                    lineClassName="border-blue-500/50"
                    handleClassName="bg-[#1C1C1E] border border-[#2C2C2E] rounded-sm w-2.5 h-2.5"
                />
            )}

            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#2C2C2E] bg-[#1a1a1c] rounded-t-xl flex-shrink-0">
                <div className="text-xs font-semibold text-gray-300">Prompt Node</div>
                <button
                    onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
                    className="p-1 hover:bg-[#2C2C2E] rounded-md transition-colors text-gray-500 hover:text-red-400 group/btn"
                >
                    <X className="w-3.5 h-3.5 group-hover/btn:scale-110 transition-transform" />
                </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[#2C2C2E] bg-[#141415] overflow-x-auto no-scrollbar flex-shrink-0">
                {prompts.map((_: string, index: number) => (
                    <div
                        key={index}
                        onClick={() => setActiveTab(index)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-medium border-r border-[#2C2C2E] cursor-pointer min-w-[60px] max-w-[80px] transition-colors
                            ${activeTab === index ? 'bg-[#1C1C1E] text-white border-b border-b-[#1C1C1E] -mb-[1px]' : 'text-gray-500 hover:text-gray-300 hover:bg-[#1a1a1c]'}`}
                    >
                        <span className="truncate flex-1">Prompt {index + 1}</span>
                        {prompts.length > 1 && (
                            <button onClick={(e) => removeTab(index, e)} className="hover:text-red-400">
                                <X className="w-3 h-3" />
                            </button>
                        )}
                    </div>
                ))}
                {prompts.length < 10 && (
                    <button
                        onClick={addTab}
                        className="px-3 py-1.5 text-gray-500 hover:text-white hover:bg-[#1a1a1c] transition-colors cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            {/* Body */}
            <div className="p-4 bg-[#1C1C1E] flex-1 flex flex-col min-h-0 rounded-b-xl">
                <textarea
                    className="w-full flex-1 bg-transparent text-[13px] leading-relaxed text-gray-300 placeholder-gray-600 resize-none focus:outline-none nowheel nodrag overflow-y-auto custom-scrollbar"
                    placeholder={`Enter style instructions for Prompt ${activeTab + 1}...`}
                    value={prompts[activeTab]}
                    onChange={(e) => handleTextChange(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()} // Let user type without triggering canvas events
                    onWheelCapture={(e) => e.stopPropagation()} // Let user scroll inside textarea
                />
            </div>

            {/* Out Handle */}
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
