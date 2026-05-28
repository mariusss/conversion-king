"use client";

import { useState } from "react";
import { Plus, ChevronDown, Trash2, Pencil, Check, X } from "lucide-react";
import { AlertModal } from "@/components/ui/AlertModal";

interface Variant {
    id: string;
    name: string;
    attributes: Record<string, string>;
    isDefault: boolean;
}

interface VariantSwitcherProps {
    variants: Variant[];
    activeVariantId: string;
    onSwitch: (variantId: string) => void;
    onAddVariant: () => void;
    onDelete?: (variantId: string) => void;
    onRename?: (variantId: string, newName: string) => void;
}

export default function VariantSwitcher({
    variants,
    activeVariantId,
    onSwitch,
    onAddVariant,
    onDelete,
    onRename
}: VariantSwitcherProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState("");

    // Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [variantToDelete, setVariantToDelete] = useState<Variant | null>(null);

    const activeVariant = variants.find(v => v.id === activeVariantId) || variants[0];

    // Reset edit state when closing
    const handleToggle = () => {
        setIsOpen(!isOpen);
        setEditingId(null);
    };

    const startEditing = (v: Variant) => {
        setEditingId(v.id);
        setEditName(v.name);
    };

    const saveEdit = (id: string) => {
        if (onRename && editName.trim()) {
            onRename(id, editName.trim());
        }
        setEditingId(null);
    };

    const confirmDelete = () => {
        if (onDelete && variantToDelete) {
            onDelete(variantToDelete.id);
        }
        setDeleteModalOpen(false);
        setVariantToDelete(null);
    };

    if (!activeVariant) return null;

    return (
        <div className="relative">
            <button
                onClick={handleToggle}
                className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors"
            >
                <span>{activeVariant.name}</span>
                {Object.keys(activeVariant.attributes).length > 0 && (
                    <span className="text-xs text-gray-500">
                        ({Object.values(activeVariant.attributes).join(', ')})
                    </span>
                )}
                <ChevronDown className="w-4 h-4 text-gray-500" />
            </button>

            {isOpen && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Dropdown */}
                    <div className="absolute top-full mt-2 left-0 bg-white rounded-xl shadow-xl border border-gray-200 py-2 min-w-[280px] z-20 overflow-hidden">
                        <div className="flex flex-col">
                            {variants.map((variant, index) => {
                                const isEditing = editingId === variant.id;
                                const isActive = variant.id === activeVariantId;

                                return (
                                    <div
                                        key={variant.id}
                                        className={`group relative flex items-center justify-between w-full px-4 py-3 border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors ${isActive ? 'bg-blue-50/50' : ''}`}
                                    >
                                        {/* Content Area */}
                                        {isEditing ? (
                                            <div className="flex items-center gap-2 w-full">
                                                <input
                                                    type="text"
                                                    value={editName}
                                                    onChange={(e) => setEditName(e.target.value)}
                                                    className="flex-1 text-sm border rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    autoFocus
                                                    onClick={(e) => e.stopPropagation()}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') saveEdit(variant.id);
                                                        if (e.key === 'Escape') setEditingId(null);
                                                    }}
                                                />
                                                <button onClick={() => saveEdit(variant.id)} className="p-1 hover:bg-green-100 rounded text-green-600"><Check className="w-3.5 h-3.5" /></button>
                                                <button onClick={() => setEditingId(null)} className="p-1 hover:bg-red-100 rounded text-red-600"><X className="w-3.5 h-3.5" /></button>
                                            </div>
                                        ) : (
                                            <>
                                                <div
                                                    className="flex-1 cursor-pointer"
                                                    onClick={() => {
                                                        onSwitch(variant.id);
                                                        setIsOpen(false);
                                                    }}
                                                >
                                                    <div className={`text-sm font-medium ${isActive ? 'text-blue-700' : 'text-gray-900'}`}>{variant.name}</div>
                                                    {Object.keys(variant.attributes).length > 0 && (
                                                        <div className="text-xs text-gray-500 mt-0.5">
                                                            {Object.values(variant.attributes).join(', ')}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Actions */}
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {onRename && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                startEditing(variant);
                                                            }}
                                                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                            title="Rename"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                    {onDelete && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setVariantToDelete(variant);
                                                                setDeleteModalOpen(true);
                                                                setIsOpen(false);
                                                            }}
                                                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                                            title="Delete"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="p-2 border-t border-gray-100 mt-1 bg-gray-50/50">
                            <button
                                onClick={() => {
                                    onAddVariant();
                                    setIsOpen(false);
                                }}
                                className="w-full px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors flex items-center justify-center gap-2 font-medium border border-dashed border-blue-200 hover:border-blue-300"
                            >
                                <Plus className="w-4 h-4" />
                                Add New Variant
                            </button>
                        </div>
                    </div>
                </>
            )}

            <AlertModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                title="Delete Variant?"
                message={`Are you sure you want to delete "${variantToDelete?.name}"? this action cannot be undone.`}
                variant="error"
                onConfirm={confirmDelete}
                confirmText="Delete Variant"
                cancelText="Cancel"
                isDestructive={true}
            />
        </div>
    );
}
