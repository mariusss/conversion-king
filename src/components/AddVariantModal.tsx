"use client";

import { useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import { AlertModal } from "@/components/ui/AlertModal";

interface AddVariantModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (name: string, attributes: Record<string, string>) => void;
}

export default function AddVariantModal({
    isOpen,
    onClose,
    onSubmit
}: AddVariantModalProps) {
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [attributes, setAttributes] = useState<Array<{ key: string; value: string }>>([
        { key: "size", value: "" },
        { key: "color", value: "" }
    ]);

    if (!isOpen) return null;

    const handleAddAttribute = () => {
        setAttributes([...attributes, { key: "", value: "" }]);
    };

    const handleRemoveAttribute = (index: number) => {
        setAttributes(attributes.filter((_, i) => i !== index));
    };

    const handleAttributeChange = (index: number, field: 'key' | 'value', value: string) => {
        const updated = [...attributes];
        updated[index][field] = value;
        setAttributes(updated);
    };

    const handleSubmit = () => {
        if (!name.trim()) {
            setError("Please enter a variant name");
            return;
        }

        const attributesObj: Record<string, string> = {};
        attributes.forEach(attr => {
            if (attr.key.trim() && attr.value.trim()) {
                attributesObj[attr.key.trim()] = attr.value.trim();
            }
        });

        onSubmit(name.trim(), attributesObj);

        // Reset form
        setName("");
        setAttributes([
            { key: "size", value: "" },
            { key: "color", value: "" }
        ]);
    };

    return (
        <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-xl shadow-2xl w-[500px] max-h-[80vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                    <h2 className="text-xl font-bold">Add New Variant</h2>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                    >
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6">
                    {/* Variant Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Variant Name *
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g., 32 oz, Red, Small"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* Attributes */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Variant Attributes
                        </label>
                        <div className="space-y-3">
                            {attributes.map((attr, index) => (
                                <div key={index} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={attr.key}
                                        onChange={(e) => handleAttributeChange(index, 'key', e.target.value)}
                                        placeholder="Attribute (e.g., size)"
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <input
                                        type="text"
                                        value={attr.value}
                                        onChange={(e) => handleAttributeChange(index, 'value', e.target.value)}
                                        placeholder="Value (e.g., 32 oz)"
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <button
                                        onClick={() => handleRemoveAttribute(index)}
                                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Remove"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={handleAddAttribute}
                            className="mt-3 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                        >
                            <Plus className="w-4 h-4" />
                            Add Custom Attribute
                        </button>
                    </div>

                    {/* Example */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="text-xs font-semibold text-blue-900 mb-2">Example</div>
                        <div className="text-xs text-blue-800 space-y-1">
                            <div>• <strong>Name:</strong> 32 oz</div>
                            <div>• <strong>Attributes:</strong> size = "32 oz", color = "Black"</div>
                            <div className="text-blue-600 mt-2">
                                This will generate images with "32 oz, Black" in AI prompts
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
                    >
                        Create Variant
                    </button>
                </div>
            </div>

            <AlertModal
                isOpen={!!error}
                onClose={() => setError(null)}
                title="Input Required"
                message={error || ""}
                variant="error"
            />
        </div>
    );
}
