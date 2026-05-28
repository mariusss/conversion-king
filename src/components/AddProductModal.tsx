import React, { useState, useEffect, useRef } from 'react';
import { X, ArrowRight, Loader } from 'lucide-react';

interface AddProductModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (asin: string) => void;
}

export default function AddProductModal({ isOpen, onClose, onSubmit }: AddProductModalProps) {
    const [asin, setAsin] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-focus input when modal opens
    useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    const handleSubmit = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (asin.trim()) {
            onSubmit(asin.trim());
            setAsin('');
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop with blur */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all scale-100">

                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-gray-900">Add New Product</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-colors rounded-full p-1 hover:bg-gray-100"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6">
                    <p className="text-sm text-gray-500 mb-4">
                        Enter the Amazon ASIN to start analyzing visual conversion data.
                    </p>

                    <form onSubmit={handleSubmit}>
                        <div className="relative">
                            <input
                                ref={inputRef}
                                type="text"
                                value={asin}
                                onChange={(e) => setAsin(e.target.value)}
                                placeholder="e.g. B0D2GDLTXH"
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-gray-900 placeholder-gray-400 font-mono"
                            />
                        </div>
                    </form>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t border-gray-100">
                    <button
                        onClick={onClose}
                        className="px-4 py-2text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => handleSubmit()}
                        disabled={!asin.trim()}
                        className={`px-6 py-2 rounded-lg text-sm font-bold text-white flex items-center gap-2 shadow-sm transition-all ${asin.trim()
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90 hover:shadow-md'
                                : 'bg-gray-300 cursor-not-allowed'
                            }`}
                    >
                        Analyze Product
                        <ArrowRight size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}
