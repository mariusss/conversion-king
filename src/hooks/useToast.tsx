"use client";

import { useState, useCallback } from "react";
import type { ToastType } from "@/components/ui/Toast";

interface ToastMessage {
    id: string;
    message: string;
    type: ToastType;
}

export function useToast() {
    const [toasts, setToasts] = useState<ToastMessage[]>([]);

    const showToast = useCallback((message: string, type: ToastType = "info") => {
        const id = Math.random().toString(36).substring(7);
        setToasts((prev) => [...prev, { id, message, type }]);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            removeToast(id);
        }, 4000);

        return id;
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    const success = useCallback((message: string) => {
        return showToast(message, "success");
    }, [showToast]);

    const error = useCallback((message: string) => {
        return showToast(message, "error");
    }, [showToast]);

    const info = useCallback((message: string) => {
        return showToast(message, "info");
    }, [showToast]);

    return {
        toasts,
        showToast,
        removeToast,
        success,
        error,
        info,
    };
}
