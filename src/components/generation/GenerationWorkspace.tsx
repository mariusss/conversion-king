"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { GenerationSidebar } from "./GenerationSidebar";
import { GenerationContent, GenerationResult } from "./GenerationContent";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/useToast";
import { ToastContainer } from "@/components/ui/Toast";
import { AlertModal, AlertVariant } from "../ui/AlertModal";
import { PromptComposer } from "@/lib/PromptComposer";
import { DesignDirector } from "@/lib/DesignDirector";
import { StrategyValidator } from "@/lib/StrategyValidator";
import { GenerationStrategy, ReferenceRule, MarketingRole, DesignRestraintLevel } from "@/lib/types";
import { GenerationStrategyPanel } from "./GenerationStrategyPanel";
import { StrategyPanel } from "./StrategyPanel";
import { StyleDescription } from "@/lib/VisionInterpreter";

interface GenerationWorkspaceProps {
    data: GenerationResult;
    // Global Font Props
    fontHeading: string;
    setFontHeading: (font: string) => void;
    fontSecondary: string;
    setFontSecondary: (font: string) => void;

    // Global Image Props
    mainImage: string | null;
    setMainImage: (img: string | null) => void;
    visualStyleImage: string | null;
    setVisualStyleImage: (img: string | null) => void;
    // Extended Refs
    angleImage?: string | null; setAngleImage?: (img: string | null) => void;
    backImage?: string | null; setBackImage?: (img: string | null) => void;
    scaleImage?: string | null; setScaleImage?: (img: string | null) => void;
    detailImage?: string | null; setDetailImage?: (img: string | null) => void;
    textureImage?: string | null; setTextureImage?: (img: string | null) => void;
    typographyImage?: string | null; setTypographyImage?: (img: string | null) => void;
    characterImage?: string | null; setCharacterImage?: (img: string | null) => void; // NEW: Character Reference
    // Update Callback
    onUpdate?: (updatedData: GenerationResult) => void;
    // Context
    asin?: string;
    variantId?: string; // NEW: Variant ID for variant-aware generation
    globalInstructions?: string; // NEW: Global instructions to apply to all images
    // Recreate callback and restored settings
    onRecreate?: (imageUrl: string) => void; // NEW: Recreate image with same references
    recreatedSettings?: { // NEW: Settings restored from recreate feature
        prompt?: string;
        localInstructions?: string;
        globalInstructions?: string;
        isTextFree?: boolean;
    } | null;
    styleDescription: StyleDescription | null; // NEW: Lifted state prop
    productName?: string; // NEW: Explicit Identity Grounding
}

