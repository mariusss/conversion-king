"use client";

import { Download, ZoomIn, Trash2, Copy, PenLine, Sparkles, Undo, X, Check, Square, Monitor, Type, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { DrawingCanvas } from "./DrawingCanvas";
import { RecreateButton } from "./RecreateButton";
import { PremiumScanner } from "./PremiumScanner";



import type { ProductStrategyData } from "@/lib/types";

export interface GenerationItem {
    url: string;
    originalUrl?: string; // Original source image for quality preservation
    prompt: string;
    title?: string;
    aspectRatio?: string;
    resolution?: string;
}

export interface GenerationResult {
    id: string;
    imageUrl: string;
    prompt: string;
    thumbnails: GenerationItem[];
    title?: string;
    strategy?: ProductStrategyData;
    holisticItem?: import("@/lib/types").HolisticStrategyItem;
    productContext?: string;
    aspectRatio?: string;
    resolution?: string;
}

export function GenerationContent({
    data,
    activeTab,
    activeFonts,
    editTrigger,
    currentPrompt,
    onPromptChange,
    onRecreate,
    onTextEdit,
    onUpdate,
    isGenerating
}: {
    data: GenerationResult,
    activeTab: 'image' | 'text',
    activeFonts?: { heading: string, secondary: string },
    editTrigger?: number,
    currentPrompt?: string,
    onPromptChange?: (val: string) => void,
    onRecreate?: (imageUrl: string) => void,
    onTextEdit?: (imageUrl: string, instruction: string) => void,
    onUpdate?: (updatedData: GenerationResult) => void,
    isGenerating?: boolean
}) {
    // State now tracks the full item object for the Main Display
    // State now tracks the full item object for the Main Display
    const [selectedItem, setSelectedItem] = useState<GenerationItem>(() => {
        // FAST LOAD Fix: Check if we have a main image, if not, grab first thumbnail
        if (data.imageUrl) {
            return {
                url: data.imageUrl,
                prompt: data.prompt,
                title: data.title,
                aspectRatio: data.aspectRatio || "1:1",
                resolution: data.resolution || "4K"
            };
        }

        // Fallback to first thumbnail if main image is empty
        if (data.thumbnails && data.thumbnails.length > 0) {
            const first = data.thumbnails[0];
            return {
                url: first.url,
                prompt: first.prompt,
                title: first.title,
                aspectRatio: first.aspectRatio || "1:1",
                resolution: first.resolution || "4K"
            };
        }

        // Default empty
        return {
            url: '',
            prompt: data.prompt || '',
            title: data.title,
            aspectRatio: data.aspectRatio || "1:1",
            resolution: data.resolution || "4K"
        };
    });

    // Lightbox State
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    // Track the index in the "virtual gallery" (Main + Grid)
    const [lightboxIndex, setLightboxIndex] = useState(0);

    // Grid items now store full GenerationItem objects or null
    const [gridItems, setGridItems] = useState<(GenerationItem | null)[]>(() => {
        // Unified Grid: Just use thumbnails as source of truth for history
        // We assume data.thumbnails contains the full history including potentially the current main image
        const allItems = data.thumbnails || [];

        // If thumbnails is empty but we have a main image, show it (Initial state)
        if (allItems.length === 0 && data.imageUrl) {
            return [{
                url: data.imageUrl,
                prompt: data.prompt,
                title: data.title,
                aspectRatio: data.aspectRatio,
                resolution: data.resolution
            }];
        }

        const targetLen = Math.max(10, allItems.length);
        return Array.from({ length: targetLen }).map((_, i) => allItems[i] || null);
    });

    // Sync state with props when data changes
    useEffect(() => {
        // Logic mirrors initialization: prioritize main, allow fallback
        let nextItem: GenerationItem;

        if (data.imageUrl) {
            // Try to find the image object in thumbnails to get full metadata if possible
            const foundInHistory = data.thumbnails?.find(t => t.url === data.imageUrl);
            nextItem = foundInHistory || {
                url: data.imageUrl,
                prompt: data.prompt,
                title: data.title,
                aspectRatio: data.aspectRatio || "1:1",
                resolution: data.resolution || "4K"
            };
        } else if (data.thumbnails && data.thumbnails.length > 0) {
            const first = data.thumbnails[0];
            nextItem = {
                url: first.url,
                prompt: first.prompt,
                title: first.title,
                aspectRatio: first.aspectRatio || "1:1",
                resolution: first.resolution || "4K"
            };
        } else {
            nextItem = {
                url: '',
                prompt: data.prompt || '',
                title: data.title,
                aspectRatio: data.aspectRatio || "1:1",
                resolution: data.resolution || "4K"
            };
        }

        setSelectedItem(nextItem);

        // Grid Maintenance: Keep it static based on history
        // Only update if thumbnails length changes (new generation) or forces a refresh
        // We do typically want to update grid if data.thumbnails changes
        const allItems = data.thumbnails || [];

        // EDGE CASE: If thumbnails is empty but we have main image, show it
        let gridSource = allItems;
        if (allItems.length === 0 && data.imageUrl) {
            gridSource = [{
                url: data.imageUrl,
                prompt: data.prompt,
                title: data.title,
                aspectRatio: data.aspectRatio,
                resolution: data.resolution
            }];
        }

        // De-dup just in case
        const uniqueItems = gridSource.filter((item, index, self) =>
            index === self.findIndex((t) => t.url === item.url) && item.url
        );

        setGridItems(uniqueItems.length > 0 ? uniqueItems : []);
    }, [data.imageUrl, data.thumbnails]); // Only re-run if explicit data changes

    // Fix: Sync with dynamic prompt from Workspace
    useEffect(() => {
        if (typeof currentPrompt === 'string') {
            setSelectedItem(prev => ({ ...prev, prompt: currentPrompt }));
        }
    }, [currentPrompt]);

    // ===== MARKING & MAGIC EDIT STATE =====
    const [isMarking, setIsMarking] = useState(false);
    const [hasMarking, setHasMarking] = useState(false);
    const [drawingPaths, setDrawingPaths] = useState<{ x: number; y: number }[][]>([]);
    const [editInstruction, setEditInstruction] = useState("");
    const [isMagicEditing, setIsMagicEditing] = useState(false);
    const [magicProgress, setMagicProgress] = useState(0);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    // Simulated progress for Magic Edit
    useEffect(() => {
        if (!isMagicEditing) {
            setMagicProgress(0);
            return;
        }

        const interval = setInterval(() => {
            setMagicProgress(prev => {
                if (prev >= 95) return prev;
                return prev + Math.random() * 5;
            });
        }, 300);

        return () => clearInterval(interval);
    }, [isMagicEditing]);


    const handleCopyPrompt = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (selectedItem.prompt) {
            navigator.clipboard.writeText(selectedItem.prompt);
        }
    };

    const handleDownload = async (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            const imageUrl = selectedItem.url;
            if (!imageUrl) return;

            // Fetch the image
            const response = await fetch(imageUrl);
            const blob = await response.blob();

            // Create download link
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;

            // Generate filename with product title and timestamp
            const title = selectedItem.title?.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'image';
            const timestamp = new Date().getTime();
            link.download = `${title}_${timestamp}.png`;

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Download failed:', error);
            alert('Failed to download image');
        }
    };

    const handleImageDelete = async (urlToDelete: string) => {
        // Optimistic UI Update
        const targetItem = gridItems.find(item => item?.url === urlToDelete) ||
            (selectedItem.url === urlToDelete ? selectedItem : null);

        console.log(`[DELETE] Request to delete: ${urlToDelete}`);
        console.log(`[DELETE] Current Grid Items:`, gridItems.length);


        // 1. Update Grid
        const newGridItems = gridItems.filter(item => item?.url !== urlToDelete);
        setGridItems(newGridItems);

        // 2. Update Selected Item if we just deleted it
        if (selectedItem.url === urlToDelete) {
            // Try to pick the first item from the *new* grid
            const nextItem = newGridItems.find(item => item !== null) || null;
            if (nextItem) {
                setSelectedItem(nextItem);
            } else {
                // No images left, reset to empty state or keep empty
                setSelectedItem({
                    url: '',
                    prompt: '',
                    title: '',
                    aspectRatio: '1:1',
                    resolution: '4K'
                });
            }
        }

        // 3. Update Parent (Persist to session state)
        if (onUpdate) {
            const updatedThumbnails = data.thumbnails.filter(
                thumb => thumb.url !== urlToDelete
            );
            console.log(`[DELETE] Thumbnails before: ${data.thumbnails.length}, after: ${updatedThumbnails.length}`);

            // Critical Fix: If we deleted the "primary" image (data.imageUrl), we MUST update it
            // otherwise the parent will pass the old deleted URL back down, effectively resurrecting it.
            let nextMainImage = data.imageUrl;
            let nextPrompt = data.prompt;

            if (data.imageUrl === urlToDelete) {
                // If we deleted the main image, pick the first available from updated thumbnails
                // or fallback to empty
                const nextItem = updatedThumbnails[0];
                nextMainImage = nextItem ? nextItem.url : '';
                nextPrompt = nextItem ? nextItem.prompt : '';
            }

            onUpdate({
                ...data,
                imageUrl: nextMainImage, // Update the main image pointer
                prompt: nextPrompt,
                thumbnails: updatedThumbnails
            });
        }

        // 4. Delete from Server
        try {
            await fetch('/api/library/images', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageUrl: urlToDelete })
            });
        } catch (error) {
            console.error("Failed to delete image from server:", error);
            // In a production app, we might revert the UI here on failure
        }
    };

    // SWAP LOGIC: Simply Select the clicked item (Standard Gallery Behavior)
    const handleSwapSelection = (newItem: GenerationItem) => {
        if (!newItem || newItem.url === selectedItem.url) return;

        // 1. Local Update Only (View Change)
        setSelectedItem(newItem);

        // 2. Persist to Parent 
        // We update 'imageUrl' to the new selection, but KEEP 'thumbnails' order intact.
        if (onUpdate) {
            // Use current gridItems source of truth for history order
            const currentHistory = gridItems.filter((i): i is GenerationItem => i !== null);

            onUpdate({
                ...data,
                imageUrl: newItem.url, // Update Reference Pointer
                thumbnails: currentHistory // Keep History Order Unchanged
            });
        }
    };

    // ===== MARKING MODE HANDLERS =====
    const handleStartMarking = () => {
        setIsMarking(true);
        setHasMarking(false);
        setDrawingPaths([]);
    };

    const handleDoneMarking = () => {
        setIsMarking(false);
        setHasMarking(true);
    };

    const handleUndoPath = () => {
        setDrawingPaths(prev => prev.slice(0, -1));
    };

    const handleClearPaths = () => {
        setDrawingPaths([]);
    };

    // ===== MAGIC EDIT HANDLERS =====
    const handleMagicEdit = async () => {
        if (!editInstruction.trim()) {
            alert("Please provide edit instructions");
            return;
        }

        setIsMagicEditing(true);

        try {
            // Check if we have a mask (marked areas) or doing text-only editing
            const hasMask = drawingPaths.length > 0;
            let maskBase64 = null;

            if (hasMask) {
                // Generate high-res mask (1024x1024) for marked editing
                maskBase64 = generateMaskImage(drawingPaths, 1024);
            }
            // If no mask, API will do intelligent text-only editing

            // QUALITY PRESERVATION: Always use original source image
            const sourceImageUrl = selectedItem.originalUrl || selectedItem.url;

            const response = await fetch('/api/magic-edit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    imageUrl: sourceImageUrl, // ✅ Use pristine original
                    maskImage: maskBase64, // Will be null for text-only editing
                    instruction: editInstruction,
                    imageSize: selectedItem.resolution || "4K"
                })
            });

            if (response.ok) {
                const result = await response.json();
                setPreviewUrl(result.imageUrl);
                setMagicProgress(100);
            } else {
                const error = await response.json();
                console.error("Magic Edit API Error:", error);
                alert(`Magic Edit failed: ${error.error || error.details || 'Unknown error'}`);
            }
        } catch (error) {
            console.error("Magic Edit error:", error);
            alert("Failed to perform Magic Edit");
        } finally {
            setIsMagicEditing(false);
        }
    };

    const handleKeepEdit = () => {
        if (previewUrl) {
            // QUALITY PRESERVATION: Preserve originalUrl reference
            const editedItem: GenerationItem = {
                url: previewUrl,
                originalUrl: selectedItem.originalUrl || selectedItem.url, // ✅ Keep original
                prompt: `Edited: ${editInstruction}`,
                title: selectedItem.title,
                aspectRatio: selectedItem.aspectRatio,
                resolution: selectedItem.resolution
            };

            // Add the edited image to the grid (prepend to start)
            // The original image stays as selectedItem
            setGridItems(prev => {
                const newGrid = [editedItem, ...prev];
                // Keep the grid at the same length
                return newGrid.slice(0, prev.length);
            });

            // PERSISTENCE: Update parent component with new thumbnails AND main image
            // ✅ FIX: Use current gridItems (reflects deletions) instead of stale data.thumbnails
            if (onUpdate) {
                // Filter out null placeholders from gridItems to get actual images
                const currentImages = gridItems.filter((item): item is GenerationItem => item !== null);
                const updatedThumbnails = [editedItem, ...currentImages];
                onUpdate({
                    ...data,
                    imageUrl: editedItem.url, // ✅ FIX: Update main image to show the edit
                    thumbnails: updatedThumbnails
                });
            }

            // ✅ FIX: Update selectedItem to show the new edited image immediately
            setSelectedItem(editedItem);

            // Clear editing state
            setPreviewUrl(null);
            setDrawingPaths([]);
            setEditInstruction("");
            setHasMarking(false);
        }
    };

    const handleDiscardEdit = () => {
        setPreviewUrl(null);
        // Keep the drawing and instruction for retry
    };

    // Helper to generate mask image from paths
    const generateMaskImage = (paths: { x: number; y: number }[][], size: number): string => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';

        // Black background (KEEP)
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, size, size);

        // White strokes (EDIT)
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 40 * (size / 500); // Scale brush size
        ctx.strokeStyle = 'white';

        paths.forEach(path => {
            if (path.length < 2) {
                if (path.length === 1) {
                    ctx.beginPath();
                    ctx.arc(path[0].x * size, path[0].y * size, ctx.lineWidth / 2, 0, Math.PI * 2);
                    ctx.fillStyle = 'white';
                    ctx.fill();
                }
                return;
            }
            ctx.beginPath();
            ctx.moveTo(path[0].x * size, path[0].y * size);
            for (let i = 1; i < path.length; i++) {
                ctx.lineTo(path[i].x * size, path[i].y * size);
            }
            ctx.stroke();
        });

        return canvas.toDataURL('image/png');
    };


    // Virtual Gallery for Lightbox: [Main, ...Grid]
    const getGalleryItems = () => [selectedItem, ...gridItems.filter((i): i is GenerationItem => i !== null)];

    // Keyboard Navigation for Lightbox
    useEffect(() => {
        if (!isLightboxOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            const gallery = getGalleryItems();

            if (e.key === 'ArrowRight') {
                setLightboxIndex(prev => (prev + 1) % gallery.length);
            } else if (e.key === 'ArrowLeft') {
                setLightboxIndex(prev => (prev - 1 + gallery.length) % gallery.length);
            } else if (e.key === 'Escape') {
                // SYNC ON CLOSE: Update main image to what was being viewed
                const current = gallery[lightboxIndex];
                if (current) setSelectedItem(current);
                setIsLightboxOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isLightboxOpen, selectedItem, gridItems, lightboxIndex]); // Added lightboxIndex dependency

    // Derived state for what to show in Lightbox
    const galleryItems = getGalleryItems();
    const currentLightboxItem = galleryItems[lightboxIndex] || selectedItem;

    const handleCloseLightbox = () => {
        // SYNC ON CLOSE
        if (currentLightboxItem) setSelectedItem(currentLightboxItem);
        setIsLightboxOpen(false);
    };

    // --- TEXT EDIT FEATURE ---
    const [isExtracting, setIsExtracting] = useState(false);
    const [isTextEditorOpen, setIsTextEditorOpen] = useState(false);
    const [extractedText, setExtractedText] = useState("");
    const [textEditPrompt, setTextEditPrompt] = useState("");

    const handleExtractText = async (targetUrl?: string) => {
        const urlToUse = targetUrl || selectedItem?.url;
        if (!urlToUse) return;

        setIsExtracting(true);
        try {
            let payload: any = { imageUrl: urlToUse };

            // Handle Blob URLs (Client-side fetch & convert)
            if (urlToUse.startsWith('blob:')) {
                console.log("Converting Blob URL to Base64 for extraction...");
                const blobRes = await fetch(urlToUse);
                const blob = await blobRes.blob();
                const reader = new FileReader();
                const base64Promise = new Promise<string>((resolve) => {
                    reader.onloadend = () => {
                        const base64 = (reader.result as string).split(',')[1];
                        resolve(base64);
                    };
                });
                reader.readAsDataURL(blob);
                const base64 = await base64Promise;
                payload = { imageBase64: base64, mimeType: blob.type };
            }

            const res = await fetch('/api/extract-text', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (data.text && data.text.trim().length > 0) {
                setExtractedText(data.text);
                setTextEditPrompt(`Change the text "${data.text.substring(0, 20)}..." to: `);
                setIsTextEditorOpen(true);
            } else {
                // Show Debug Info or Error
                const debugStr = JSON.stringify(data.debug || {});
                const errorStr = data.error || "No readable text found in this image.";
                alert(`Extraction Result: ${errorStr}\n(This image might be too blurry or have no text)`);
                console.warn("Extraction Result:", data);
            }
        } catch (e: any) {
            console.error("Extraction failed", e);
            alert(`Failed to extract text: ${e.message}`);
        } finally {
            setIsExtracting(false);
        }
    };

    // Lightbox Keyboard Navigation
    useEffect(() => {
        if (!isLightboxOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') {
                setLightboxIndex(prev => (prev + 1) % galleryItems.length);
            } else if (e.key === 'ArrowLeft') {
                setLightboxIndex(prev => (prev - 1 + galleryItems.length) % galleryItems.length);
            } else if (e.key === 'Escape') {
                setIsLightboxOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isLightboxOpen, galleryItems.length]);

    return (
        <div className="w-full h-full bg-white relative">
            {/* Text Editor Dialog */}
            {isTextEditorOpen && (
                <div className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-lg">
                        <h3 className="text-lg font-bold mb-4">Edit Text in Image</h3>
                        <div className="mb-4">
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Text Content (Edit to Change)</label>
                            <textarea
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 min-h-[120px] mb-4 focus:ring-2 focus:ring-blue-500 outline-none"
                                rows={5}
                                value={extractedText}
                                onChange={(e) => setExtractedText(e.target.value)}
                            />
                            <p className="text-xs text-gray-400 italic">
                                Tip: The AI will replace the original text with whatever you type above, maintaining the original font style.
                            </p>
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsTextEditorOpen(false)}
                                className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg text-sm font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    if (onTextEdit && selectedItem) {
                                        // Auto-generate the instruction here, invisible to user
                                        const instruction = `Change the text in the image to: "${extractedText}". Maintain exact font style, color, and perspective.`;
                                        onTextEdit(selectedItem.url, instruction);
                                        setIsTextEditorOpen(false);
                                    }
                                }}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-2"
                            >
                                <Sparkles className="w-4 h-4" />
                                Generate Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Lightbox Modal */}
            {isLightboxOpen && (
                <div
                    className="fixed inset-0 z-[100] bg-white/95 backdrop-blur-sm flex items-center justify-center p-12 animate-in fade-in duration-200"
                    onClick={handleCloseLightbox}
                >
                    <div
                        className="relative w-full h-full flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={currentLightboxItem.url}
                            alt="Full Size Result"
                            className="max-w-full max-h-full object-contain shadow-2xl rounded-lg"
                        />

                        {/* Navigation Arrows */}
                        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-4 pointer-events-none">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxIndex(prev => (prev - 1 + galleryItems.length) % galleryItems.length);
                                }}
                                className="p-3 bg-white/80 rounded-full shadow-lg backdrop-blur text-gray-800 opacity-50 hover:opacity-100 transition-opacity pointer-events-auto cursor-pointer"
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxIndex(prev => (prev + 1) % galleryItems.length);
                                }}
                                className="p-3 bg-white/80 rounded-full shadow-lg backdrop-blur text-gray-800 opacity-50 hover:opacity-100 transition-opacity pointer-events-auto cursor-pointer"
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                            </button>
                        </div>

                        <div className="absolute top-4 right-4 flex gap-2">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    // FIX: Pass explicit URL from currently viewed lightbox item
                                    if (currentLightboxItem?.url) {
                                        handleExtractText(currentLightboxItem.url);
                                    }
                                }}
                                className="p-2 bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-md transition-all cursor-pointer"
                                title="Extract Text"
                            >
                                {isExtracting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Type className="w-5 h-5" />}
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const link = document.createElement('a');
                                    link.href = currentLightboxItem.url;
                                    link.download = `image_${Date.now()}.png`;
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                }}
                                className="p-2 bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-md transition-all cursor-pointer"
                                title="Download"
                            >
                                <Download className="w-5 h-5" />
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm("Are you sure you want to delete this image?")) {
                                        handleImageDelete(currentLightboxItem.url);
                                        if (galleryItems.length <= 1) {
                                            setIsLightboxOpen(false);
                                        } else {
                                            setLightboxIndex(prev => (prev - 1 + galleryItems.length) % galleryItems.length);
                                        }
                                    }
                                }}
                                className="p-2 bg-black/50 hover:bg-red-600/90 text-white rounded-full backdrop-blur-md transition-all cursor-pointer"
                                title="Delete"
                            >
                                <Trash2 className="w-5 h-5" />
                            </button>
                            <button
                                onClick={handleCloseLightbox}
                                className="p-2 bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-md transition-all cursor-pointer"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ... Rest of Component ... */}

            <div className={cn("flex items-start h-full", activeTab === 'text' ? "gap-4" : "gap-0")}>

                {activeTab === 'text' ? (
                    <div className="flex justify-center items-center h-full w-full pt-8 pb-8 px-8">
                        {/* --- TEXT MODE: CENTERED CANVAS --- */}
                        <div className="w-[552px] flex-shrink-0">
                            <EditableTextCanvas
                                data={data}
                                activeFonts={activeFonts}
                                editTrigger={editTrigger}
                                onSave={(newText) => {
                                    if (onUpdate) {
                                        // Deep update the holistic item text
                                        const updatedHolisticItem = {
                                            ...(data.holisticItem || {}),
                                            overlay_text: newText
                                        };
                                        onUpdate({
                                            ...data,
                                            holisticItem: updatedHolisticItem as any // Cast to satisfy type checker if needed, but should match
                                        });
                                    }
                                }}
                            />
                        </div>
                    </div>
                ) : (

                    <div className="flex-1 h-full min-h-0 flex items-start justify-center py-8">
                        <div className="flex gap-8 h-full min-h-0">

                            {/* --- IMAGE MODE: MAIN STAGE --- */}
                            <div className="flex-1 h-full min-h-0 flex flex-col items-center justify-start pl-6 overflow-hidden pt-0">
                                {/* Main Image Container */}
                                <div className="relative w-full flex flex-col items-center justify-start">

                                    {/* MARKING TOOLBAR (appears above image when marking) */}
                                    {isMarking && (
                                        <div className="w-full mb-3 flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <PenLine className="w-5 h-5 text-red-600" />
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={handleUndoPath}
                                                    disabled={drawingPaths.length === 0}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                                >
                                                    <Undo className="w-3.5 h-3.5" />
                                                    Undo
                                                </button>
                                                <button
                                                    onClick={handleClearPaths}
                                                    disabled={drawingPaths.length === 0}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                    Clear
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setIsMarking(false);
                                                        setDrawingPaths([]);
                                                    }}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-400 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                    Cancel
                                                </button>
                                                <button
                                                    onClick={handleDoneMarking}
                                                    className="flex items-center gap-1.5 px-4 py-1.5 bg-red-600 text-white rounded-md text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                    Done Marking
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* PREVIEW REVIEW TOOLBAR */}
                                    {previewUrl && (
                                        <div className="w-full mb-3 flex items-center justify-between gap-2 bg-purple-50 border border-purple-200 rounded-lg px-4 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <Sparkles className="w-4 h-4 text-purple-600" />
                                                <span className="text-sm font-semibold text-purple-900">Preview Mode</span>
                                                <span className="text-xs text-purple-700">Review the edited result</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={handleDiscardEdit}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-purple-300 rounded-md text-xs font-medium text-purple-700 hover:bg-purple-50 transition-colors cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                    Discard
                                                </button>
                                                <button
                                                    onClick={handleKeepEdit}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-md text-xs font-semibold hover:bg-purple-700 transition-colors cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                    Keep Changes
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    <div
                                        className={cn(
                                            "relative w-[500px] h-[500px] border flex items-center justify-center overflow-hidden group shadow-sm transition-all duration-300 bg-white",
                                            isMarking ? "border-red-500 ring-4 ring-red-50/50 cursor-crosshair" : "border-gray-100 cursor-zoom-in"
                                        )}
                                        onClick={() => {
                                            if (selectedItem.url && !isMarking) {
                                                setLightboxIndex(0);
                                                setIsLightboxOpen(true);
                                            }
                                        }}
                                    >

                                        {/* PREMIUM SCANNER + CONTENT */}
                                        <div className="relative w-full h-full">
                                            <PremiumScanner
                                                isGenerating={!!isGenerating}
                                                imageUrl={previewUrl || selectedItem.url}
                                                className="w-full h-full rounded-none"
                                            >
                                                {/* IMAGE LAYER */}
                                                {(previewUrl || selectedItem.url) ? (
                                                    <img
                                                        src={previewUrl || selectedItem.url}
                                                        alt="Generated Result"
                                                        // Apply "mix-blend-multiply" only when NOT generating/scanning to ensure it sits nicely on white
                                                        // But during scan (dark mode), we might want standard blend.
                                                        className={cn(
                                                            "w-full h-full object-contain transition-opacity duration-300",
                                                            !isGenerating && "mix-blend-multiply"
                                                        )}
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                        Waiting to generate...
                                                    </div>
                                                )}

                                                {/* DRAWING CANVAS (Overlay on top of image inside scanner) */}
                                                {(isMarking || hasMarking) && (
                                                    <DrawingCanvas
                                                        paths={drawingPaths}
                                                        setPaths={setDrawingPaths}
                                                        readOnly={!isMarking}
                                                    />
                                                )}
                                            </PremiumScanner>
                                            {/* Action Buttons Overlay */}
                                            {!isGenerating && (previewUrl || selectedItem.url) && !isMarking && (
                                                <>
                                                    {/* BOTTOM-LEFT: Metadata Overlay (HUD) */}
                                                    <div className="absolute bottom-4 left-4 max-w-[320px] bg-gray-900/95 backdrop-blur-md rounded-xl p-4 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 shadow-2xl border border-white/10">
                                                        <div className="flex items-center justify-between mb-2">
                                                            <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                                                <span>PROMPT</span>
                                                                <span>•</span>
                                                                <span>{selectedItem.aspectRatio}</span>
                                                                <span>•</span>
                                                                <span>{selectedItem.resolution}</span>
                                                            </div>
                                                            <button
                                                                onClick={handleCopyPrompt}
                                                                className="text-gray-400 hover:text-white transition-colors"
                                                                title="Copy Prompt"
                                                            >
                                                                <Copy className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                        <p className="text-xs text-gray-200 leading-relaxed line-clamp-3">
                                                            {selectedItem.prompt}
                                                        </p>
                                                    </div>

                                                    {/* BOTTOM-RIGHT: Action Buttons */}
                                                    <div className="absolute bottom-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                                        {onRecreate && selectedItem.url && (
                                                            <RecreateButton
                                                                imageUrl={selectedItem.url}
                                                                onRecreate={() => onRecreate(selectedItem.url)}
                                                                className="p-2.5 bg-black/80 hover:bg-purple-600 text-white rounded-full backdrop-blur-md border border-white/10 hover:border-purple-500 transition-all shadow-lg hover:text-white opacity-100"
                                                            />
                                                        )}
                                                        <button
                                                            onClick={handleDownload}
                                                            className="p-2.5 bg-black/80 hover:bg-blue-600 text-white rounded-full backdrop-blur-md border border-white/10 hover:border-blue-500 transition-all shadow-lg cursor-pointer"
                                                            title="Download"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (selectedItem.url) {
                                                                    handleImageDelete(selectedItem.url);
                                                                }
                                                            }}
                                                            className="p-2.5 bg-black/80 hover:bg-red-600 text-white rounded-full backdrop-blur-md border border-white/10 hover:border-red-500 transition-all shadow-lg cursor-pointer"
                                                            title="Delete"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}


                                        </div>
                                    </div>

                                    {/* CONTROL BUTTONS BELOW IMAGE */}
                                    {/* MAGIC EDIT INPUT (when marking is done) */}
                                    {hasMarking && !previewUrl && (
                                        <>
                                            {/* Marking controls */}
                                            <div className="mt-6 w-full flex items-center justify-between gap-3 px-2">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-md">
                                                        <Check className="w-3.5 h-3.5 text-green-600" />
                                                        <span className="text-xs font-semibold text-green-900">Areas marked</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => {
                                                            setIsMarking(true);
                                                            setHasMarking(false);
                                                        }}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                                                    >
                                                        <PenLine className="w-3.5 h-3.5" />
                                                        Edit Marking
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setDrawingPaths([]);
                                                            setHasMarking(false);
                                                            setEditInstruction("");
                                                        }}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-300 rounded-md text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                        Clear All
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Magic Edit input */}
                                            <div className="mt-3 w-full flex items-center gap-3">
                                                <input
                                                    type="text"
                                                    value={editInstruction}
                                                    onChange={(e) => setEditInstruction(e.target.value)}
                                                    placeholder="Describe how to edit this image..."
                                                    className="flex-1 px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                    disabled={isMagicEditing}
                                                />
                                                <button
                                                    onClick={() => {
                                                        if (!editInstruction.trim()) {
                                                            alert("Please describe how you want to edit the image first.");
                                                            return;
                                                        }
                                                        handleMagicEdit();
                                                    }}
                                                    disabled={isMagicEditing}
                                                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer
                                                        ${!editInstruction.trim() ? "bg-gray-200 text-gray-400 hover:bg-gray-200" : "bg-purple-600 text-white hover:bg-purple-700"}`}
                                                >
                                                    <Sparkles className="w-4 h-4" />
                                                    {isMagicEditing ? `Editing... ${Math.round(magicProgress)}%` : 'Magic Edit'}
                                                </button>
                                            </div>
                                        </>
                                    )}

                                    {!isMarking && !hasMarking && !previewUrl && (
                                        <div className="mt-6 flex flex-col items-center gap-4 w-full max-w-xl mx-auto">
                                            {/* Mark Areas Button */}
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={handleStartMarking}
                                                    disabled={isMarking}
                                                    className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700 shadow-sm disabled:opacity-50 cursor-pointer"
                                                >
                                                    <PenLine className="w-4 h-4" />
                                                    Mark areas
                                                </button>
                                                <button
                                                    onClick={() => handleExtractText()}
                                                    disabled={isExtracting}
                                                    className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700 shadow-sm disabled:opacity-50 cursor-pointer"
                                                >
                                                    {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Type className="w-4 h-4" />}
                                                    Extract Text
                                                </button>
                                            </div>

                                            {/* Edit Input and Button */}
                                            <div className="w-full flex items-center gap-3">
                                                <input
                                                    type="text"
                                                    value={editInstruction}
                                                    onChange={(e) => setEditInstruction(e.target.value)}
                                                    placeholder="Describe how to edit this image..."
                                                    className="flex-1 px-4 py-3 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                />
                                                <button
                                                    onClick={() => {
                                                        if (!editInstruction.trim()) {
                                                            alert("Please describe how you want to edit the image first.");
                                                            return;
                                                        }
                                                        handleMagicEdit();
                                                    }}
                                                    disabled={isMagicEditing}
                                                    className={`flex items-center justify-center gap-2 px-6 py-3 w-[180px] rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap
                                                        ${!editInstruction.trim() ? "bg-gray-200 text-gray-400 hover:bg-gray-200" : "bg-purple-600 text-white hover:bg-purple-700"}`}
                                                >
                                                    <Sparkles className="w-4 h-4" />
                                                    {isMagicEditing ? `Editing... ${Math.round(magicProgress)}%` : 'Magic Edit'}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                </div>




                            </div>
                            {/* --- RIGHT COLUMN: HISTORY GRID --- */}
                            <div className="w-[280px] flex-shrink-0 h-full min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent pb-8">
                                <div className="grid grid-cols-2 gap-4 pb-4">
                                    {gridItems.map((thumb, i) => (
                                        <div
                                            key={i}
                                            onClick={() => thumb && handleSwapSelection(thumb)}
                                            className={`w-[120px] h-[120px] rounded-xl border flex items-center justify-center overflow-hidden transition-all relative group
                                    ${thumb
                                                    ? 'bg-white border-gray-200 hover:border-purple-300 cursor-pointer'
                                                    : 'bg-gray-50 border-gray-200 cursor-default'
                                                }`}
                                        >
                                            {thumb ? (
                                                <>
                                                    <img src={thumb.url} className="w-full h-full object-cover" alt={`Generated ${i + 1}`} />

                                                    {/* Recreate Button - Positioned to the left of Trash (right-8) */}
                                                    {onRecreate && (
                                                        <RecreateButton
                                                            imageUrl={thumb.url}
                                                            onRecreate={() => onRecreate(thumb.url)}
                                                            className="absolute top-1 right-8 opacity-0 group-hover:opacity-100"
                                                        />
                                                    )}

                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleImageDelete(thumb.url);
                                                        }}
                                                        className="absolute top-1 right-1 p-1.5 bg-white/90 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 hover:text-red-600 shadow-sm cursor-pointer z-10"
                                                        title="Delete"
                                                    >

                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>

    );
}

// TypographyReference extracted to separate file for Hover Modal usage



function EditableTextCanvas({
    data,
    activeFonts,
    editTrigger,
    onSave
}: {
    data: GenerationResult,
    activeFonts?: { heading: string, secondary: string },
    editTrigger?: number,
    onSave: (newText: any) => void
}) {
    const [isEditing, setIsEditing] = useState(false);

    // Initialize content from the strategy data (Holistic Item)
    // We use a key based on data.id to force re-init when switching items
    const [content, setContent] = useState(() => {
        if (data.holisticItem?.overlay_text) {
            return {
                heading: data.holisticItem.overlay_text.headline ?? "Your Brand Headline",
                subheading: data.holisticItem.overlay_text.subheading ?? "Supporting message here",
                callouts: Array.isArray(data.holisticItem.overlay_text.callouts)
                    ? data.holisticItem.overlay_text.callouts.join('\n')
                    : (data.holisticItem.overlay_text.callouts ?? "Key benefit text"),
                trust: Array.isArray(data.holisticItem.overlay_text.trust_badges)
                    ? data.holisticItem.overlay_text.trust_badges.join('\n')
                    : (data.holisticItem.overlay_text.trust_badges ?? "")
            };
        }
        // FALLBACK PRIORITY: Item Title -> Content Strategy -> Role -> Product Name
        const fallbackHeadline = data.holisticItem?.title ||
            data.holisticItem?.content_strategy ||
            (data.holisticItem?.role ? data.holisticItem.role.replace(/_/g, ' ') : null) ||
            (data.strategy as any)?.title ||
            data.title ||
            "Premium Product";

        return {
            heading: fallbackHeadline,
            subheading: "Experience the difference",
            callouts: "", // Clear callouts to prevent unwanted icons
            trust: ""
        };
    });

    // Update local state when data changes externally (e.g. switching items)
    useEffect(() => {
        if (data.holisticItem?.overlay_text) {
            setContent({
                heading: data.holisticItem.overlay_text.headline ?? "Your Brand Headline",
                subheading: data.holisticItem.overlay_text.subheading ?? "Supporting message here",
                callouts: Array.isArray(data.holisticItem.overlay_text.callouts)
                    ? data.holisticItem.overlay_text.callouts.join('\n')
                    : (data.holisticItem.overlay_text.callouts ?? "Key benefit text"),
                trust: Array.isArray(data.holisticItem.overlay_text.trust_badges)
                    ? data.holisticItem.overlay_text.trust_badges.join('\n')
                    : (data.holisticItem.overlay_text.trust_badges ?? "")
            });
        }
    }, [data.id, data.holisticItem]);

    useEffect(() => {
        if (editTrigger && editTrigger > 0) {
            setIsEditing(true);
        }
    }, [editTrigger]);

    const handleSave = () => {
        setIsEditing(false);
        // Bubble up changes
        onSave({
            headline: content.heading,
            subheading: content.subheading,
            callouts: content.callouts.split('\n').filter(Boolean),
            trust_badges: content.trust.split('\n').filter(Boolean)
        });
    };

    return (
        <div className="w-[552px] h-[552px] relative bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col items-center justify-center bg-[image:radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] group">

            {/* Edit Hint - Only show if not editing */}
            {!isEditing && (
                <div className="absolute top-4 right-4 bg-gray-900 text-white text-[9px] font-bold px-2 py-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-sm z-10">
                    Double-click to edit text
                </div>
            )}

            {isEditing ? (
                /* Edit Form Overlay */
                <div className="absolute inset-0 bg-white p-6 flex flex-col animate-in fade-in zoom-in-95 duration-200 overflow-y-auto z-10">
                    <div className="space-y-4 max-w-md mx-auto w-full">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Heading (First line)</label>
                            <input
                                value={content.heading}
                                onChange={(e) => setContent({ ...content, heading: e.target.value })}
                                className="w-full p-2.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all font-medium"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Subheading (Second line)</label>
                            <textarea
                                value={content.subheading}
                                onChange={(e) => setContent({ ...content, subheading: e.target.value })}
                                rows={2}
                                className="w-full p-2.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all resize-none"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Key Benefits (max 5 lines)</label>
                            <textarea
                                value={content.callouts}
                                onChange={(e) => setContent({ ...content, callouts: e.target.value })}
                                rows={3}
                                className="w-full p-2.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all resize-none"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Trust Elements (max 5 lines)</label>
                            <textarea
                                value={content.trust}
                                onChange={(e) => setContent({ ...content, trust: e.target.value })}
                                rows={2}
                                className="w-full p-2.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all resize-none"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <button
                                onClick={() => setIsEditing(false)}
                                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors shadow-sm"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* Main Image Canvas with Text Layers */
                <div
                    onDoubleClick={() => setIsEditing(true)}
                    className="w-full h-full flex flex-col items-center justify-center p-8 text-center cursor-pointer select-none"
                >
                    {/* Placeholder content mimicking the text layout on the image */}

                    {/* Heading Layer */}
                    <h2
                        className="text-4xl font-bold text-gray-900 leading-[1.1] break-words mb-4"
                        style={{ fontFamily: `"${activeFonts?.heading}"` }}
                    >
                        {content.heading}
                    </h2>

                    {/* Subheading Layer */}
                    <p
                        className="text-xl text-gray-700 leading-normal break-words mb-6 max-w-[80%]"
                        style={{ fontFamily: `"${activeFonts?.secondary}"` }}
                    >
                        {content.subheading}
                    </p>

                    {/* Callouts Layer */}
                    <div className="mb-6 flex flex-col items-center gap-2">
                        {content.callouts.split('\n').filter(Boolean).map((line, i) => (
                            <div key={i} className="flex items-center gap-2 text-gray-700 font-medium" style={{ fontFamily: `"${activeFonts?.secondary}"` }}>
                                <div className="w-3.5 h-3.5 rounded-full border border-gray-300 flex-shrink-0 flex items-center justify-center text-gray-400">
                                    <div className="w-2 h-1 border-l border-b border-gray-400 -rotate-45 mt-[-1px]"></div>
                                </div>
                                <span className="whitespace-normal">{line}</span>
                            </div>
                        ))}
                    </div>

                    {/* Trust Layer - Conditional */}
                    {content.trust.split('\n').filter(Boolean).map((line, i) => (
                        <div key={i} className="flex items-center gap-2 text-gray-700 font-medium" style={{ fontFamily: `"${activeFonts?.secondary}"` }}>
                            <div className="w-3.5 h-3.5 flex-shrink-0 flex items-center justify-center">
                                <div className="w-3 h-3 border border-gray-800 rounded-sm rotate-45 transform scale-75"></div>
                            </div>
                            <span className="whitespace-normal">{line}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
