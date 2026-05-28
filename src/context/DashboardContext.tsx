"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// Types
interface Product {
    asin: string;
    title: string;
    image: string;
    loading?: boolean;
    rating?: number;
    reviews?: number;
}

interface ScrapingJob {
    asin: string;
    progress: number;
    status: string;
}

interface DashboardContextType {
    products: Product[];
    setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
    scrapingJob: ScrapingJob | null;
    startScraping: (asin: string) => Promise<void>;
    deleteProduct: (asin: string) => Promise<void>;
    isConnected: boolean;
}

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export function DashboardProvider({ children }: { children: ReactNode }) {
    const [products, setProducts] = useState<Product[]>([]);
    const [scrapingJob, setScrapingJob] = useState<ScrapingJob | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    // Initial Load
    useEffect(() => {
        const loadProducts = () => {
            fetch('/api/products')
                .then(res => res.json())
                .then(serverData => {
                    setProducts(currentProducts => {
                        const optimisticItems = currentProducts.filter(p => p.loading && !serverData.find((s: any) => s.asin === p.asin));
                        return [...serverData, ...optimisticItems];
                    });
                })
                .catch(err => console.error("Failed to load products", err));
        };

        loadProducts();

        fetch('/api/auth/status')
            .then(res => res.json())
            .then(data => setIsConnected(data.connected));
    }, []);

    // Polling Logic
    useEffect(() => {
        if (!scrapingJob) return;

        const interval = setInterval(() => {
            fetch(`/api/status/${scrapingJob.asin}`)
                .then(res => res.json())
                .then(data => {
                    setScrapingJob(prev => prev ? { ...prev, progress: data.percent, status: data.message } : null);

                    if (data.percent >= 100) {
                        clearInterval(interval);
                        setScrapingJob(null);

                        // Refresh products to get final data
                        fetch('/api/products')
                            .then(res => res.json())
                            .then(data => setProducts(data));
                    }
                })
                .catch(err => console.error("Polling error", err));
        }, 1000);

        return () => clearInterval(interval);
    }, [scrapingJob?.asin]);

    // Actions
    const startScraping = async (asin: string) => {
        // Optimistic Add
        if (!products.find(p => p.asin === asin)) {
            setProducts(prev => [...prev, { asin, title: "Loading...", image: "", loading: true }]);
        }

        setScrapingJob({ asin, progress: 0, status: "Initializing..." });

        try {
            await fetch('/api/scrape', {
                method: 'POST',
                body: JSON.stringify({ asin })
            });
        } catch (error) {
            console.error("Failed to start scrape", error);
            setScrapingJob(null);
            setProducts(prev => prev.filter(p => p.asin !== asin));
            alert("Failed to start scrape");
        }
    };

    const deleteProduct = async (asin: string) => {
        setProducts(prev => prev.filter(p => p.asin !== asin));
        try {
            await fetch(`/api/products/${asin}`, { method: 'DELETE' });
        } catch (err) {
            console.error("Delete failed", err);
            // standardized alert or toast could go here
        }
    };

    return (
        <DashboardContext.Provider value={{
            products,
            setProducts,
            scrapingJob,
            startScraping,
            deleteProduct,
            isConnected
        }}>
            {children}
        </DashboardContext.Provider>
    );
}

export function useDashboard() {
    const context = useContext(DashboardContext);
    if (context === undefined) {
        throw new Error('useDashboard must be used within a DashboardProvider');
    }
    return context;
}