export function GenerationWorkspace({
    data,
    fontHeading,
    setFontHeading,
    fontSecondary,
    setFontSecondary,
    mainImage,
    setMainImage,
    visualStyleImage,
    setVisualStyleImage,
    // Extended Refs
    angleImage, setAngleImage,
    backImage, setBackImage,
    scaleImage, setScaleImage,
    detailImage, setDetailImage,
    textureImage, setTextureImage,
    typographyImage, setTypographyImage,
    characterImage, setCharacterImage, // NEW
    onUpdate,
    asin,
    variantId, // NEW: Variant ID
    globalInstructions, // NEW: Global instructions
    onRecreate, // NEW: Recreate callback
    recreatedSettings, // NEW: Restored settings from recreate
    styleDescription, // NEW: Prop from parent
    productName // Destructure
}: GenerationWorkspaceProps) {
    // --- Local State for this Workspace ---
    const [activeTab, setActiveTab] = useState<'image' | 'text'>('image');

    // Local Preview State (Temporary for hover)
    const [previewFontHeading, setPreviewFontHeading] = useState<string | null>(null);
    const [previewFontSecondary, setPreviewFontSecondary] = useState<string | null>(null);

    // Interaction
    const [editTrigger, setEditTrigger] = useState(0);
    const [isGenerating, setIsGenerating] = useState(false);

    // NEW: Design Restraint Level (Default: Editorial)
    const [designRestraint, setDesignRestraint] = useState<DesignRestraintLevel>('EDITORIAL');

    // NEW: Batch Target Images
    const [batchTargetImages, setBatchTargetImages] = useState<string[]>([]);

    // Alert Modal State
    const [alertState, setAlertState] = useState<{ isOpen: boolean; title: string; message: string; variant: AlertVariant }>({
        isOpen: false,
        title: "",
        message: "",
        variant: "error"
    });

    const { toasts, success, removeToast } = useToast();

    const showAlert = (title: string, message: string, variant: AlertVariant = 'error') => {
        setAlertState({ isOpen: true, title, message, variant });
    };

    // --- PROMPT CONSTRUCTION HELPER (Matches API Logic) ---
    // Style Description is now passed as Prop (derived in Parent once)

    // --- INTELLIGENCE ENGINE INTEGRATION ---
    const compileStrategy = useCallback((): GenerationStrategy => {
        // 1. DETERMINE MODE
        const isCatalogMode = data.id === 'gen-main';
        const mode = isCatalogMode ? 'CATALOG' : 'LIFESTYLE';

        // 2. DETERMINE ROLE
        let role: MarketingRole = (data.holisticItem?.role as MarketingRole) || 'TRUST_ANCHOR';

        // Fallback defaults if no holistic role found (Legacy support)
        if (!data.holisticItem?.role) {
            if (isCatalogMode) role = 'DESIRE_AMPLIFIER';
            else if (scaleImage) role = 'CAPABILITY_PROOF';
            else if (detailImage) role = 'TRUST_ANCHOR';
        }

        // 3. COMPILE REFERENCES
        const activeReferences: ReferenceRule[] = [];
        // CRITICAL FIX: Add Main Image to References so PromptComposer knows about it!
        if (mainImage) activeReferences.push({ type: 'PRODUCT_GEOMETRY', imageUrl: mainImage, isRequired: true, strength: 1.0 });
        if (angleImage) activeReferences.push({ type: 'CAMERA_ANGLE', imageUrl: angleImage, isRequired: true, strength: 1.0 });
        if (scaleImage) activeReferences.push({ type: 'SCALE_REFERENCE', imageUrl: scaleImage, isRequired: true, strength: 1.0 });
        if (detailImage) activeReferences.push({ type: 'DETAIL_MACRO', imageUrl: detailImage, isRequired: true, strength: 1.0 });
        if (textureImage) activeReferences.push({ type: 'BRAND_STYLE', imageUrl: textureImage, isRequired: true, strength: 0.8 }); // Texture often used as style
        if (visualStyleImage && !isCatalogMode) activeReferences.push({ type: 'BRAND_STYLE', imageUrl: visualStyleImage, isRequired: true, strength: 1.0 });

        if (typographyImage) activeReferences.push({ type: 'TYPOGRAPHY', imageUrl: typographyImage, isRequired: true, strength: 1.0 }); // Explicit Typography Reference
        if (characterImage) activeReferences.push({ type: 'CHARACTER_REFERENCE', imageUrl: characterImage, isRequired: true, strength: 1.0 }); // NEW: Character consistency

        // 4. TEXT OVERLAY (Auto-Fill Default if Missing)
        // PRIORITY: User Edits (data.holisticItem.overlay_text) -> Default Fallback
        let overlay = data.holisticItem?.overlay_text;

        // DEBUG: Inspect Strategy Data for Text Quality
        console.log(`[Workspace ${data.id}] Holistic Item:`, data.holisticItem);
        console.log(`[Workspace ${data.id}] Overlay Text:`, overlay);

        // Only inject default if NO overlay exists at all
        if (!overlay && !isCatalogMode) {
            // Fix "No Text" issue: Generate smart default text if none exists
            // FALLBACK PRIORITY: Item Title -> Content Strategy -> Role -> Product Name
            const fallbackHeadline = data.holisticItem?.title ||
                data.holisticItem?.content_strategy ||
                (data.holisticItem?.role ? data.holisticItem.role.replace(/_/g, ' ') : null) ||
                productName ||
                "Premium Product";

            overlay = {
                headline: fallbackHeadline,
                subheading: "Experience the difference",
                callouts: [], // REMOVE DEFAULT CALLOUTS to prevent forcing Infographic/Icons mode
                trust_badges: []
            };
        }

        // 5. VISUAL BRIEF
        // For MAIN IMAGES: Clear the visual brief to let CTR-focused mode instructions dominate.
        // The mode instruction (lines 100-143 in PromptComposer.ts) already contains comprehensive
        // composition guidance. Legacy visual_brief data often contradicts the new CTR strategy.
        let brief = data.holisticItem?.visual_brief || data.prompt || "High-quality product photography";

        if (isCatalogMode) {
            // ALWAYS override for catalog mode - no fragile pattern matching needed.
            // The mode instruction handles: product dominance, diagonal energy, conditional props, badges.
            brief = "";
        }

        return {
            role,
            mode,
            visualBrief: brief,
            activeReferences,
            activeFonts: {
                heading: fontHeading,
                secondary: fontSecondary
            },
            textOverlay: overlay,
            hasTypographyReference: !!typographyImage, // NEW: Flag to skip font names in prompt
            // NEW: DESIGN INTENT LAYER (Architecture Upgrade)
            designIntent: DesignDirector.createIntent(role, overlay, designRestraint, data.holisticItem?.design_tokens),
            // RESTORED INSIGHTS
            styleDescription: styleDescription || undefined,
            productName: productName || "Product", // MANDATORY: Fallback if missing, but should be passed
            globalInstructions: globalInstructions // NEW: Pass Global Rules to Strategy
        };
    }, [data.id, data.holisticItem, data.prompt, scaleImage, detailImage, angleImage, textureImage, visualStyleImage, fontHeading, fontSecondary, typographyImage, backImage, characterImage, styleDescription, designRestraint, mainImage, productName]);


    // Initialize Generation Prompt
    const [generationPrompt, setGenerationPrompt] = useState(() => {
        // PERMANENT FIX: Use existing prompt if available (from history/persistence)
        if (data.prompt && data.prompt.length > 0) return data.prompt;

        // If manual mode (no holisticItem) and no prompt, start EMPTY.
        if (!data.holisticItem) return "";
        return PromptComposer.compose(compileStrategy());
    });
    const [isPromptDirty, setIsPromptDirty] = useState(() => {
        // PERMANENT FIX: If we have a prompt (restored), treat it as 'dirty' to prevent auto-overwrite
        return !!(data.prompt && data.prompt.length > 0);
    });

    // Track previous ID to detect slot changes
    const prevSlotIdRef = useRef(data.id);

    // Synch Prompt when Data Changes (e.g. switching history items or strategy update)
    useEffect(() => {
        const hasSlotChanged = prevSlotIdRef.current !== data.id;

        if (hasSlotChanged) {
            // SLOT SWITCH: Force Reset
            // 1. Update Ref
            prevSlotIdRef.current = data.id;
            // 2. Clear Dirty Flag (New slot = fresh start)
            setIsPromptDirty(false);

            // 3. Load Existing Prompt OR Force New Strategy
            // If the slot has a prompt (history item), USE IT.
            // 3. Load Existing Prompt OR Force New Strategy
            // If the slot has a prompt (history item), USE IT.
            if (data.prompt && data.prompt.length > 5) { // Simple check for non-empty
                setGenerationPrompt(data.prompt);
                setEditTrigger(Date.now());
            } else {
                // MANUAL MODE CHECK: If no holistic item, start EMPTY.
                if (!data.holisticItem) {
                    setGenerationPrompt("");
                    setEditTrigger(Date.now());
                } else {
                    const strategy = compileStrategy();
                    setGenerationPrompt(PromptComposer.compose(strategy));
                    setEditTrigger(Date.now());
                }
            }
        } else {
            // SAME SLOT: CRITICAL - If prompt is dirty (user edited), DO NOT TOUCH IT.
            // Even if data.prompt updates in the background, we trust the local state 'generationPrompt'.
            if (!isPromptDirty) {
                const strategy = compileStrategy();
                setGenerationPrompt(PromptComposer.compose(strategy));
            }
        }
    }, [data.id]); // REMOVE compileStrategy and isPromptDirty dependencies to prevent unnecessary runs?
    // BETTER: Keep dependencies but trust the logic. The logic is sound: if !isPromptDirty, update.
    // BUT wait, if isPromptDirty is FALSE, and data.prompt changes (e.g. from history), we SHOULD update.
    // The problem is if data.prompt changes to something unwanted.

    // RE-FACTOR:
    // Only trigger this effect on explicitly safe dependencies.
    // We want to update prompt when:
    // 1. Slot changes (data.id) -> Reset
    // 2. Strategy changes (compileStrategy) -> Update IF NOT DIRTY
    // 3. Data.prompt changes (e.g. loaded from history) -> Update IF NOT DIRTY ??
    // Actually, if data.prompt changes, it means we loaded a new state.

    // LET'S SIMPLIFY:
    // We only want to auto-update the prompt from strategy if the user hasn't touched it.
    // If the user has touched it, we KEEP what the user typed.
    // The only exception is if we switch slots.

    // The logic inside is correct: if (!isPromptDirty). 
    // So why did it reset?
    // Maybe isPromptDirty became false?

    // I will add a REF to track isPromptDirty to be absolutely sure we don't have a closure staleness issue.
    const isPromptDirtyRef = useRef(isPromptDirty);
    useEffect(() => { isPromptDirtyRef.current = isPromptDirty; }, [isPromptDirty]);

    useEffect(() => {
        const hasSlotChanged = prevSlotIdRef.current !== data.id;

        if (hasSlotChanged) {
            // ... (same as before)
            prevSlotIdRef.current = data.id;
            setIsPromptDirty(false);
            isPromptDirtyRef.current = false;

            if (data.prompt && data.prompt.length > 5) {
                setGenerationPrompt(data.prompt);
                setEditTrigger(Date.now());
            } else {
                const strategy = compileStrategy();
                setGenerationPrompt(PromptComposer.compose(strategy));
                setEditTrigger(Date.now());
            }
        } else {
            // SAME SLOT: CRITICAL - If prompt is dirty (user edited), DO NOT TOUCH IT.
            // Even if data.prompt updates in the background, we trust the local state 'generationPrompt'.
            if (!isPromptDirtyRef.current) {
                // MANUAL MODE CHECK: If no holistic item, DO NOT auto-generate. 
                // Keep it empty or whatever the user has (if not dirty, it's empty).
                if (!data.holisticItem) {
                    // Do nothing? Or force empty if it somehow got filled? 
                    // Better to just ensure we don't overwrite with Strategy.
                    // Do nothing? Or force empty if it somehow got filled? 
                    // Better to just ensure we don't overwrite with Strategy.
                    if (generationPrompt !== "" && !data.prompt) setGenerationPrompt("");
                    // NEW: If data.prompt has value (restored), use it!
                    if (data.prompt) setGenerationPrompt(data.prompt);
                } else {
                    const strategy = compileStrategy();
                    setGenerationPrompt(PromptComposer.compose(strategy));
                }
            }
        }
    }, [compileStrategy, data.id, data.prompt]);

    // Effect: Restore prompt when recreatedSettings changes
    useEffect(() => {
        if (recreatedSettings?.prompt) {
            setGenerationPrompt(recreatedSettings.prompt);
            setIsPromptDirty(true); // Mark as dirty so it sticks
            console.log('[Recreate] Restored prompt:', recreatedSettings.prompt.substring(0, 100) + '...');
        }
    }, [recreatedSettings]);

    // AUTO-SAVE PROMPT CHANGES TO PARENT
    useEffect(() => {
        // Only auto-save if dirty (user edited) and different from prop
        if (isPromptDirty && generationPrompt !== data.prompt) {
            const timer = setTimeout(() => {
                console.log(`[Workspace ${data.id}] Auto-saving prompt...`);
                onUpdate?.({
                    ...data,
                    prompt: generationPrompt
                });
            }, 1000); // Debounce 1s

            return () => clearTimeout(timer);
        }
    }, [generationPrompt, isPromptDirty, data.prompt, data.id, onUpdate]);


    // COMPUTED: Strategy & Validation
    const currentStrategy = compileStrategy();
    const validationAlerts = StrategyValidator.validate(currentStrategy);
    const blockingError = validationAlerts.find(a => a.severity === 'error') || null;

    // --- CLIENT-SIDE IMAGE OPTIMIZATION HELPER ---
    // Resizes images to prevent API Token Limit (400) errors.
    const optimizeImage = async (src: string | null, size: number = 384): Promise<string | null> => {
        if (!src) return null;

        try {
            // Fetch local path (e.g. /generated/...)
            const response = await fetch(src);
            const blob = await response.blob();
            const img = await createImageBitmap(blob);

            // SMART TIERED RESOLUTION
            // Main/Style: 512px (Priority)
            // Context: 384px (Economy)
            const maxDim = size;
            let width = img.width;
            let height = img.height;

            if (width > maxDim || height > maxDim) {
                const ratio = Math.min(maxDim / width, maxDim / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0, width, height);
                // QUALITY 0.95 (High Detail)
                return canvas.toDataURL('image/jpeg', 0.95);
            }
            console.error("Failed to acquire 2D context for optimization.");
            return null; // FAIL SAFE: Do NOT return 'src' (Originals are too big)
        } catch (e) {
            console.error("Failed to optimize image execution:", src, e);
            return null; // FAIL SAFE: Do NOT return 'src' (Originals are too big)
        }
    };

    const handleGenerate = async (settings?: {
        quantity?: number,
        aspectRatio?: string,
        resolution?: string,
        isTextFree?: boolean,
        globalInstructions?: string,
        localInstructions?: string,
        // Overrides for Edit Mode
        mainImage?: string,
        prompt?: string,
        mode?: string,
        // 5-Layer Params
        shotIntent?: import("@/lib/types").ShotIntent,
        layoutPreset?: import("@/lib/types").LayoutPreset,
        creativeMode?: import("@/lib/types").CreativeMode,
        creativeIntensity?: number,
        aiModel?: string
    }) => {
        // Validation: Main Reference is required (unless overridden)
        const activeMainImage = settings?.mainImage || mainImage;

        let activeProvider = 'laozhang';
        if (typeof window !== 'undefined') {
            try {
                const stored = localStorage.getItem('active_ai_provider');
                if (stored === 'kie' || stored === 'laozhang' || stored === 'fal') {
                    activeProvider = stored;
                }
            } catch (e) {
                console.warn("[Workspace] localStorage.getItem active_ai_provider failed:", e);
            }
        }

        if (!activeMainImage) {
            showAlert("Missing Reference", "Please upload a Main Reference image before generating.", "error");
            return;
        }

        // DOUBLE CHECK BLOCKING ERROR
        if (blockingError) {
            showAlert(blockingError.title, blockingError.message, "error");
            return;
        }

        setIsGenerating(true);
        try {
            // CRITICAL FIX: Define currentStrategy so we can access overlay/mode
            const currentStrategy = compileStrategy();

            // --- BATCH PROCESSING OVERRIDE ---
            if (batchTargetImages.length > 0 && !settings?.mainImage) {
                console.log(`[Batch Mode] Processing ${batchTargetImages.length} images...`);
                let allGeneratedImages: string[] = [];
                let batchMeta: any = {
                    prompt: generationPrompt,
                    aspectRatio: settings?.aspectRatio || "1:1",
                    resolution: settings?.resolution || "4K"
                };

                for (let i = 0; i < batchTargetImages.length; i++) {
                    const targetImage = batchTargetImages[i];
                    console.log(`[Batch] Processing target ${i + 1}/${batchTargetImages.length}`);

                    const [
                        optTarget, optStyle, optAngle, optBack, optScale, optDetail, optType, optTexture, optChar
                    ] = await Promise.all([
                        optimizeImage(targetImage, 2048), // Target Image becomes the Main Geometry
                        optimizeImage(activeMainImage, 2048), // Original Main Image becomes the Style Reference
                        optimizeImage(angleImage || null, 2048),
                        optimizeImage(backImage || null, 2048),
                        optimizeImage(scaleImage || null, 2048),
                        optimizeImage(detailImage || null, 2048),
                        optimizeImage(typographyImage || null, 2048),
                        optimizeImage(textureImage || null, 2048),
                        optimizeImage(characterImage || null, 2048)
                    ]);

                    if (!optTarget || !optStyle) {
                        console.error(`Optimization failed for batch item ${i + 1}`);
                        continue;
                    }

                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 300000);

                    try {
                        const response = await fetch('/api/generate', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            signal: controller.signal,
                            body: JSON.stringify({
                                asin: asin,
                                variantId: variantId,
                                slotId: data.id,
                                prompt: settings?.prompt || generationPrompt,
                                isFullPrompt: true,
                                image: optTarget,

                                mainImage: optTarget, // The exact Target shape
                                visualStyleImage: optStyle, // The reference color/style
                                hasStyleReference: true,

                                mode: 'EDIT', // Force EDIT mode to override colors without losing shape

                                angleImage: optAngle, backImage: optBack, scaleImage: optScale, detailImage: optDetail, textureImage: optTexture, typographyImage: optType, characterImage: optChar,

                                quantity: 1, // 1 variation per target
                                aspectRatio: batchMeta.aspectRatio,
                                resolution: batchMeta.resolution,
                                isTextFree: settings?.isTextFree ?? true, // Default to text-free for robust target recoloring

                                globalInstructions: settings?.globalInstructions || globalInstructions,
                                localInstructions: settings?.localInstructions || "",

                                shotIntent: settings?.shotIntent, layoutPreset: settings?.layoutPreset, creativeMode: settings?.creativeMode, creativeIntensity: settings?.creativeIntensity,
                                aiModel: settings?.aiModel || 'gemini-3.1-flash-image-preview',
                                overlayText: currentStrategy.textOverlay,
                                provider: activeProvider
                            })
                        });

                        if (response.ok) {
                            const result = await response.json();
                            const outputImgs = result.images || (result.imageUrl ? [result.imageUrl] : []);
                            allGeneratedImages.push(...outputImgs);

                            if (result.warning && i === 0) showAlert("API Rate Limit Notice", result.warning, "error");
                        }
                    } catch (err: any) {
                        console.error(`[Batch] Error on item ${i + 1}:`, err);
                    } finally {
                        clearTimeout(timeoutId);
                    }
                }

                if (allGeneratedImages.length > 0) {
                    const newHistoryItems = allGeneratedImages.map((imgUrl: string, idx: number) => ({
                        url: imgUrl,
                        originalUrl: imgUrl,
                        title: `Batch Output ${idx + 1}`,
                        ...batchMeta
                    }));

                    let oldHistory = [...(data.thumbnails || [])];
                    if (data.imageUrl) {
                        oldHistory.unshift({
                            url: data.imageUrl, originalUrl: data.imageUrl, prompt: data.prompt, title: `Previous`, aspectRatio: "1:1", resolution: "4K"
                        });
                    }

                    onUpdate?.({
                        ...data,
                        imageUrl: allGeneratedImages[allGeneratedImages.length - 1], // Show last generated
                        thumbnails: [...newHistoryItems, ...oldHistory],
                        aspectRatio: batchMeta.aspectRatio,
                        resolution: batchMeta.resolution,
                        prompt: generationPrompt
                    });
                } else {
                    showAlert("Batch Generation Failed", "None of the batch targets were processed.", "error");
                }

                setIsGenerating(false);
                return;
            }
            // --- END BATCH OVERRIDE ---

            const [
                optMain, optStyle, optAngle, optBack, optScale, optDetail, optType, optTexture, optChar
            ] = await Promise.all([
                optimizeImage(activeMainImage || null, 2048), // Use Active Main Image
                optimizeImage(visualStyleImage || null, 2048),
                optimizeImage(angleImage || null, 2048),
                optimizeImage(backImage || null, 2048),
                optimizeImage(scaleImage || null, 2048),
                optimizeImage(detailImage || null, 2048),
                optimizeImage(typographyImage || null, 2048),
                optimizeImage(textureImage || null, 2048),
                optimizeImage(characterImage || null, 2048) // NEW
            ]);
            // If optimization fails (e.g. browser canvas limit hit by 4K), optMain will be null.
            // We MUST abort here, otherwise the model will generate purely from text (Hallucination).
            if (!optMain) {
                console.error("Optimization failed for Main Image. Aborting to prevent hallucination.");
                showAlert("Image Processing Error", "High-res processing failed. Please try a smaller image or refresh.", "error");
                setIsGenerating(false);
                return;
            }

            // DEBUG: IDENTIFY TEXT LEAK
            console.log("--- PAYLOAD DEBUG ---");
            console.log("Visual Brief Length:", currentStrategy.visualBrief?.length || 0);
            console.log("Local Instructions Length:", settings?.localInstructions?.length || 0);
            console.log("Global Instructions Length:", settings?.globalInstructions?.length || 0);
            console.log("Main Image Present:", !!optMain);
            console.log("Global Instructions Length:", settings?.globalInstructions?.length || 0);
            console.log("Main Image Present:", !!optMain);
            console.log("Active References Count:", [optMain, optStyle, optAngle, optBack, optScale, optDetail, optType, optTexture, optChar].filter(Boolean).length);
            console.log("5-Layer Params:", {
                shotIntent: settings?.shotIntent,
                layoutPreset: settings?.layoutPreset,
                creativeMode: settings?.creativeMode,
                intensity: settings?.creativeIntensity
            });
            console.log("---------------------");

            // Client-side Timeout (90s) to unblock UI if backend hangs
            console.log("Starting Generation Request with 90s Timeout...");
            // Increase Frontend Timeout to match Backend Batch Processing (safe buffer for 4 images)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 300000); // 300s (5 mins)

            let response;
            try {
                // Determine Prompt: Use Override OR Current State
                const promptToUse = settings?.prompt || generationPrompt;

                response = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({
                        asin: asin,
                        variantId: variantId,
                        slotId: data.id,
                        prompt: promptToUse,
                        isFullPrompt: true, // Always full prompt for manual/edit
                        image: optMain,

                        // PASS OPTIMIZED IMAGES
                        mainImage: optMain, // Use the optimized version of the ACTIVE main image
                        visualStyleImage: optStyle,
                        hasStyleReference: !!optStyle,

                        // Pass Mode if provided (e.g. 'EDIT')
                        mode: settings?.mode || currentStrategy.mode,

                        // Extended Refs (Optimized)
                        angleImage: optAngle,
                        backImage: optBack,
                        scaleImage: optScale,
                        detailImage: optDetail,
                        textureImage: optTexture,
                        typographyImage: optType,
                        characterImage: optChar,

                        // Settings
                        quantity: settings?.quantity || 1,
                        aspectRatio: settings?.aspectRatio || "1:1",
                        resolution: settings?.resolution || "4K",
                        // Force Text Free disabled for Text Edits usually, but respect override
                        isTextFree: settings?.isTextFree ?? designRestraint !== 'INFOGRAPHIC',

                        globalInstructions: settings?.globalInstructions || globalInstructions,
                        localInstructions: settings?.localInstructions || "",

                        // 5-Layer Modular Engine Params
                        shotIntent: settings?.shotIntent,
                        layoutPreset: settings?.layoutPreset,
                        creativeMode: settings?.creativeMode,
                        creativeIntensity: settings?.creativeIntensity,
                        aiModel: settings?.aiModel || 'gemini-3.1-flash-image-preview',

                        // NEW: Pass explicit Text Overlay
                        overlayText: currentStrategy.textOverlay,
                        provider: activeProvider
                    })
                });
            } catch (err: any) {
                if (err.name === 'AbortError') {
                    console.error("Fetch aborted due to timeout");
                    showAlert("Timeout Error", "The generation took too long (> 5 mins). Please try again.", "error");
                    setIsGenerating(false);
                    return;
                }
                throw err;
            } finally {
                clearTimeout(timeoutId);
            }

            if (response && response.ok) {
                const result = await response.json();

                // Handle Multi-Image Response (or fallback to single)
                const generatedImages = result.images || (result.imageUrl ? [result.imageUrl] : []);

                if (result.success && generatedImages.length > 0) {
                    // Common Metadata for this batch
                    const batchMeta = {
                        // FIX: Capture the ACTUAL edited prompt, not the stale data.prompt
                        prompt: generationPrompt,
                        aspectRatio: settings?.aspectRatio || "1:1",
                        resolution: settings?.resolution || "4K"
                    };

                    // Construct new history items from ALL generated images (including the first one)
                    const newHistoryItems = generatedImages.map((imgUrl: string, idx: number) => {
                        let referenceName = `Image ${idx + 1}`;

                        // 1. "Main Image" check (Catalog Mode or Slot 'gen-main')
                        if (data.id === 'gen-main') {
                            referenceName = "Main Image - White Background";
                        } else {
                            // Respect the slot title passed from parent (e.g. "Image 2 - [Title]")
                            referenceName = data.title || `Image ${idx + 1}`;
                        }

                        return {
                            url: imgUrl,
                            originalUrl: imgUrl,
                            title: referenceName,
                            ...batchMeta
                        };
                    });

                    // Capture previous main image as history
                    let oldHistory = [...(data.thumbnails || [])];
                    if (data.imageUrl) {
                        oldHistory.unshift({
                            url: data.imageUrl,
                            originalUrl: data.imageUrl,
                            prompt: data.prompt,
                            title: `Previous`,
                            aspectRatio: "1:1",
                            resolution: "4K"
                        });
                    }

                    // Merge: [New Images] + [Old Main] + [Old History]
                    const currentHistory = [...newHistoryItems, ...oldHistory];

                    onUpdate?.({
                        ...data,
                        imageUrl: generatedImages[0],
                        thumbnails: currentHistory,
                        aspectRatio: batchMeta.aspectRatio,
                        resolution: batchMeta.resolution,
                        // Fix: Persist the ACTUALLY used prompt (with edits)
                        prompt: generationPrompt
                    });

                    // NEW: Surface Rate Limit Warning if present
                    if (result.warning) {
                        showAlert("API Rate Limit Respected", result.warning, "error");
                    }

                }
            } else {
                // Handle API Errors (e.g., Billing/Model Auth)
                const errData = response ? await response.json() : { error: "Network Error or Timeout" };
                showAlert("Generation Failed", errData.error || "Unknown Error", "error");
            }
        } catch (error: any) {
            console.error("Generation failed", error);
            showAlert("System Error", `Generation failed: ${error.message || "Unknown network or server error"}`, "error");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleTextEdit = (imageUrl: string, instruction: string) => {
        // Optimistic UI updates (Optional: could show 'Editing...' toast)
        // Force generation with the image to be edited as the MAIN REFERENCE
        // and the instruction as the PROMPT.
        handleGenerate({
            mainImage: imageUrl,
            prompt: `[EDIT INSTRUCTION]: ${instruction}. Maintain exact visual fidelity of the original image, only changing the specified text.`,
            mode: 'EDIT',
            // CRITICAL: Clear Global Instructions to prevent "Text Free" or other rules from conflicting
            globalInstructions: " ",
            isTextFree: false // Force text allowed
        });
    };

    const handleAutoFixPrompt = () => {
        // Placeholder or Remove if logic was completely tied to AI Director
    };


    return (
        <div className="w-[1650px] h-[820px] flex bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex-shrink-0 relative">

            {/* Left: Sidebar (Controls) */}
            <GenerationSidebar
                activeTab={activeTab}
                onTabChange={setActiveTab}
                isGenerating={isGenerating}
                onGenerate={handleGenerate}
                // Font State
                fontHeading={fontHeading}
                setFontHeading={setFontHeading}
                fontSecondary={fontSecondary}
                setFontSecondary={setFontSecondary}
                setPreviewFontHeading={setPreviewFontHeading}
                setPreviewFontSecondary={setPreviewFontSecondary}

                // Actions
                onEditText={() => setEditTrigger(Date.now())}

                // Global Image Props
                mainImage={mainImage}
                setMainImage={setMainImage}
                visualStyleImage={visualStyleImage}
                setVisualStyleImage={setVisualStyleImage}
                // Pass Extended Refs
                angleImage={angleImage} setAngleImage={setAngleImage}
                backImage={backImage} setBackImage={setBackImage}
                scaleImage={scaleImage} setScaleImage={setScaleImage}
                detailImage={detailImage} setDetailImage={setDetailImage}
                textureImage={textureImage} setTextureImage={setTextureImage}
                typographyImage={typographyImage} setTypographyImage={setTypographyImage}
                characterImage={characterImage} setCharacterImage={setCharacterImage} // NEW: Pass prop down
                validationError={blockingError}
                recreatedSettings={recreatedSettings}
                // NEW: Design Restraint Controls
                designRestraint={designRestraint}
                setDesignRestraint={setDesignRestraint}

                // NEW: Batch Processing
                batchTargetImages={batchTargetImages}
                setBatchTargetImages={setBatchTargetImages}
            />

            {/* MAIN CONTENT AREA (Flex Row for 3-Column Layout) */}
            <div className="flex-1 h-full min-w-0 overflow-hidden relative flex flex-row bg-gray-50">

                {/* MIDDLE COLUMN: Header + Canvas */}
                <div className="flex-1 flex flex-col min-w-0 relative">

                    {/* Fixed Compact Header (AI Creative Director) */}
                    <div className="flex-shrink-0 z-20">
                        <div className="max-w-[1400px] mx-auto">
                            <GenerationStrategyPanel strategy={compileStrategy()} />
                        </div>
                    </div>

                    {/* Canvas Area (Internal Scroll) */}
                    <div className="flex-1 min-h-0 overflow-hidden relative p-4 pt-4">
                        <div className="h-full max-w-[1400px] mx-auto">
                            <GenerationContent
                                data={data}
                                activeTab={activeTab}
                                activeFonts={{
                                    heading: previewFontHeading || fontHeading,
                                    secondary: previewFontSecondary || fontSecondary
                                }}
                                editTrigger={editTrigger}
                                currentPrompt={generationPrompt}
                                onPromptChange={(newPrompt) => {
                                    setGenerationPrompt(newPrompt);
                                    setIsPromptDirty(true); // User manual edit -> Lock it
                                }}
                                onRecreate={onRecreate}
                                onTextEdit={handleTextEdit}
                                onUpdate={onUpdate}
                                isGenerating={isGenerating}
                            />
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN: Strategy & Brief (Fixed Width) */}
                <div className="w-[350px] bg-white border-l border-gray-200 flex-shrink-0 z-10 flex flex-col h-full shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)]">
                    <StrategyPanel
                        data={data.strategy}
                        title={data.title}
                        holisticItem={data.holisticItem}
                        currentPrompt={generationPrompt}
                        onPromptChange={(newPrompt) => {
                            setGenerationPrompt(newPrompt);
                            setIsPromptDirty(true); // FIX: Mark dirty when editing in Right Sidebar
                            isPromptDirtyRef.current = true; // Sync Ref immediately
                        }}
                    />
                </div>
            </div>

            {/* Global Alert Modal for this Workspace */}
            <AlertModal
                isOpen={alertState.isOpen}
                onClose={() => setAlertState(prev => ({ ...prev, isOpen: false }))}
                title={alertState.title}
                message={alertState.message}
                variant={alertState.variant}
            />

            <ToastContainer toasts={toasts} onRemove={removeToast} />

        </div >
    );
}

