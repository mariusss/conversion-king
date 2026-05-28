"use client";

import { X, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "info";

interface ToastProps {
    message: string;
    type: ToastType;
    onClose: () => void;
    duration?: number;
}

export function Toast({ message, type, onClose, duration = 4000 }: ToastProps) {
    useEffect(() => {
        if (duration > 0) {
            const timer = setTimeout(onClose, duration);
            return () => clearTimeout(timer);
        }
    }, [duration, onClose]);

    const getIcon = () => {
        switch (type) {
            case "success":
                return <CheckCircle2 className="w-5 h-5" />;
            case "error":
                return <AlertCircle className="w-5 h-5" />;
            case "info":
                return <Info className="w-5 h-5" />;
        }
    };

    const getStyles = () => {
        switch (type) {
            case "success":
                return "bg-gradient-to-r from-green-600 to-emerald-600 text-white border-green-400";
            case "error":
                return "bg-gradient-to-r from-red-600 to-rose-600 text-white border-red-400";
            case "info":
                return "bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400";
        }
    };

    return (
        <div
            className={cn(
                "fixed top-6 right-6 z-[9999] flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl border-2 backdrop-blur-sm",
                "animate-in slide-in-from-top-5 fade-in duration-300",
                getStyles()
            )}
            role="alert"
        >
            <div className="flex-shrink-0">
                {getIcon()}
            </div>
            <div className="flex-1">
                <p className="text-sm font-semibold leading-relaxed">
                    {message}
                </p>
            </div>
            <button
                onClick={onClose}
                className="flex-shrink-0 p-1 rounded-full hover:bg-white/20 transition-colors"
                aria-label="Close notification"
            >
                <X className="w-4 h-4" />
            </button>
        </div>
    );
}

// Toast Container for managing multiple toasts
interface ToastMessage {
    id: string;
    message: string;
    type: ToastType;
}

interface ToastContainerProps {
    toasts: ToastMessage[];
    onRemove: (id: string) => void;
}

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
    return (
        <div className="fixed top-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
            {toasts.map((toast, index) => (
                <div
                    key={toast.id}
                    className="pointer-events-auto"
                    style={{
                        animation: `slideInFromTop 0.3s ease-out forwards`,
                        animationDelay: `${index * 0.1}s`,
                    }}
                >
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => onRemove(toast.id)}
                    />
                </div>
            ))}
        </div>
    );
}
