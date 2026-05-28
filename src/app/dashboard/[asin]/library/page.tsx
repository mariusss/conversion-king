"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Download, ZoomIn, Trash2 } from "lucide-react";
import { AlertModal } from "@/components/ui/AlertModal";
import { useResolvedImageUrl } from "@/hooks/useResolvedImageUrl";

function ImageCard({ img, onSelect, onDelete }: { img: SavedImage, onSelect: (url: string) => void, onDelete: (name: string, e: React.MouseEvent) => void }) {
    const resolvedUrl = useResolvedImageUrl(img.url);
    const displayUrl = resolvedUrl || img.url;
    return (
        <div className="group relative aspect-square bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-all">
            <img
                src={displayUrl}
                alt="Generated"
                className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                onClick={() => onSelect(img.url)}
            />

            {/* Overlay */}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none">
                <button
                    onClick={() => onSelect(img.url)}
                    className="p-2 bg-white rounded-full text-gray-700 hover:text-primary hover:scale-110 transition-all pointer-events-auto"
                    title="View Full Screen"
                >
                    <ZoomIn className="w-5 h-5" />
                </button>
                <a
                    href={displayUrl}
                    download={img.name}
                    className="p-2 bg-white rounded-full text-gray-700 hover:text-primary hover:scale-110 transition-all pointer-events-auto shadow-sm"
                    title="Download"
                    onClick={(e) => e.stopPropagation()}
                >
                    <Download className="w-5 h-5" />
                </a>
                <button
                    onClick={(e) => onDelete(img.name, e)}
                    className="p-2 bg-white rounded-full text-red-500 hover:text-red-600 hover:bg-red-50 hover:scale-110 transition-all pointer-events-auto shadow-sm"
                    title="Delete Image"
                >
                    <Trash2 className="w-5 h-5" />
                </button>
            </div>

            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <p className="text-white text-[10px] truncate font-mono">{new Date(img.createdAt).toLocaleDateString()}</p>
            </div>
        </div>
    );
}

interface SavedImage {
    name: string;
    url: string;
    createdAt: string;
}

