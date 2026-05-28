"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface Variant {
    id: string;
    name: string;
    attributes: Record<string, string>;
    isDefault: boolean;
}

interface VariantContextType {
    variants: Variant[];
    activeVariantId: string;
    setActiveVariantId: (id: string) => void;
    refreshVariants: () => void;
}

const VariantContext = createContext<VariantContextType | null>(null);

export function useVariantContext() {
    const context = useContext(VariantContext);
    if (!context) {
        throw new Error("useVariantContext must be used within VariantProvider");
    }
    return context;
}

export function VariantProvider({ asin, children }: { asin: string; children: ReactNode }) {
    const [variants, setVariants] = useState<Variant[]>([]);
    const [activeVariantId, setActiveVariantId] = useState<string>('default');

    const refreshVariants = () => {
        fetch(`/api/products/${asin}/variants`)
            .then(res => res.json())
            .then(data => {
                setVariants(data.variants || []);
                setActiveVariantId(data.activeVariant || 'default');
            })
            .catch(err => console.error('Failed to load variants:', err));
    };

    useEffect(() => {
        refreshVariants();
    }, [asin]);

    return (
        <VariantContext.Provider value={{ variants, activeVariantId, setActiveVariantId, refreshVariants }}>
            {children}
        </VariantContext.Provider>
    );
}
