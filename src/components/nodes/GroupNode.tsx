import { memo } from 'react';
import { Handle, Position, NodeProps, Node as ReactFlowNode } from '@xyflow/react';

export type GroupNodeData = {
    label?: string;
};

export function GroupNode({ id, data, selected }: NodeProps<ReactFlowNode<GroupNodeData, 'groupNode'>>) {
    return (
        <div className={`w-full h-full relative group/node rounded-2xl transition-all ${selected ? 'ring-2 ring-blue-500 bg-blue-500/10' : ''}`} style={{ backgroundColor: 'rgba(59, 130, 246, 0.05)', border: '2px dashed rgba(59, 130, 246, 0.5)' }}>

            {/* Optional Label */}
            {data.label && (
                <div className="absolute -top-8 left-0 text-gray-300 font-semibold text-sm tracking-wide">
                    {data.label}
                </div>
            )}

            {/* Target Handle (Left) */}
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={true}
                className="!w-[20px] !h-[20px] !bg-[#1C1C1E] !border-4 !border-blue-500 rounded-md z-50 hover:scale-110 transition-transform shadow-[0_0_15px_rgba(59,130,246,0.5)] flex items-center justify-center cursor-crosshair"
                style={{ top: '50%', left: '-10px', transform: 'translate(0, -50%)' }}
            />

            {/* Source Handle (Right) */}
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={true}
                className="!w-[20px] !h-[20px] !bg-[#1C1C1E] !border-4 !border-blue-500 rounded-md z-50 hover:scale-110 transition-transform shadow-[0_0_15px_rgba(59,130,246,0.5)] flex items-center justify-center cursor-crosshair"
                style={{ top: '50%', right: '-10px', transform: 'translate(0, -50%)' }}
            >
                <div className="w-[8px] h-[8px] rounded-sm bg-blue-400" />
            </Handle>
        </div>
    );
}

// Named export for our map in page.tsx
export default memo(GroupNode);