export default function ImageLibraryPage() {
    const params = useParams();
    const asin = typeof params?.asin === 'string' ? params.asin : '';
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [images, setImages] = useState<SavedImage[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; filename: string }>({ isOpen: false, filename: "" });

    useEffect(() => {
        async function fetchImages() {
            if (!asin) return;
            let dbImages: SavedImage[] = [];
            try {
                const res = await fetch(`/api/products/${asin}/images`);
                if (res.ok) {
                    dbImages = await res.json();
                }
            } catch (e) {
                console.error("Failed to load library images from server:", e);
            }

            try {
                // Merge with local storage library images
                const localLibRaw = localStorage.getItem('local_library_images');
                if (localLibRaw) {
                    const localLib = JSON.parse(localLibRaw);
                    if (Array.isArray(localLib)) {
                        const localImages = localLib
                            .filter((img: any) => img.asin && img.asin.toLowerCase() === asin.toLowerCase())
                            .map((img: any) => ({
                                name: img.name,
                                url: img.url,
                                createdAt: img.createdAt || new Date().toISOString()
                            }));

                        const mergedImages = [...dbImages];
                        localImages.forEach(localImg => {
                            const exists = mergedImages.some(dbImg => 
                                dbImg.url === localImg.url || dbImg.name === localImg.name
                            );
                            if (!exists) {
                                mergedImages.push(localImg);
                            }
                        });

                        // Sort by createdAt descending
                        mergedImages.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                        setImages(mergedImages);
                        setIsLoading(false);
                        return;
                    }
                }
            } catch (localErr) {
                console.error("Failed to parse local images in ASIN library:", localErr);
            }

            setImages(dbImages);
            setIsLoading(false);
        }
        fetchImages();
    }, [asin]);

    const handleDeleteClick = (filename: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setConfirmModal({ isOpen: true, filename });
    };

    const confirmDelete = async () => {
        const filename = confirmModal.filename;
        if (!filename) return;

        try {
            // Optimistic update
            setImages(prev => prev.filter(img => img.name !== filename));

            const res = await fetch(`/api/products/${asin}/images?filename=${filename}`, {
                method: 'DELETE'
            });

            // Also delete from localStorage
            try {
                const localLibRaw = localStorage.getItem('local_library_images');
                if (localLibRaw) {
                    const localLib = JSON.parse(localLibRaw);
                    if (Array.isArray(localLib)) {
                        const updatedLib = localLib.filter((img: any) => 
                            !(img.asin && img.asin.toLowerCase() === asin.toLowerCase() && img.name === filename)
                        );
                        localStorage.setItem('local_library_images', JSON.stringify(updatedLib));
                    }
                }
            } catch (localErr) {
                console.error("Failed to remove deleted image from localStorage:", localErr);
            }
        } catch (error) {
            console.error("Delete failed", error);
        } finally {
            setConfirmModal({ isOpen: false, filename: "" });
        }
    };

    return (
        <div className="p-8 h-full overflow-y-auto bg-gray-50">
            <div className="max-w-7xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex bg-white p-6 rounded-2xl shadow-sm border border-gray-100 justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Image Library</h1>
                        <p className="text-gray-500 mt-1">View and manage all your AI-generated product images</p>
                    </div>
                    <div className="px-4 py-2 bg-gray-100 rounded-lg text-sm font-medium text-gray-600">
                        {images.length} Images
                    </div>
                </div>

                {/* Grid */}
                {isLoading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                    </div>
                ) : images.length === 0 ? (
                    <div className="text-center py-20 text-gray-400">
                        No images generated yet. Go to "Image Generation" to create some!
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                        {images.map((img) => (
                            <ImageCard
                                key={img.name}
                                img={img}
                                onSelect={setSelectedImage}
                                onDelete={handleDeleteClick}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Lightbox / Full Screen Modal */}
            {selectedImage && (
                <Lightbox
                    image={selectedImage}
                    onClose={() => setSelectedImage(null)}
                    onNext={() => {
                        const idx = images.findIndex(img => img.url === selectedImage);
                        if (idx !== -1) {
                            const nextIdx = (idx + 1) % images.length;
                            setSelectedImage(images[nextIdx].url);
                        }
                    }}
                    onPrev={() => {
                        const idx = images.findIndex(img => img.url === selectedImage);
                        if (idx !== -1) {
                            const prevIdx = (idx - 1 + images.length) % images.length;
                            setSelectedImage(images[prevIdx].url);
                        }
                    }}
                />
            )}

            {/* Delete Confirmation Modal */}
            <AlertModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                title="Delete Image"
                message="Are you sure you want to delete this image? This action cannot be undone."
                variant="error"
                isDestructive={true}
                confirmText="Delete Image"
                onConfirm={confirmDelete}
            />
        </div>
    );
}

function Lightbox({ image, onClose, onNext, onPrev }: { image: string, onClose: () => void, onNext: () => void, onPrev: () => void }) {
    const resolvedImage = useResolvedImageUrl(image);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') onNext();
            if (e.key === 'ArrowLeft') onPrev();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose, onNext, onPrev]);

    return (
        <div
            className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex items-center justify-center p-8 animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div className="relative max-w-[95vw] max-h-[95vh]" onClick={(e) => e.stopPropagation()}>
                <img
                    src={resolvedImage || image}
                    alt="Full Screen"
                    className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl border border-white/10"
                />

                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute -top-12 right-0 p-2 text-white/50 hover:text-white transition-colors flex items-center gap-2"
                >
                    <span className="text-sm font-medium uppercase tracking-widest">Close (ESC)</span>
                    <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center">✕</div>
                </button>

                {/* Navigation Hints (Visual only, Logic is Key-based) */}
                <button
                    onClick={(e) => { e.stopPropagation(); onPrev(); }}
                    className="absolute left-[-60px] top-1/2 -translate-y-1/2 p-4 text-white/30 hover:text-white transition-colors"
                >
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onNext(); }}
                    className="absolute right-[-60px] top-1/2 -translate-y-1/2 p-4 text-white/30 hover:text-white transition-colors"
                >
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                </button>
            </div>
        </div>
    );
}
