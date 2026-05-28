"use client";

import { RefreshCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface RecreateButtonProps {
    imageUrl: string;
    onRecreate: () => void;
    className?: string;
}

export function RecreateButton({ imageUrl, onRecreate, className }: RecreateButtonProps) {
    return (
        <button
            onClick={(e) => {
                e.stopPropagation();
                onRecreate();
            }}
            className={cn(
                "p-1.5 bg-white/90 rounded-full text-purple-600 transition-opacity hover:bg-purple-50 hover:text-purple-700 shadow-sm cursor-pointer z-20",
                className
            )}
            title="Recreate with same references"
        >
            <RefreshCcw className="w-3.5 h-3.5" />
        </button>
    );
}

