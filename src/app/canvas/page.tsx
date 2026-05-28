"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Folder, LayoutGrid, Clock, Trash2, ArrowLeft, Network, Upload } from "lucide-react";
import clsx from "clsx";
import Image from "next/image";
import { useResolvedImageUrl } from "@/hooks/useResolvedImageUrl";

interface CanvasProject {
    id: string;
    title: string;
    updatedAt: string;
    thumbnailUrl: string | null;
    nodeCount: number;
}

function CanvasThumbnail({ src, alt }: { src: string; alt: string }) {
    const resolved = useResolvedImageUrl(src);
    return (
        <img
            src={resolved || src}
            alt={alt}
            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
        />
    );
}

export default function CanvasLandingPage() {
    const router = useRouter();
    const asin = "global";

    const [projects, setProjects] = useState<CanvasProject[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadProjects = async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/canvas?asin=${asin}&_t=${Date.now()}`, {
                cache: 'no-store'
            });
            const data = await res.json();
            
            // Read local storage projects
            let localProjects: CanvasProject[] = [];
            try {
                const stored = localStorage.getItem('canvas_projects');
                if (stored) {
                    localProjects = JSON.parse(stored);
                }
            } catch (err) {
                console.error("Failed to parse local projects:", err);
            }

            let merged = data.canvases || [];
            
            // Merge by ID, picking the one with the latest updatedAt timestamp
            localProjects.forEach((local) => {
                const idx = merged.findIndex((p: any) => p.id === local.id);
                if (idx > -1) {
                    const existing = merged[idx];
                    if (new Date(local.updatedAt) > new Date(existing.updatedAt)) {
                        merged[idx] = local;
                    }
                } else {
                    merged.push(local);
                }
            });

            // Sort by updatedAt descending (newest first)
            merged.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

            setProjects(merged);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadProjects();
    }, []);

    const handleCreateNew = async () => {
        try {
            const res = await fetch(`/api/canvas`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ asin, title: "New Canvas Project" })
            });
            const data = await res.json();
            if (data.success && data.canvasId) {
                // Duplicate write to localStorage
                try {
                    const stored = localStorage.getItem('canvas_projects');
                    const localProjects = stored ? JSON.parse(stored) : [];
                    const newProjMeta = {
                        id: data.canvasId,
                        title: data.canvas.title || "New Canvas Project",
                        updatedAt: data.canvas.updatedAt || new Date().toISOString(),
                        thumbnailUrl: null,
                        nodeCount: 0
                    };
                    localProjects.push(newProjMeta);
                    localStorage.setItem('canvas_projects', JSON.stringify(localProjects));
                    
                    // Save full empty canvas schema locally
                    localStorage.setItem(`canvas_data_${data.canvasId}`, JSON.stringify(data.canvas));
                } catch (err) {
                    console.error("Failed to save new project metadata to localStorage:", err);
                }

                router.push(`/canvas/${data.canvasId}`);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleImportCanvas = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const content = event.target?.result as string;
                const canvasData = JSON.parse(content);

                if (!canvasData.id || !canvasData.title || !Array.isArray(canvasData.nodes)) {
                    alert("Invalid canvas workspace file format.");
                    return;
                }

                const canvasId = canvasData.id;

                // 1. Save to Server
                const res = await fetch(`/api/canvas/${canvasId}?asin=${asin}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        nodes: canvasData.nodes,
                        edges: canvasData.edges || [],
                        title: canvasData.title,
                        asin: asin
                    })
                });

                if (!res.ok) {
                    throw new Error(`Server failed with status ${res.status}`);
                }

                // 2. Save to localStorage
                try {
                    const stored = localStorage.getItem('canvas_projects');
                    const localProjects = stored ? JSON.parse(stored) : [];
                    const existingIndex = localProjects.findIndex((c: any) => c.id === canvasId);
                    const meta = {
                        id: canvasId,
                        title: canvasData.title,
                        updatedAt: new Date().toISOString(),
                        thumbnailUrl: canvasData.thumbnailUrl || null,
                        nodeCount: canvasData.nodes.length
                    };

                    if (existingIndex > -1) {
                        localProjects[existingIndex] = meta;
                    } else {
                        localProjects.push(meta);
                    }

                    localStorage.setItem('canvas_projects', JSON.stringify(localProjects));
                    localStorage.setItem(`canvas_data_${canvasId}`, JSON.stringify({
                        ...canvasData,
                        updatedAt: new Date().toISOString()
                    }));
                } catch (localErr) {
                    console.error("Failed to update localStorage during import:", localErr);
                }

                // Reload projects list
                loadProjects();

                alert(`Canvas "${canvasData.title}" imported successfully!`);
            } catch (err: any) {
                console.error("Failed to import canvas file:", err);
                alert(`Failed to import canvas: ${err.message || String(err)}`);
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm("Delete this canvas project?")) return;

        try {
            await fetch(`/api/canvas/${id}?asin=${asin}`, { method: "DELETE" });
            
            // Delete from localStorage
            try {
                const stored = localStorage.getItem('canvas_projects');
                if (stored) {
                    const localProjects = JSON.parse(stored);
                    const filtered = localProjects.filter((p: any) => p.id !== id);
                    localStorage.setItem('canvas_projects', JSON.stringify(filtered));
                }
                localStorage.removeItem(`canvas_data_${id}`);
            } catch (err) {
                console.error("Failed to delete from localStorage:", err);
            }

            setProjects(prev => prev.filter(p => p.id !== id));
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#0A0A0B] text-foreground">
            {/* Minimal Header */}
            <div className="h-14 flex flex-shrink-0 items-center justify-between px-6 border-b border-[#2C2C2E] bg-[#1a1a1c]">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.push('/')}
                        className="p-1.5 hover:bg-white/10 rounded-md transition-colors text-gray-400"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="flex items-center gap-2">
                        <Network className="w-5 h-5 text-purple-400" />
                        <span className="font-semibold text-gray-200">Global Canvas Projects</span>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-100">Your Workspaces</h1>
                            <p className="text-sm text-gray-400 mt-1">Manage and start drag-and-drop generative canvas projects</p>
                        </div>
                        <div className="flex gap-3">
                            <input
                                type="file"
                                id="import-canvas-input"
                                accept=".json"
                                onChange={handleImportCanvas}
                                className="hidden"
                            />
                            <button
                                onClick={() => document.getElementById('import-canvas-input')?.click()}
                                className="bg-[#1C1C1E] border border-[#2C2C2E] hover:bg-[#2C2C2E] text-gray-300 hover:text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors cursor-pointer"
                            >
                                <Upload className="w-4 h-4" />
                                Import Canvas
                            </button>
                            <button
                                onClick={handleCreateNew}
                                className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                New Canvas
                            </button>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : projects.length === 0 ? (
                        <div className="bg-[#1a1a1c] border border-[#2C2C2E] rounded-xl p-12 flex flex-col items-center justify-center text-center">
                            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                                <Network className="w-8 h-8 text-gray-500" />
                            </div>
                            <h3 className="text-lg font-semibold text-gray-200">No Projects Found</h3>
                            <p className="text-gray-400 max-w-sm mt-2 mb-6">Create a new canvas to start visually exploring prompts, models, and image styles for this product.</p>
                            <button
                                onClick={handleCreateNew}
                                className="bg-white/10 hover:bg-white/15 text-white px-6 py-2.5 rounded-lg font-medium transition-colors"
                            >
                                Start First Project
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            {projects.map(project => (
                                <Link
                                    href={`/canvas/${project.id}`}
                                    key={project.id}
                                    className="group block bg-[#1a1a1c] border border-[#2C2C2E] rounded-xl overflow-hidden hover:border-purple-500/50 transition-all hover:shadow-lg hover:shadow-purple-500/5"
                                >
                                    <div className="aspect-[4/3] bg-black/40 relative overflow-hidden flex items-center justify-center">
                                        {project.thumbnailUrl ? (
                                            <CanvasThumbnail
                                                src={project.thumbnailUrl}
                                                alt={project.title}
                                            />
                                        ) : (
                                            <Network className="w-12 h-12 text-white/10 group-hover:scale-110 transition-transform duration-500" />
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                                            <div className="w-full flex justify-between items-end">
                                                <span className="text-white text-sm font-medium">Open Workspace</span>
                                                <button
                                                    onClick={(e) => handleDelete(e, project.id)}
                                                    className="p-2 bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-colors"
                                                    title="Delete Project"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-4 border-t border-[#2C2C2E]">
                                        <h3 className="font-semibold text-gray-200 truncate">{project.title}</h3>
                                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                                            <div className="flex items-center gap-1.5">
                                                <Clock className="w-3.5 h-3.5" />
                                                <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <LayoutGrid className="w-3.5 h-3.5" />
                                                <span>{project.nodeCount} node{project.nodeCount !== 1 && 's'}</span>
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
