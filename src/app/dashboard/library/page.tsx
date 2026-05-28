'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Folder, Image as ImageIcon, Loader2, Trash2 } from 'lucide-react';
import DeleteProductModal from '@/components/DeleteProductModal';
import { useResolvedImageUrl } from '@/hooks/useResolvedImageUrl';

function FolderPreviewImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
    const resolved = useResolvedImageUrl(src);
    return (
        <img
            src={resolved || src}
            alt={alt}
            className={className}
        />
    );
}

interface ProjectFolder {
    asin: string;
    imageCount: number;
    lastModified: string;
    previewImage: string | null;
}

export default function GlobalLibraryPage() {
    const [folders, setFolders] = useState<ProjectFolder[]>([]);
    const [loading, setLoading] = useState(true);
    const [folderToDelete, setFolderToDelete] = useState<string | null>(null);

    useEffect(() => {
        async function fetchFolders() {
            let dbFolders: ProjectFolder[] = [];
            try {
                const res = await fetch('/api/library/folders');
                if (res.ok) {
                    dbFolders = await res.json();
                }
            } catch (error) {
                console.error("Failed to load folders from server:", error);
            }

            try {
                // Merge with local_library_images from localStorage
                const localLibRaw = localStorage.getItem('local_library_images');
                if (localLibRaw) {
                    const localLib = JSON.parse(localLibRaw);
                    if (Array.isArray(localLib)) {
                        // Group local images by asin
                        const localGroups: Record<string, { count: number, lastModified: string, preview: string }> = {};
                        localLib.forEach((img: any) => {
                            if (!img.asin) return;
                            if (!localGroups[img.asin]) {
                                localGroups[img.asin] = {
                                    count: 0,
                                    lastModified: img.createdAt || new Date().toISOString(),
                                    preview: img.url
                                };
                            }
                            localGroups[img.asin].count++;
                            if (img.createdAt && new Date(img.createdAt) > new Date(localGroups[img.asin].lastModified)) {
                                localGroups[img.asin].lastModified = img.createdAt;
                                localGroups[img.asin].preview = img.url;
                            }
                        });

                        // Merge into dbFolders
                        const mergedFolders = [...dbFolders];
                        Object.entries(localGroups).forEach(([asin, group]) => {
                            const existing = mergedFolders.find(f => f.asin.toLowerCase() === asin.toLowerCase());
                            if (existing) {
                                existing.imageCount = Math.max(existing.imageCount, group.count);
                                if (new Date(group.lastModified) > new Date(existing.lastModified)) {
                                    existing.lastModified = group.lastModified;
                                    if (group.preview) {
                                        existing.previewImage = group.preview;
                                    }
                                }
                            } else {
                                mergedFolders.push({
                                    asin: asin,
                                    imageCount: group.count,
                                    lastModified: group.lastModified,
                                    previewImage: group.preview
                                });
                            }
                        });
                        setFolders(mergedFolders);
                        setLoading(false);
                        return;
                    }
                }
            } catch (e) {
                console.error("Failed to parse local library images:", e);
            }

            setFolders(dbFolders);
            setLoading(false);
        }
        fetchFolders();
    }, []);

    const handleDeleteClick = (e: React.MouseEvent, asin: string) => {
        e.preventDefault();
        e.stopPropagation();
        setFolderToDelete(asin);
    };

    const confirmDelete = async () => {
        if (!folderToDelete) return;
        const asin = folderToDelete;

        // Store original state for rollback
        const originalFolders = folders;

        // Optimistic Update
        setFolders(prev => prev.filter(f => f.asin !== asin));
        setFolderToDelete(null);

        try {
            const response = await fetch(`/api/library/folders/${asin}`, { method: 'DELETE' });

            if (!response.ok) {
                // Deletion failed on server - roll back optimistic update
                console.error(`Failed to delete folder: ${asin}`, response.status);
                setFolders(originalFolders);

                const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                alert(`Failed to delete folder: ${errorData.error || 'Server error'}`);
                return;
            }

            // Also delete from localStorage
            try {
                const localLibRaw = localStorage.getItem('local_library_images');
                if (localLibRaw) {
                    const localLib = JSON.parse(localLibRaw);
                    if (Array.isArray(localLib)) {
                        const updatedLib = localLib.filter((img: any) => img.asin.toLowerCase() !== asin.toLowerCase());
                        localStorage.setItem('local_library_images', JSON.stringify(updatedLib));
                    }
                }
            } catch (localErr) {
                console.error("Failed to remove deleted folder from localStorage:", localErr);
            }

            console.log(`✅ Deleted folder: ${asin}`);
        } catch (err) {
            // Network or other error - roll back optimistic update
            console.error('Delete failed', err);
            setFolders(originalFolders);
            alert('Failed to delete from server. Please check your connection and try again.');
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f9fafb] p-8">
            <div className="max-w-7xl mx-auto">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">Image Library</h1>
                    <p className="text-gray-500 mt-2">Manage all your generated product images by project.</p>
                </header>

                {folders.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300">
                        <Folder className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-xl font-medium text-gray-900">No Projects Found</h3>
                        <p className="text-gray-500 mt-2">Generate images for a product to see them here.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {folders.map((folder) => (
                            <Link
                                key={folder.asin}
                                href={`/dashboard/${folder.asin}/library`}
                                className="group block bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-300 hover:border-purple-200"
                            >
                                {/* Folder Preview (Top Half) */}
                                <div className="aspect-video bg-gray-100 relative overflow-hidden">
                                    {folder.previewImage ? (
                                        <FolderPreviewImage
                                            src={folder.previewImage}
                                            alt={folder.asin}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div className="flex items-center justify-center h-full text-gray-400">
                                            <ImageIcon className="h-10 w-10 opacity-50" />
                                        </div>
                                    )}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors" />

                                    {/* Delete Button */}
                                    <button
                                        onClick={(e) => handleDeleteClick(e, folder.asin)}
                                        className="absolute top-2 right-2 p-2 bg-white/90 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 hover:text-red-600 shadow-sm z-10"
                                        title="Delete Folder"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Folder Info (Bottom Half) */}
                                <div className="p-5">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="font-semibold text-gray-900 group-hover:text-purple-600 transition-colors">
                                                {folder.asin}
                                            </h3>
                                            <p className="text-sm text-gray-500 mt-1">
                                                Last modified: {new Date(folder.lastModified).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <div className="flex items-center bg-gray-100 px-2.5 py-1 rounded-full text-xs font-medium text-gray-600">
                                            <ImageIcon className="h-3 w-3 mr-1.5" />
                                            {folder.imageCount}
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}

                <DeleteProductModal
                    isOpen={!!folderToDelete}
                    onClose={() => setFolderToDelete(null)}
                    onConfirm={confirmDelete}
                    asin={folderToDelete}
                    type="folder"
                />
            </div>
        </div>
    );
}
