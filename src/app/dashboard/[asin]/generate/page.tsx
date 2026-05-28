"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/useToast";
import { useParams } from "next/navigation";
import { GenerationWorkspace } from "@/components/generation/GenerationWorkspace";
import { GenerationResult } from "@/components/generation/GenerationContent";
import type { ProductStrategyData, GenerationStrategy } from "@/lib/types";
import { PromptComposer } from "@/lib/PromptComposer";
import { GlobalInstructionsPanel } from "@/components/GlobalInstructionsPanel";


export default function GeneratePage() {
    const params = useParams();
    const asin = typeof params?.asin === 'string' ? params.asin : '';
    const { success, error } = useToast(); // Destructure error

    // Initialize as empty - NO PRE-LOADED IMAGES
    const [feedItems, setFeedItems] = useState<GenerationResult[]>([]);
    const [secondaryItems, setSecondaryItems] = useState<any[]>([]); // V8 Secondary List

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
    const [characterImage, setCharacterImage] = useState<string | null>(null); // NEW: Character Reference

    // --- VISION-FIRST INTELLIGENCE (LIFTED) ---
    const [styleDescription, setStyleDescription] = useState<import('@/lib/VisionInterpreter').StyleDescription | null>(null);
    const lastAnalyzedStyleRef = useRef<string | null>(null);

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


    // Global Instructions State - SPLIT (V8 Refactor)
    const [productRules, setProductRules] = useState<string>("");
    const [brandRules, setBrandRules] = useState<string>("");

    // COMPUTED: Combined Global Instructions for Workspace/API
    const combinedGlobalInstructions = [
        productRules ? `[PRODUCT RULES]: ${productRules}` : "",
        brandRules ? `[BRAND RULES]: ${brandRules}` : ""
    ].filter(Boolean).join("\n\n");

    // Recreated Settings State (passed to workspace when user clicks recreate)
    const [recreatedSettings, setRecreatedSettings] = useState<{
        prompt?: string;
        localInstructions?: string;
        globalInstructions?: string;
        isTextFree?: boolean;
    } | null>(null);

    // PERSISTENCE RACE FIX: Store loaded prompts here until feedItems are ready
    const [savedPrompts, setSavedPrompts] = useState<{ id: string, prompt: string }[] | null>(null);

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
            if (metadata.referenceImages.mainImage) {
                setMainImage(metadata.referenceImages.mainImage);
                restoredCount++;
            }
            if (metadata.referenceImages.visualStyleImage) {
                setVisualStyleImage(metadata.referenceImages.visualStyleImage);
                restoredCount++;
            }
            if (metadata.referenceImages.angleImage) {
                setAngleImage(metadata.referenceImages.angleImage);
                restoredCount++;
            }
            if (metadata.referenceImages.backImage) {
                setBackImage(metadata.referenceImages.backImage);
                restoredCount++;
            }
            if (metadata.referenceImages.scaleImage) {
                setScaleImage(metadata.referenceImages.scaleImage);
                restoredCount++;
            }
            if (metadata.referenceImages.detailImage) {
                setDetailImage(metadata.referenceImages.detailImage);
                restoredCount++;
            }
            if (metadata.referenceImages.textureImage) {
                setTextureImage(metadata.referenceImages.textureImage);
                restoredCount++;
            }
            if (metadata.referenceImages.typographyImage) {
                setTypographyImage(metadata.referenceImages.typographyImage);
                restoredCount++;
            }

            // Restore generation settings
            if (metadata.settings) {
                const legacyGlobal = metadata.settings.globalInstructions || "";

                // SMART PARSE: Try to split back into Product/Brand rules
                if (legacyGlobal.includes("[PRODUCT RULES]:") || legacyGlobal.includes("[BRAND RULES]:")) {
                    // Extract Product Rules (Use [\s\S] instead of dotAll /s flag)
                    const productMatch = legacyGlobal.match(/\[PRODUCT RULES\]: ([\s\S]*?)(?=\n\n\[BRAND RULES\]:|$)/);
                    if (productMatch) setProductRules(productMatch[1].trim());
                    else setProductRules("");

                    // Extract Brand Rules
                    const brandMatch = legacyGlobal.match(/\[BRAND RULES\]: ([\s\S]*)/);
                    if (brandMatch) setBrandRules(brandMatch[1].trim());
                    else setBrandRules("");
                } else {
                    // Fallback: Dump everything into Product Rules if no tags found
                    setProductRules(legacyGlobal);
                    setBrandRules("");
                }

                // Pass prompt, local instructions, and text-free to workspace/sidebar
                setRecreatedSettings({
                    prompt: metadata.prompt || "", // CRITICAL: Restore the visual brief
                    localInstructions: metadata.settings.localInstructions || "",
                    globalInstructions: legacyGlobal, // For local settings display if needed
                    isTextFree: metadata.settings.isTextFree || false
                });
            }

            // Build success message with details
            const settingsParts = [];
            if (metadata.prompt) settingsParts.push('prompt');
            if (restoredCount > 0) settingsParts.push(`${restoredCount} ref images`);
            if (metadata.settings?.globalInstructions) settingsParts.push('global instructions');
            if (metadata.settings?.localInstructions) settingsParts.push('local instructions');
            if (metadata.settings?.isTextFree) settingsParts.push('text-free mode');

            const settingsMsg = settingsParts.length > 0
                ? settingsParts.join(', ')
                : 'settings';

            // Show success notification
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

    // --- STRATEGY TRANSFORMATION & LOADING ---
    const [isLoadingStrategy, setIsLoadingStrategy] = useState(true);
    const [productData, setProductData] = useState<ProductStrategyData | null>(null); // Keep purely for side-sheet reference if needed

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
                // UPDATE: Mapped 'legacyId' to restore history for user.
                const manualSlots = [
                    { id: 'gen-main-v2', legacyId: 'gen-main', title: 'Main Image' },
                    { id: 'manual-v1-1', legacyId: 'gen-slot-1', title: 'Image One' },
                    { id: 'manual-v1-2', legacyId: 'gen-slot-2', title: 'Image Two' },
                    { id: 'manual-v1-3', legacyId: 'gen-slot-3', title: 'Image Three' },
                    { id: 'manual-v1-4', legacyId: 'gen-slot-4', title: 'Image Four' },
                    { id: 'manual-v1-5', legacyId: 'gen-slot-5', title: 'Image Five' },
                    { id: 'manual-v1-6', legacyId: 'gen-slot-6', title: 'Image Six' },
                    { id: 'manual-v1-7', legacyId: 'gen-slot-7', title: 'Image Seven' },
                    { id: 'manual-v1-8', legacyId: 'gen-slot-8', title: 'Image Eight' }
                ];

                // 3. Create Feed Items
                const feed = manualSlots.map(slot => ({
                    id: slot.id,
                    legacyId: slot.legacyId, // Pass legacy ID
                    title: slot.title,
                    status: 'idle',
                    prompt: "", // Empty prompt to start
                    imageUrl: "",
                    thumbnails: [],
                    strategy: rawData.strategy || rawData,
                    holisticItem: undefined, // No AI Strategy
                    productContext: rawData.title
                } as any)); // Use any to bypass strict type for now (adding legacyId)

                setFeedItems(feed);

                // 4. Overlay History Logic
                try {
                    const historyRes = await fetch(`/api/products/${asin}/images?t=${Date.now()}`, { cache: 'no-store' });
                    if (historyRes.ok) {
                        const savedImages = await historyRes.json();
                        if (savedImages && savedImages.length > 0) {
                            setFeedItems(prevItems => {
                                return prevItems.map((item: any) => {
                                    // Match by exact slot ID OR Legacy ID
                                    const slotImages = savedImages.filter((img: any) =>
                                        img.slotId === item.id || img.slotId === item.legacyId
                                    );

                                    if (slotImages.length > 0) {
                                        // Sort by created date descending (assuming API returns distinct timestamps)
                                        // If mixed IDs, we still want the newest one on top.

                                        return {
                                            ...item,
                                            imageUrl: slotImages[0].url,
                                            // OVERWRITE FIX: Preserve the existing prompt (so saved manual prompts are not deleted)
                                            prompt: item.prompt,

                                            // Ensure title stays clean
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
    }, [asin, error]);

    // RACE CONDITION FIX: Apply Saved Prompts when Feed Items are finally ready
    useEffect(() => {
        if (!savedPrompts || feedItems.length === 0) return;

        console.log("[RACE FIX] Applying saved prompts to feedItems...");

        let hasChanges = false;
        const newFeed = feedItems.map(item => {
            const saved = savedPrompts.find(p => p.id === item.id);
            // Only update if prompt is differen/missing
            if (saved && saved.prompt !== item.prompt) {
                hasChanges = true;
                return { ...item, prompt: saved.prompt };
            }
            return item;
        });

        if (hasChanges) {
            setFeedItems(newFeed);
            // Clear saved prompts to prevent re-running loop (optional, but good for perf)
            // Actually, keep them? No, we consumed them.
            setSavedPrompts(null);
            console.log("[RACE FIX] Prompts applied successfully.");
        }
    }, [savedPrompts, feedItems]);


    // --- PERSISTENCE: AUTO-SAVE & LOAD ---
    const isInitialLoad = useRef(true);

    // 1. Load State on Mount
    useEffect(() => {
        async function loadState() {
            if (!asin) return;
            try {
                const res = await fetch(`/api/projects/${asin}/state`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.references) {
                        if (data.references.mainImage) setMainImage(data.references.mainImage);
                        if (data.references.visualStyleImage) setVisualStyleImage(data.references.visualStyleImage);
                        if (data.references.angleImage) setAngleImage(data.references.angleImage);
                        if (data.references.backImage) setBackImage(data.references.backImage);
                        if (data.references.scaleImage) setScaleImage(data.references.scaleImage);
                        if (data.references.detailImage) setDetailImage(data.references.detailImage);
                        if (data.references.textureImage) setTextureImage(data.references.textureImage);
                        if (data.references.typographyImage) setTypographyImage(data.references.typographyImage);
                        if (data.references.characterImage) setCharacterImage(data.references.characterImage);
                    }
                    if (data.fonts) {
                        if (data.fonts.heading) setFontHeading(data.fonts.heading);
                        if (data.fonts.secondary) setFontSecondary(data.fonts.secondary);
                    }
                    // Load split rules if available, fallback to legacy global
                    if (data.productRules || data.brandRules) {
                        setProductRules(data.productRules || "");
                        setBrandRules(data.brandRules || "");
                    } else if (data.globalInstructions) {
                        setProductRules(data.globalInstructions); // Legacy fallback
                    }
                    // NEW: Restore Prompts to Feed Items (Inside res.ok scope)
                    if (data.prompts && Array.isArray(data.prompts)) {
                        setSavedPrompts(data.prompts);

                        // Also try to set directly just in case (fast path)
                        setFeedItems(prevItems => {
                            if (prevItems.length === 0) return prevItems; // If empty, effect will catch it later
                            return prevItems.map(item => {
                                const savedPrompt = data.prompts.find((p: any) => p.id === item.id);
                                if (savedPrompt) {
                                    return { ...item, prompt: savedPrompt.prompt };
                                }
                                return item;
                            });
                        });
                    }
                    // success("Project state restored."); // Optional: Don't spam user
                }
            } catch (e) {
                console.error("Failed to load project state", e);
            } finally {
                isInitialLoad.current = false;
            }
        }
        loadState();
    }, [asin]);

    // 2. Auto-Save on Change (Debounced)
    useEffect(() => {
        if (isInitialLoad.current) return;
        if (!asin) return;

        const timeoutId = setTimeout(async () => {
            const state = {
                references: {
                    mainImage,
                    visualStyleImage,
                    angleImage,
                    backImage,
                    scaleImage,
                    detailImage,
                    textureImage,
                    typographyImage,
                    characterImage
                },
                fonts: {
                    heading: fontHeading,
                    secondary: fontSecondary
                },
                // Save both new split fields AND legacy for back-compat
                productRules,
                brandRules,
                globalInstructions: combinedGlobalInstructions,
                // NEW: Persist Manual Prompts
                prompts: feedItems.map(item => ({
                    id: item.id,
                    prompt: item.prompt
                }))
            };

            try {
                await fetch(`/api/projects/${asin}/state`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(state)
                });
                console.log("[AutoSave] Project state saved.");
            } catch (e) {
                console.error("[AutoSave] Failed to save state", e);
            }
        }, 2000); // 2 second debounce

        return () => clearTimeout(timeoutId);
    }, [
        asin,
        mainImage, visualStyleImage, angleImage, backImage,
        scaleImage, detailImage, textureImage, typographyImage, characterImage,
        fontHeading, fontSecondary, productRules, brandRules, combinedGlobalInstructions,
        feedItems // Trigger on feed changes
    ]);


    const handleUpdateItem = useCallback((index: number, updatedItem: GenerationResult) => {
        setFeedItems(prev => {
            const next = [...prev];
            next[index] = updatedItem;
            return next;
        });
    }, []);

    return (
        <div className="h-full w-full bg-[#f9fafb] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
            {/* 
                We use a flex column layout with items centered.
                Each item is a 'GenerationWorkspace' with fixed width 1587px.
                We add vertical spacing between workspaces.
            */}
            <div className="flex flex-col items-center py-8 space-y-[100px] min-h-min">
                {isLoadingStrategy && (
                    <div className="flex flex-col items-center justify-center p-20 text-gray-500 animate-pulse">
                        <div className="mb-4 text-xl">Executing V8 Agnostic Pipeline...</div>
                        <div className="text-sm">Stage 1: Multi-Source Mining &rarr; Stage 2: Fan-Out &rarr; Stage 3: Theme Validation</div>
                    </div>
                )}

                {!isLoadingStrategy && feedItems.map((item, index) => {
                    // FORCE CLEAN TITLES for Manual Mode
                    // This bypasses any state contamination or history "Undefined" issues
                    const displayTitle = item.title;

                    return (
                        <div key={item.id} className="flex flex-col gap-3">
                            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">
                                {displayTitle}
                            </div>
                            <GenerationWorkspace
                                data={item}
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
                                characterImage={characterImage} setCharacterImage={setCharacterImage} // NEW: Pass down
                                onUpdate={(updated) => handleUpdateItem(index, updated)}
                                asin={asin}
                                styleDescription={styleDescription}
                                recreatedSettings={recreatedSettings}
                                onRecreate={handleRecreateImage}
                                globalInstructions={combinedGlobalInstructions} // PASS COMBINED
                                productName={productData?.title} // NEW: Pass Product Identity
                            />
                        </div>
                    );
                })}

                {/* V8 SECONDARY ANGLES LIST */}
                {!isLoadingStrategy && secondaryItems.length > 0 && (
                    <div className="w-full max-w-[1587px] mt-12 bg-white rounded-xl border border-gray-200 p-8">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="text-sm font-bold uppercase tracking-widest text-gray-400">Secondary Angles</div>
                            <div className="bg-gray-100 text-gray-500 text-xs px-2 py-0.5 rounded-full font-bold">{secondaryItems.length}</div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {secondaryItems.map((item, i) => (
                                <div key={i} className="p-4 border border-gray-100 rounded-lg bg-gray-50/50 hover:bg-gray-50 transition-colors">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">{item.theme || "Angle"}</div>
                                    </div>
                                    <div className="text-sm font-bold text-gray-800 mb-1 leading-snug">{item.headline}</div>
                                    {item.bullets && item.bullets[0] && (
                                        <div className="text-xs text-gray-500 line-clamp-2">{item.bullets[0]}</div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Global Instructions Panel (Fixed Bottom) */}
            <GlobalInstructionsPanel
                productRules={productRules}
                setProductRules={setProductRules}
                brandRules={brandRules}
                setBrandRules={setBrandRules}
            />
        </div>
    );
}
