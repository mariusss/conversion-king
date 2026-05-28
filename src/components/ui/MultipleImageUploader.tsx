import { useState, useRef } from "react";
import { Plus, Trash2, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MultipleImageUploaderProps {
    images: string[];
    onChange: (images: string[]) => void;
}

export function MultipleImageUploader({ images, onChange }: MultipleImageUploaderProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const resizeImage = (file: File): Promise<string> => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    const maxDim = 2048;

                    if (width > maxDim || height > maxDim) {
                        if (width > height) {
                            height = Math.round((height * maxDim) / width);
                            width = maxDim;
                        } else {
                            width = Math.round((width * maxDim) / height);
                            height = maxDim;
                        }
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL(file.type, 0.98));
                };
                img.src = e.target?.result as string;
            };
            reader.readAsDataURL(file);
        });
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            const newImages = await Promise.all(
                files.filter((f: File) => f.type.startsWith('image/')).map((f: File) => resizeImage(f))
            );
            onChange([...images, ...newImages]);
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length > 0) {
            const newImages = await Promise.all(
                files.filter((f: File) => f.type.startsWith('image/')).map((f: File) => resizeImage(f))
            );
            onChange([...images, ...newImages]);
        }
    };

    const removeImage = (index: number) => {
        const newImages = [...images];
        newImages.splice(index, 1);
        onChange(newImages);
    };

    return (
        <div className="space-y-3">
            <div
                className={cn(
                    "w-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-4 transition-all cursor-pointer relative",
                    isDragging ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:bg-gray-50",
                    images.length === 0 ? "h-[120px]" : "h-auto min-h-[120px] items-start"
                )}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
            >
                <input
                    type="file"
                    multiple
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    className="hidden"
                    accept="image/*"
                />

                {images.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full w-full gap-2 text-gray-400">
                        <ImageIcon className="w-6 h-6 opacity-50" />
                        <span className="text-[11px] font-medium text-center">Click or drop multiple target images here</span>
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-2 w-full">
                        {images.map((img, idx) => (
                            <div
                                key={idx}
                                className="w-[60px] h-[60px] rounded-lg border border-gray-200 relative group overflow-hidden bg-white shrink-0"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <img src={img} className="w-full h-full object-cover" alt={`Target ${idx}`} />
                                <button
                                    onClick={(e) => { e.stopPropagation(); removeImage(idx); }}
                                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <Trash2 className="w-4 h-4 text-white" />
                                </button>
                            </div>
                        ))}
                        <div
                            className="w-[60px] h-[60px] rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center text-gray-400 hover:border-gray-300 hover:text-gray-500 hover:bg-white transition-all cursor-pointer shrink-0"
                            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                        >
                            <Plus className="w-5 h-5" />
                        </div>
                    </div>
                )}
            </div>

            {images.length > 0 && (
                <div className="text-[10px] text-gray-400 font-medium">
                    {images.length} target image{images.length !== 1 ? 's' : ''} loaded.
                </div>
            )}
        </div>
    );
}
