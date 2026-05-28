"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface PremiumScannerProps {
    isGenerating: boolean;
    imageUrl?: string;
    className?: string; // Additional classes
    children?: React.ReactNode; // The content to reveal (usually the image)
}

export function PremiumScanner({ isGenerating, imageUrl, className, children }: PremiumScannerProps) {
    const [scanState, setScanState] = useState<'idle' | 'scanning' | 'revealing' | 'done'>('idle');

    useEffect(() => {
        if (isGenerating) {
            setScanState('scanning');
        } else if (!isGenerating && imageUrl && scanState === 'scanning') {
            setScanState('revealing');
            // Allow reveal animation to play out before setting to done
            const timer = setTimeout(() => setScanState('done'), 1500);
            return () => clearTimeout(timer);
        } else if (!isGenerating && !imageUrl) {
            setScanState('idle');
        }
    }, [isGenerating, imageUrl, scanState]);

    return (
        <div className={cn("relative w-full h-full overflow-hidden rounded-xl bg-gray-50", className)}>

            {/* CONTENT LAYER */}
            {/* We always render children, but we mask them during the process */}
            <div className="absolute inset-0 w-full h-full">
                {children}
            </div>

            {/* SCANNING OVERLAY (The "Void") */}
            {/* This sits on top while scanning */}
            <AnimatePresence>
                {(scanState === 'scanning' || scanState === 'revealing') && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, transition: { duration: 0.5, delay: 0.2 } }}
                        className="absolute inset-0 z-20 pointer-events-none"
                    >
                        {/* 1. The Mask Container */}
                        {/* 
                            Logic: 
                            - During 'scanning': The "void" (black) covers everything.
                            - During 'revealing': The void slides away (or mask expands).
                        */}
                        <div className="absolute inset-0 overflow-hidden">

                            {/* THE MASK (Background + Noise) - Slides away to reveal image */}
                            <motion.div
                                className="absolute inset-0 bg-gray-900 z-10"
                                initial={{ x: "0%" }}
                                animate={
                                    scanState === 'revealing' ? { x: "100%" } : { x: "0%" }
                                }
                                transition={
                                    scanState === 'revealing' ? { duration: 1.2, ease: "easeInOut" } : { duration: 0 }
                                }
                            >
                                {/* NOISE TEXTURE (Moves with the mask) */}
                                <div className="absolute inset-0 opacity-20"
                                    style={{
                                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
                                    }}
                                />
                            </motion.div>

                            {/* THE BEAM (Sits on TOP of mask, z-20) */}
                            <motion.div
                                className="absolute top-0 bottom-0 w-[4px] bg-gradient-to-b from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_2px_rgba(34,211,238,0.8)] z-20"
                                initial={{ left: "0%", opacity: 1 }}
                                animate={
                                    scanState === 'scanning'
                                        ? { left: ["0%", "100%", "0%"], opacity: 1 }
                                        : { left: "150%", opacity: 0 } // Reveal: Move completely off-screen and fade out
                                }
                                transition={
                                    scanState === 'scanning'
                                        ? { duration: 3, repeat: Infinity, ease: "linear" }
                                        : { duration: 1.2, ease: "easeInOut" }
                                }
                            >
                                {/* PARTICLE EMITTER (Visual only) */}
                                <div className="absolute top-1/2 -translate-y-1/2 -left-[50px] w-[100px] h-[200px] bg-cyan-500/20 blur-3xl rounded-full mix-blend-screen" />
                            </motion.div>

                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* LOADING TEXT (Floating) */}
            <AnimatePresence>
                {scanState === 'scanning' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute bottom-6 left-6 z-30 flex items-center gap-3"
                    >
                        <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span className="text-xs font-mono text-cyan-400 tracking-widest uppercase">
                            Constructing Visuals
                        </span>
                    </motion.div>
                )}
            </AnimatePresence>

        </div>
    );
}

// Helper to wrap content
export function ScannerWrapper({ isGenerating, children }: { isGenerating: boolean, children: React.ReactNode }) {
    return (
        <PremiumScanner isGenerating={isGenerating}>
            {children}
        </PremiumScanner>
    )
}
