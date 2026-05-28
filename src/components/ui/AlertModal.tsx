"use client";

import React, { useEffect, useState } from 'react';
import { X, AlertCircle, CheckCircle, Info, Ban } from 'lucide-react';

export type AlertVariant = 'error' | 'success' | 'info';

interface AlertModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    message: string | React.ReactNode;
    variant?: AlertVariant;
    onConfirm?: () => void;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
}

export function AlertModal({ isOpen, onClose, title, message, variant = 'info', onConfirm, confirmText = "Confirm", cancelText = "Cancel", isDestructive = false }: AlertModalProps) {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setIsVisible(true);
        } else {
            const timer = setTimeout(() => setIsVisible(false), 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    if (!isOpen && !isVisible) return null;

    // Variant Styles
    const styles = {
        error: {
            bar: "bg-gradient-to-r from-red-500 to-rose-500",
            iconBg: "bg-red-50",
            iconColor: "text-red-500",
            icon: Ban
        },
        success: {
            bar: "bg-gradient-to-r from-green-400 to-emerald-500",
            iconBg: "bg-green-50",
            iconColor: "text-green-500",
            icon: CheckCircle
        },
        info: {
            bar: "bg-gradient-to-r from-blue-400 to-indigo-500",
            iconBg: "bg-blue-50",
            iconColor: "text-blue-500",
            icon: Info
        }
    };

    const currentStyle = styles[variant];
    const Icon = currentStyle.icon;

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`}>
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className={`relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden transform transition-all duration-300 ${isOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'}`}>

                {/* Decorative Top Bar */}
                <div className={`absolute top-0 left-0 w-full h-1.5 ${currentStyle.bar}`}></div>

                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="p-8 text-center">
                    {/* Icon */}
                    <div className="mx-auto mb-5 relative">
                        <div className={`w-16 h-16 ${currentStyle.iconBg} rounded-full flex items-center justify-center mx-auto`}>
                            <Icon className={`w-8 h-8 ${currentStyle.iconColor}`} />
                        </div>
                    </div>

                    <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed mb-6">
                        {message}
                    </p>

                    {onConfirm ? (
                        <div className="flex gap-3">
                            <button
                                onClick={onClose}
                                className="flex-1 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                            >
                                {cancelText}
                            </button>
                            <button
                                onClick={() => {
                                    onConfirm();
                                    onClose();
                                }}
                                className={`flex-1 py-3 text-white rounded-xl font-bold shadow-md transition-all ${isDestructive ? 'bg-red-500 hover:bg-red-600 shadow-red-200' : 'bg-black hover:bg-gray-800'}`}
                            >
                                {confirmText}
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={onClose}
                            className="w-full py-3 bg-[#1f2937] text-white rounded-xl font-bold shadow-md hover:bg-black transition-all flex items-center justify-center"
                        >
                            Okay, got it
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
