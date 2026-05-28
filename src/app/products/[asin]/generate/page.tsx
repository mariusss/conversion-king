"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { GenerationWorkspace } from "@/components/generation/GenerationWorkspace";
import { GenerationResult } from "@/components/generation/GenerationContent";
import type { ProductStrategyData, GenerationStrategy } from "@/lib/types";
import { useToast } from "@/hooks/useToast";
import { ToastContainer } from "@/components/ui/Toast";
// import { getProductData } from "@/lib/data"; // Removed server-side import
import { PromptComposer } from "@/lib/PromptComposer";
import { GlobalInstructionsPanel } from "@/components/GlobalInstructionsPanel";

export default function GeneratePage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const asin = typeof params?.asin === 'string' ? params.asin : '';
    const variantId = searchParams.get('variant') || 'default';

    // Toast notifications
    const { toasts, removeToast, success, error } = useToast();

    // Initialize as empty - NO PRE-LOADED IMAGES
    const [feedItems, setFeedItems] = useState<GenerationResult[]>([]);

    // Loading State for Strategy
    const [isLoadingStrategy, setIsLoadingStrategy] = useState(true);

    // Global Font State
    const [fontHeading, setFontHeading] = useState("Oswald");
    const [fontSecondary, setFontSecondary] = useState("Poppins");

    // Global Image Ref State
    const [mainImage, setMainImage] = useState<string | null>(null); // Product Ref
    const [visualStyleImage, setVisualStyleImage] = useState<string | null>(null); // Brand Style

    // Extended Reference Images
    const [angleImage, setAngleImage] = useState<string | null>(null);
    const [backImage, setBackImage] = useState<string | null>(null);
    const [scaleImage, setScaleImage] = useState<string | null>(null);
    const [detailImage, setDetailImage] = useState<string | null>(null);
    const [textureImage, setTextureImage] = useState<string | null>(null);
    const [typographyImage, setTypographyImage] = useState<string | null>(null);

    // --- VISION-FIRST INTELLIGENCE (LIFTED) ---
    const [styleDescription, setStyleDescription] = useState<import('@/lib/VisionInterpreter').StyleDescription | null>(null);
    const lastAnalyzedStyleRef = useRef<string | null>(null);

    // Initial refs loaded status to avoid overriding good localStorage data with null initially
    const [refsLoaded, setRefsLoaded] = useState(false);

    // Effect: Load refs from IndexedDB on mount
    useEffect(() => {
        if (!asin) return;

        const loadStoredRefs = async () => {
            try {
                const rawData = await import('@/lib/storage').then(m => m.storage.getItem(`amazon_vibe_refs_${asin}`));
                if (rawData) {
                    const parsed: any = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
                    if (parsed.mainImage) setMainImage(parsed.mainImage);
                    if (parsed.visualStyleImage) setVisualStyleImage(parsed.visualStyleImage);
                    if (parsed.angleImage) setAngleImage(parsed.angleImage);
                    if (parsed.backImage) setBackImage(parsed.backImage);
                    if (parsed.scaleImage) setScaleImage(parsed.scaleImage);
                    if (parsed.detailImage) setDetailImage(parsed.detailImage);
                    if (parsed.textureImage) setTextureImage(parsed.textureImage);
                    if (parsed.typographyImage) setTypographyImage(parsed.typographyImage);
                }
            } catch (e) {
                console.error("Failed to load stored refs from DB", e);
            } finally {
                setRefsLoaded(true);
            }
        };

        loadStoredRefs();
    }, [asin]);

    // Effect: Save refs to IndexedDB when they change
    useEffect(() => {
        if (!asin || !refsLoaded) return;

        const refsToSave = {
            mainImage,
            visualStyleImage,
            angleImage,
            backImage,
            scaleImage,
            detailImage,
            textureImage,
            typographyImage
        };

        // Only save if there's actually something to save or if we are actively clearing things
        // Save to IndexedDB to avoid QuotaExceededError for large base64 strings
        import('@/lib/storage').then(m => m.storage.setItem(`amazon_vibe_refs_${asin}`, refsToSave)).catch(console.error);
    }, [asin, refsLoaded, mainImage, visualStyleImage, angleImage, backImage, scaleImage, detailImage, textureImage, typographyImage]);

    // Effect: Trigger Vision Analysis when Style Reference Changes (Globally)
    useEffect(() => {
        const analyzeStyle = async () => {
            if (!visualStyleImage) {
                lastAnalyzedStyleRef.current = null;
                setStyleDescription(null);
                return;
            }

            // Optimization: Don't re-analyze if it's the exact same URL we just analyzed
            if (visualStyleImage === lastAnalyzedStyleRef.current) {
                return;
            }

            // Mark as current immediately to prevent race conditions/double firing
            lastAnalyzedStyleRef.current = visualStyleImage;

            try {
                const res = await fetch('/api/describe-reference', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ imageUrl: visualStyleImage })
                });

                if (res.ok) {
                    const desc = await res.json();
                    setStyleDescription(desc);
                    success("Style Locked: " + desc.composition_vibe);
                } else {
                    console.error("Failed to analyze style");
                }
            } catch (e) {
                console.error("Style analysis error", e);
            }
        };

        analyzeStyle();
    }, [visualStyleImage, success]);

    // Global Instructions State
    const [globalInstructions, setGlobalInstructions] = useState<string>("");

    // Recreated Settings State (passed to workspace when user clicks recreate)
    const [recreatedSettings, setRecreatedSettings] = useState<{
        prompt?: string;
        localInstructions?: string;
        globalInstructions?: string;
        isTextFree?: boolean;
    } | null>(null);

    // Recreate Handler: Load metadata and restore reference images
    const handleRecreateImage = async (imageUrl: string) => {
        try {
            // Convert image URL to metadata JSON path
            const metadataUrl = imageUrl.replace(/\.(png|jpg|jpeg)$/, '.json');

            const response = await fetch(metadataUrl);
            if (!response.ok) {
                console.error('Metadata not found for image:', imageUrl);
                error('Unable to recreate: metadata not found for this image');
                return;
            }

            const metadata = await response.json();
            console.log('[Recreate] Metadata loaded:', metadataUrl, metadata);

            // Check if this image has reference data (newer images only)
            if (!metadata.referenceImages) {
                console.warn('[Recreate] No referenceImages in metadata - image may be from before recreate feature was added');
                error('This image was generated before the recreate feature was added. Only newly generated images can be recreated.');
                return;
            }

            // Restore reference images from metadata
            let restoredCount = 0;
            if (metadata.referenceImages.mainImage) { setMainImage(metadata.referenceImages.mainImage); restoredCount++; }
            if (metadata.referenceImages.visualStyleImage) { setVisualStyleImage(metadata.referenceImages.visualStyleImage); restoredCount++; }
            if (metadata.referenceImages.angleImage) { setAngleImage(metadata.referenceImages.angleImage); restoredCount++; }
            if (metadata.referenceImages.backImage) { setBackImage(metadata.referenceImages.backImage); restoredCount++; }
            if (metadata.referenceImages.scaleImage) { setScaleImage(metadata.referenceImages.scaleImage); restoredCount++; }
            if (metadata.referenceImages.detailImage) { setDetailImage(metadata.referenceImages.detailImage); restoredCount++; }
            if (metadata.referenceImages.textureImage) { setTextureImage(metadata.referenceImages.textureImage); restoredCount++; }
            if (metadata.referenceImages.typographyImage) { setTypographyImage(metadata.referenceImages.typographyImage); restoredCount++; }

            // Restore generation settings
            if (metadata.settings) {
                setGlobalInstructions(metadata.settings.globalInstructions || "");
                setRecreatedSettings({
                    prompt: metadata.prompt || "",
                    localInstructions: metadata.settings.localInstructions || "",
                    globalInstructions: metadata.settings.globalInstructions || "",
                    isTextFree: metadata.settings.isTextFree || false
                });
            }

            const settingsParts = [];
            if (metadata.prompt) settingsParts.push('prompt');
            if (restoredCount > 0) settingsParts.push(`${restoredCount} ref images`);
            if (metadata.settings?.globalInstructions) settingsParts.push('global instructions');

            const settingsMsg = settingsParts.length > 0 ? settingsParts.join(', ') : 'settings';

            if (restoredCount === 0 && settingsParts.length === 0) {
                error('No reference images or settings found in metadata');
            } else {
                success(`Restored: ${settingsMsg}. Ready to recreate!`);
            }

        } catch (err) {
            console.error('Error restoring references:', err);
            error('Failed to restore reference images');
        }
    };

    // --- MAIN STRATEGY LOADING (MANUAL MODE OVERRIDE) ---
    useEffect(() => {
        async function loadStrategy() {
            if (!asin) return;
            setIsLoadingStrategy(true);

            try {
                // 1. Get Raw Data for Context
                const productRes = await fetch(`/api/products/${asin}`);
                if (!productRes.ok) throw new Error("Failed to fetch product data");
                const rawData = await productRes.json();

                if (!rawData) return;

                // 2. Define Fixed Manual Slots
                // User Request: "Main Image", "Image One", "Image Two", "Image Three"
                // IDs renamed to 'manual-v1-' to force a clean slate (disconnect from old polluted history)
                const manualSlots = [
                    { id: 'gen-main-v2', title: 'Main Image' },
                    { id: 'manual-v1-1', title: 'Image One' },
                    { id: 'manual-v1-2', title: 'Image Two' },
                    { id: 'manual-v1-3', title: 'Image Three' }
                ];

                // 3. Create Feed Items
                const feed = manualSlots.map(slot => ({
                    id: slot.id,
                    title: slot.title,
                    status: 'idle',
                    prompt: "", // Empty prompt to start
                    imageUrl: "",
                    thumbnails: [],
                    strategy: rawData.strategy || rawData,
                    holisticItem: undefined, // No AI Strategy
                    productContext: rawData.title
                } as GenerationResult));

                setFeedItems(feed);

                // 4. Overlay History Logic
                try {
                    const historyRes = await fetch(`/api/products/${asin}/images`);
                    if (historyRes.ok) {
                        const savedImages = await historyRes.json();
                        if (savedImages && savedImages.length > 0) {
                            setFeedItems(prevItems => {
                                const processedSlotIds = new Set<string>();

                                const updatedItems = prevItems.map((item, index) => {
                                    // Match by exact slot ID
                                    let slotImages = savedImages.filter((img: any) => img.slotId === item.id);
                                    let matchedSlotId = item.id;

                                    // Fallback mapping for legacy names -> current names
                                    if (slotImages.length === 0) {
                                        let legacySlotId = '';
                                        if (item.id === 'gen-main-v2') legacySlotId = 'gen-main';
                                        else if (item.id === 'manual-v1-1') legacySlotId = 'gen-slot-1';
                                        else if (item.id === 'manual-v1-2') legacySlotId = 'gen-slot-2';
                                        else if (item.id === 'manual-v1-3') legacySlotId = 'gen-slot-3';

                                        if (legacySlotId) {
                                            slotImages = savedImages.filter((img: any) => img.slotId === legacySlotId);
                                            matchedSlotId = legacySlotId;
                                        }
                                    }

                                    if (slotImages.length > 0) {
                                        processedSlotIds.add(matchedSlotId);
                                        return {
                                            ...item,
                                            imageUrl: slotImages[0].url,
                                            prompt: slotImages[0].prompt || item.prompt,
                                            title: item.title,
                                            thumbnails: slotImages.slice(1).map((img: any, i: number) => ({
                                                url: img.url,
                                                prompt: img.prompt || "Saved",
                                                title: `v${slotImages.length - 1 - i}`
                                            }))
                                        } as GenerationResult;
                                    }
                                    return item;
                                });

                                // Find leftover images with IDs not in processedSlotIds and map them to extra slots dynamically
                                const unmappedImages = savedImages.filter((img: any) => !processedSlotIds.has(img.slotId));

                                const leftoverGroups: Record<string, any[]> = {};
                                unmappedImages.forEach((img: any) => {
                                    const sId = img.slotId || 'unknown';
                                    if (!leftoverGroups[sId]) leftoverGroups[sId] = [];
                                    leftoverGroups[sId].push(img);
                                });

                                const extraItems = Object.entries(leftoverGroups).map(([sId, imgs], idx) => {
                                    // Format title better
                                    let slotTitle = sId.startsWith('gen-slot-') ? `Image ${sId.replace('gen-slot-', '')}` : (sId === 'gen-main' ? 'Main Image' : `Archived Slot ${idx + 1}`);

                                    return {
                                        id: sId,
                                        title: slotTitle,
                                        status: 'idle',
                                        prompt: imgs[0].prompt || "",
                                        imageUrl: imgs[0].url,
                                        thumbnails: imgs.slice(1).map((img: any, i: number) => ({
                                            url: img.url,
                                            prompt: img.prompt || "Saved",
                                            title: `v${imgs.length - 1 - i}`
                                        })),
                                        strategy: rawData.strategy || rawData,
                                        productContext: rawData.title
                                    } as GenerationResult;
                                });

                                return [...updatedItems, ...extraItems];
                            });
                        }
                    }
                } catch (e) {
                    console.error("History loading error", e);
                }

            } catch (err) {
                console.error("Strategy Load Error:", err);
                error("Failed to load product context.");
            } finally {
                setIsLoadingStrategy(false);
            }
        }

        loadStrategy();
    }, [asin, variantId, error]);

    const handleUpdateItem = (index: number, updatedItem: GenerationResult) => {
        setFeedItems(prev => {
            const next = [...prev];
            next[index] = updatedItem;
            return next;
        });
    };

    // DEBUG: Monitor feed items
    useEffect(() => {
        console.log('[GeneratePage] Feed Items:', feedItems);
        feedItems.forEach(item => {
            console.log(`[GeneratePage] Slot ${item.id}: Title="${item.title}", PromptLen=${item.prompt?.length}`);
        });
    }, [feedItems]);

    return (
        <div className="h-full w-full bg-[#f9fafb] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
            {/* Toast Notifications */}
            <ToastContainer toasts={toasts} onRemove={removeToast} />

            <div className="flex flex-col items-center py-8 space-y-[100px] min-h-min">
                {isLoadingStrategy && (
                    <div className="flex flex-col items-center justify-center p-20 text-gray-500 animate-pulse">
                        <div className="mb-4 text-xl">Transforming raw data into High-Conversion Strategy...</div>
                        <div className="text-sm">Applying Psychological Roles & Strict Brand Safety...</div>
                    </div>
                )}

                {!isLoadingStrategy && feedItems.map((item, index) => {
                    // FORCE CLEAN TITLES for Manual Mode
                    // This bypasses any state contamination or history "Undefined" issues
                    const displayTitle =
                        index === 0 ? "Gen Main" :
                            index === 1 ? "Image One" :
                                index === 2 ? "Image Two" : "Image Three";

                    return (
                        <div key={item.id} className="flex flex-col gap-3">
                            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">
                                {displayTitle}
                            </div>
                            <GenerationWorkspace
                                data={{ ...item, title: displayTitle }} // Pass down clean title too
                                fontHeading={fontHeading}
                                setFontHeading={setFontHeading}
                                fontSecondary={fontSecondary}
                                setFontSecondary={setFontSecondary}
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
                                onUpdate={(updated) => handleUpdateItem(index, updated)}
                                asin={asin}
                                variantId={variantId}
                                globalInstructions={globalInstructions}
                                recreatedSettings={recreatedSettings}
                                onRecreate={handleRecreateImage}
                                styleDescription={styleDescription}
                            />
                        </div>
                    );
                })}
            </div>

            {/* Global Instructions Panel (Fixed Bottom) */}
            <GlobalInstructionsPanel
                productRules={globalInstructions}
                setProductRules={setGlobalInstructions}
                brandRules={""}
                setBrandRules={() => { }}
            />
        </div>
    );
}
