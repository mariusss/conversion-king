"use client";

import {
    Info,
    Box,
    Camera,
    Type,
    Plus,
    Sparkles,
    Trash2,
    Upload,
    ChevronDown,
    ChevronUp,
    ZoomIn,
    ImageIcon,
    PenLine,
    User, // NEW
    Layers // NEW: Batch processing icon
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { MultipleImageUploader } from "@/components/ui/MultipleImageUploader";

interface GenerationSidebarProps {
    onGenerate: (settings: {
        quantity: number,
        aspectRatio: string,
        resolution: string,
        isTextFree: boolean,
        localInstructions?: string,
        // New 5-Layer Params
        shotIntent: import("@/lib/types").ShotIntent,
        layoutPreset: import("@/lib/types").LayoutPreset,
        creativeMode: import("@/lib/types").CreativeMode,
        creativeIntensity: number,
        aiModel: string
    }) => void;
    isGenerating: boolean;
    activeTab: 'image' | 'text';
    onTabChange: (tab: 'image' | 'text') => void;

    // Font Props
    fontHeading?: string;
    setFontHeading?: (font: string) => void;
    fontSecondary?: string;
    setFontSecondary?: (font: string) => void;
    setPreviewFontHeading?: (font: string | null) => void;
    setPreviewFontSecondary?: (font: string | null) => void;
    onEditText?: () => void;

    // Global Image Props
    mainImage?: string | null;
    setMainImage?: (img: string | null) => void;
    visualStyleImage?: string | null;
    setVisualStyleImage?: (img: string | null) => void;

    // Extended Refs
    angleImage?: string | null; setAngleImage?: (img: string | null) => void;
    backImage?: string | null; setBackImage?: (img: string | null) => void;
    scaleImage?: string | null; setScaleImage?: (img: string | null) => void;
    detailImage?: string | null; setDetailImage?: (img: string | null) => void;
    textureImage?: string | null; setTextureImage?: (img: string | null) => void;
    typographyImage?: string | null; setTypographyImage?: (img: string | null) => void;
    characterImage?: string | null; setCharacterImage?: (img: string | null) => void;

    // Batch Processing
    batchTargetImages?: string[];
    setBatchTargetImages?: (images: string[]) => void;

    // Validation
    validationError?: import("@/lib/types").ValidationAlert | null;

    // Recreated settings
    recreatedSettings?: {
        prompt?: string;
        localInstructions?: string;
        globalInstructions?: string;
        isTextFree?: boolean;
    } | null;

    // Design Restraint
    designRestraint?: import("@/lib/types").DesignRestraintLevel;
    setDesignRestraint?: (level: import("@/lib/types").DesignRestraintLevel) => void;
}

const FONT_OPTIONS = {
    serif: ["Playfair Display", "Cormorant Garamond", "Bodoni Moda"],
    sans: ["Montserrat", "Poppins", "Raleway", "Open Sans", "Lato", "Source Sans 3", "DM Sans", "Space Grotesk", "Urbanist"],
    display: ["Anton", "Bebas Neue", "Oswald"]
};

export function GenerationSidebar({
    onGenerate,
    isGenerating,
    activeTab,
    onTabChange,
    fontHeading = "Oswald",
    setFontHeading,
    fontSecondary = "Poppins",
    setFontSecondary,
    setPreviewFontHeading,
    setPreviewFontSecondary,
    onEditText,
    // Global Image Props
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
    characterImage, setCharacterImage,
    // Batch Edit Props
    batchTargetImages = [],
    setBatchTargetImages,
    validationError,
    recreatedSettings,
    designRestraint,
    setDesignRestraint
}: GenerationSidebarProps) {
    const [showInstructions, setShowInstructions] = useState(false);
    const [showGlobalInstructions, setShowGlobalInstructions] = useState(false);
    const [globalInstructions, setGlobalInstructions] = useState(""); // NEW: Store global instructions text
    const [localInstructions, setLocalInstructions] = useState(""); // NEW: Store local instructions text
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isTextFree, setIsTextFree] = useState(false);

    // Generation Settings State
    const [quantity, setQuantity] = useState(1);
    const [aspectRatio, setAspectRatio] = useState("1:1");
    const [resolution, setResolution] = useState("4K");
    const [aiModel, setAiModel] = useState("gemini-3.1-flash-image-preview");

    // 5-LAYER ENGINE STATE
    const [shotIntent, setShotIntent] = useState<import("@/lib/types").ShotIntent>("HERO_SHOWCASE");
    const [layoutPreset, setLayoutPreset] = useState<import("@/lib/types").LayoutPreset>("AMAZON_GRID");
    const [creativeMode, setCreativeMode] = useState<import("@/lib/types").CreativeMode>("CONVERSION_OPTIMIZED");
    const [creativeIntensity, setCreativeIntensity] = useState(80);

    // Effect: Pre-populate fields when recreated settings are provided
    useEffect(() => {
        if (recreatedSettings) {
            if (recreatedSettings.localInstructions) {
                setLocalInstructions(recreatedSettings.localInstructions);
                setShowInstructions(true); // Auto-expand local instructions section
            }
            if (recreatedSettings.globalInstructions) {
                setGlobalInstructions(recreatedSettings.globalInstructions);
                setShowGlobalInstructions(true); // Auto-expand global instructions section
            }
            if (recreatedSettings.isTextFree !== undefined) {
                setIsTextFree(recreatedSettings.isTextFree);
            }
        }
    }, [recreatedSettings]);

    // LocalStorage persistence for instructions (Sidebar internal state)
    const [settingsLoaded, setSettingsLoaded] = useState(false);

    // Load from LocalStorage
    useEffect(() => {
        try {
            const stored = localStorage.getItem('amazon_vibe_sidebar_settings');
            if (stored) {
                try {
                    const parsed = JSON.parse(stored);
                    if (parsed.localInstructions) {
                        setLocalInstructions(parsed.localInstructions);
                        setShowInstructions(true);
                    }
                    if (parsed.isTextFree !== undefined) {
                        setIsTextFree(parsed.isTextFree);
                    }
                    if (parsed.shotIntent) setShotIntent(parsed.shotIntent);
                    if (parsed.layoutPreset) setLayoutPreset(parsed.layoutPreset);
                    if (parsed.creativeMode) setCreativeMode(parsed.creativeMode);
                    if (parsed.creativeIntensity) setCreativeIntensity(parsed.creativeIntensity);
                    if (parsed.aiModel) setAiModel(parsed.aiModel);
                } catch (e) {
                    console.error("Failed to parse stored sidebar settings", e);
                }
            }
        } catch (err) {
            console.warn("[GenerationSidebar] Failed to load settings from localStorage:", err);
        }
        setSettingsLoaded(true);
    }, []);

    // Save to LocalStorage
    useEffect(() => {
        if (!settingsLoaded) return;
        try {
            const settingsToSave = {
                localInstructions,
                isTextFree,
                shotIntent,
                layoutPreset,
                creativeMode,
                creativeIntensity,
                aiModel
            };
            localStorage.setItem('amazon_vibe_sidebar_settings', JSON.stringify(settingsToSave));
        } catch (err) {
            console.warn("[GenerationSidebar] Failed to save settings to localStorage:", err);
        }
    }, [settingsLoaded, localInstructions, isTextFree, shotIntent, layoutPreset, creativeMode, creativeIntensity, aiModel]);

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);
    const [showExtraRefs, setShowExtraRefs] = useState(false);

    const [showFontDropdown, setShowFontDropdown] = useState<'heading' | 'secondary' | null>(null);
    const headingDropdownRef = useRef<HTMLDivElement>(null);
    const secondaryDropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (showFontDropdown === 'heading' && headingDropdownRef.current && !headingDropdownRef.current.contains(event.target as Node)) {
                setShowFontDropdown(null);
            }
            if (showFontDropdown === 'secondary' && secondaryDropdownRef.current && !secondaryDropdownRef.current.contains(event.target as Node)) {
                setShowFontDropdown(null);
            }
        }

        if (showFontDropdown) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showFontDropdown]);

    const [progress, setProgress] = useState(0);

    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isGenerating) {
            setProgress(0);
            interval = setInterval(() => {
                setProgress(prev => {
                    if (prev >= 95) return 95; // Cap at 95% until done
                    // Fast at start, slow at end
                    const increment = prev < 30 ? 5 : prev < 60 ? 2 : prev < 80 ? 1 : 0.5;
                    return Math.min(prev + increment, 95);
                });
            }, 500);
        } else {
            setProgress(0);
        }
        return () => clearInterval(interval);
    }, [isGenerating]);

    return (
        <aside className="w-[322px] bg-white border-r border-[#E5E7EB] h-full flex flex-col flex-shrink-0 z-20 overflow-hidden">
            {/* Fixed Top Area */}
            <div className="flex-shrink-0 px-6 pt-6 pb-5 bg-white z-10">
                {/* Main Tabs */}
                <div className="flex bg-gray-100 p-2 rounded-full border border-gray-200/50">
                    <button
                        onClick={() => onTabChange('image')}
                        className={cn("flex-1 py-3 rounded-full text-xs font-bold transition-all cursor-pointer", activeTab === 'image' ? "bg-[#1f2937] text-white shadow-sm" : "text-gray-600 hover:text-gray-900")}
                    >
                        Image
                    </button>
                    <button
                        onClick={() => onTabChange('text')}
                        className={cn("flex-1 py-3 rounded-full text-xs font-bold transition-all cursor-pointer", activeTab === 'text' ? "bg-[#1f2937] text-white shadow-sm" : "text-gray-600 hover:text-gray-900")}
                    >
                        Text
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent px-6 pb-6 space-y-5">

                {activeTab === 'text' && (
                    // --- TEXT MODE SIDEBAR ---
                    <div className="space-y-6">
                        {/* Text Editor Header */}
                        <div>
                            <h3 className="text-sm font-bold text-gray-900 mb-1">Text Editor</h3>
                            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                                Text for Image Generation
                                <InfoTooltip text="Manage text elements for your image." />
                            </div>
                        </div>

                        {/* Text Items */}
                        <div className="grid grid-cols-2 gap-3">
                            {/* Text V1 Card */}
                            <div className="relative h-[100px] rounded-xl border border-green-200 bg-green-50/30 p-3 flex flex-col justify-between group cursor-pointer hover:border-green-300 transition-all">
                                <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-green-500"></div>
                                <div className="absolute -top-2 left-2 bg-black text-white text-[9px] font-bold px-1.5 py-0.5 rounded">Used for image gen</div>
                                <Type className="w-5 h-5 text-green-700 opacity-60" />
                                <span className="text-[11px] font-bold text-green-900">Text V1</span>
                            </div>

                            {/* Add New Card */}
                            <button className="h-[100px] rounded-xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 text-gray-400 hover:bg-gray-50 hover:border-gray-300 transition-all cursor-pointer">
                                <Plus className="w-5 h-5" />
                                <span className="text-[11px] font-medium">Add new</span>
                            </button>
                        </div>

                        {/* Edit Text Button */}
                        <button
                            onClick={onEditText}
                            className="w-full py-3 bg-[#1f2937] hover:bg-black text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                        >
                            <PenLine className="w-4 h-4" />
                            Edit text
                        </button>

                        <div className="h-px bg-gray-100" />

                        {/* Typography Controls */}
                        <div className="space-y-4">
                            <h4 className="text-[11px] font-bold text-gray-900 uppercase tracking-wide">Typography</h4>

                            {/* Heading Font */}
                            {/* Heading Font Selector */}
                            <div className="space-y-1.5 relative" ref={headingDropdownRef}>
                                <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                    Heading Font
                                    {typographyImage ? (
                                        <div className="flex items-center gap-1 text-purple-600">
                                            <div className="w-3 h-3 text-[8px] flex items-center justify-center">🔒</div>
                                            <span className="text-[9px] normal-case tracking-normal font-medium">Typography Ref Active</span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1 text-green-600">
                                            <div className="w-3 h-3 text-[8px] flex items-center justify-center">✓</div>
                                            <span className="text-[9px] normal-case tracking-normal font-medium">Set on Product Level</span>
                                        </div>
                                    )}
                                </div>
                                <div
                                    onClick={() => !typographyImage && setShowFontDropdown(showFontDropdown === 'heading' ? null : 'heading')}
                                    className={cn(
                                        "w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium flex items-center justify-between transition-colors",
                                        typographyImage
                                            ? "text-gray-400 cursor-not-allowed opacity-60"
                                            : "text-gray-700 cursor-pointer hover:bg-gray-100"
                                    )}
                                    title={typographyImage ? "Font locked - remove typography reference to change" : ""}
                                >
                                    {fontHeading}
                                    <ChevronDown className={cn("w-3.5 h-3.5 text-gray-400 transition-transform", showFontDropdown === 'heading' ? "rotate-180" : "")} />
                                </div>

                                {showFontDropdown === 'heading' && (
                                    <div className="absolute top-full left-0 w-[240px] mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-[320px] overflow-y-auto p-2 animate-in fade-in zoom-in-95 duration-200">
                                        {Object.entries(FONT_OPTIONS).map(([category, fonts]) => (
                                            <div key={category} className="mb-2 last:mb-0">
                                                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2 py-1 mb-1">{category}</div>
                                                {fonts.map(font => (
                                                    <button
                                                        key={font}
                                                        onClick={() => {
                                                            setFontHeading?.(font);
                                                            setShowFontDropdown(null);
                                                        }}
                                                        onMouseEnter={() => setPreviewFontHeading?.(font)}
                                                        onMouseLeave={() => setPreviewFontHeading?.(null)}
                                                        className={cn(
                                                            "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between group",
                                                            fontHeading === font ? "bg-gray-50 text-gray-900 font-medium" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                                                        )}
                                                        style={{ fontFamily: `"${font}"` }}
                                                    >
                                                        {font}
                                                        {fontHeading === font && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                                    </button>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Secondary Font */}
                            <div className="space-y-1.5 relative" ref={secondaryDropdownRef}>
                                <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                    Secondary Font
                                    {typographyImage ? (
                                        <div className="w-3 h-3 text-[8px] flex items-center justify-center text-purple-600">🔒</div>
                                    ) : (
                                        <InfoTooltip text="Used for body text and details." />
                                    )}
                                </div>
                                <div
                                    onClick={() => !typographyImage && setShowFontDropdown(showFontDropdown === 'secondary' ? null : 'secondary')}
                                    className={cn(
                                        "w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium flex items-center justify-between transition-colors",
                                        typographyImage
                                            ? "text-gray-400 cursor-not-allowed opacity-60"
                                            : "text-gray-700 cursor-pointer hover:bg-gray-100"
                                    )}
                                    title={typographyImage ? "Font locked - remove typography reference to change" : ""}
                                >
                                    {fontSecondary}
                                    <ChevronDown className={cn("w-3.5 h-3.5 text-gray-400 transition-transform", showFontDropdown === 'secondary' ? "rotate-180" : "")} />
                                </div>

                                {showFontDropdown === 'secondary' && (
                                    <div className="absolute top-full left-0 w-[240px] mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-[320px] overflow-y-auto p-2 animate-in fade-in zoom-in-95 duration-200">
                                        {Object.entries(FONT_OPTIONS).map(([category, fonts]) => (
                                            <div key={category} className="mb-2 last:mb-0">
                                                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2 py-1 mb-1">{category}</div>
                                                {fonts.map(font => (
                                                    <button
                                                        key={font}
                                                        onClick={() => {
                                                            setFontSecondary?.(font);
                                                            setShowFontDropdown(null);
                                                        }}
                                                        onMouseEnter={() => setPreviewFontSecondary?.(font)}
                                                        onMouseLeave={() => setPreviewFontSecondary?.(null)}
                                                        className={cn(
                                                            "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between group",
                                                            fontSecondary === font ? "bg-gray-50 text-gray-900 font-medium" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                                                        )}
                                                        style={{ fontFamily: `"${font}"` }}
                                                    >
                                                        {font}
                                                        {fontSecondary === font && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                                    </button>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                    </div>
                )}

                {activeTab === 'image' && (
                    <>
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                                    Product References
                                    <InfoTooltip text="Upload product images as reference." />
                                </div>
                                <button
                                    onClick={() => setShowExtraRefs(!showExtraRefs)}
                                    className="flex items-center gap-1 text-[10px] font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-wider cursor-pointer"
                                >
                                    Add more
                                    {showExtraRefs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-6">
                                <ReferenceUploader
                                    label="Main Ref"
                                    tooltip="Main product view showing the front. Use a clean background."
                                    onPreview={setPreviewImage}
                                    value={mainImage}
                                    onChange={setMainImage}
                                />
                                <ReferenceUploader
                                    label="Angle"
                                    icon={<Box className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                    tooltip="different product angles"
                                    onPreview={setPreviewImage}
                                    value={angleImage}
                                    onChange={setAngleImage}
                                />
                                {showExtraRefs && (
                                    <>
                                        <ReferenceUploader
                                            label="Back"
                                            icon={<Box className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                            tooltip="Upload back view reference."
                                            onPreview={setPreviewImage}
                                            value={backImage}
                                            onChange={setBackImage}
                                        />
                                        <ReferenceUploader
                                            label="Scale"
                                            icon={<Box className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                            tooltip="Upload scale reference."
                                            onPreview={setPreviewImage}
                                            value={scaleImage}
                                            onChange={setScaleImage}
                                        />
                                        <ReferenceUploader
                                            label="Character Ref"
                                            icon={<User className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                            tooltip="Upload character reference (Face/Person)."
                                            onPreview={setPreviewImage}
                                            value={characterImage}
                                            onChange={setCharacterImage}
                                        />
                                        <ReferenceUploader
                                            label="Texture"
                                            icon={<ImageIcon className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                            tooltip="Upload texture reference."
                                            onPreview={setPreviewImage}
                                            value={textureImage}
                                            onChange={setTextureImage}
                                        />
                                    </>
                                )}
                            </div>
                        </div>

                        {/* --- BRAND STYLE REFERENCE --- */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                                Brand Style Reference
                                <InfoTooltip text="Define your brand aesthetic." />
                            </div>

                            <div className="flex flex-wrap gap-6">
                                <ReferenceUploader
                                    label="Brand Style"
                                    icon={<Camera className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                    tooltip="Upload visual style references."
                                    variant="warm"
                                    onPreview={setPreviewImage}
                                    value={visualStyleImage}
                                    onChange={setVisualStyleImage}
                                />

                                <ReferenceUploader
                                    label="Typography Style"
                                    icon={<Type className="w-5 h-5 opacity-40 group-hover:opacity-60 transition-opacity" />}
                                    tooltip="Upload typography style reference."
                                    variant="warm"
                                    onPreview={setPreviewImage}
                                    value={typographyImage}
                                    onChange={setTypographyImage}
                                />
                            </div>
                        </div>

                        <div className="border-t border-gray-100 my-4"></div>

                        {/* --- BATCH TARGETS --- */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                                Batch Edit Targets
                                <InfoTooltip text="Upload multiple images to be edited simultaneously using the current references." />
                            </div>

                            <div className="w-full">
                                <MultipleImageUploader
                                    images={batchTargetImages}
                                    onChange={(images) => setBatchTargetImages?.(images)}
                                />
                            </div>
                        </div>

                        <div className="border-t border-gray-100 my-4"></div>

                        {/* Local Instructions Toggle */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1 text-[11px] font-medium text-gray-600">
                                    Add Local Instructions
                                    <InfoTooltip text="Instructions specific to this image only." />
                                    {recreatedSettings?.localInstructions && (
                                        <div className="ml-1 px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[9px] font-bold rounded-md">
                                            Restored
                                        </div>
                                    )}
                                </div>
                                <Switch checked={showInstructions} onCheckedChange={setShowInstructions} />
                            </div>

                            {showInstructions && (
                                <textarea
                                    className="w-full text-sm p-3 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none resize-none text-gray-700 placeholder:text-gray-400"
                                    rows={3}
                                    placeholder="e.g. Make the lighting warm and cozy..."
                                    value={localInstructions}
                                    onChange={(e) => setLocalInstructions(e.target.value)}
                                    autoFocus
                                />
                            )}

                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1 text-[11px] font-medium text-gray-600">
                                    Text-Free Image
                                    <InfoTooltip text="Generate image without any text overlays." />
                                    {recreatedSettings?.isTextFree && (
                                        <div className="ml-1 px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[9px] font-bold rounded-md">
                                            Restored
                                        </div>
                                    )}
                                </div>
                                <Switch checked={isTextFree} onCheckedChange={setIsTextFree} />
                            </div>
                        </div>

                        <div className="border-t border-gray-100 my-4"></div>

                        {/* --- 5-LAYER MODULAR ENGINE CONTROLS --- */}
                        <div className="space-y-4">
                            <h4 className="text-[11px] font-bold text-gray-900 uppercase tracking-wide flex items-center gap-1">
                                Creative Director Engine
                                <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[9px] rounded-md ml-auto">V2.0</span>
                            </h4>

                            {/* 1. PRODUCT TRUTH LAYER */}
                            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1">
                                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                        Product Truth
                                    </label>
                                    <Switch checked={true} disabled />
                                </div>
                                <p className="text-[9px] text-blue-600/80 leading-tight">
                                    Geometry & Logos are locked to the reference image. Hallucinations prevented.
                                </p>
                            </div>

                            {/* 2. SHOT INTENT LAYER */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Shot Intent</label>
                                <select
                                    className="w-full text-xs p-2 rounded-lg border border-gray-200 bg-white"
                                    value={shotIntent}
                                    onChange={(e) => setShotIntent(e.target.value as any)}
                                >
                                    <option value="HERO_SHOWCASE">Hero Showcase</option>
                                    <option value="IN_HAND_SCALE">In-Hand Scale</option>
                                    <option value="LIFESTYLE_CONTEXT">Lifestyle Context</option>
                                    <option value="ACTION_DEMO">Action / Splash Demo</option>
                                    <option value="TEXTURE_MACRO">Texture Macro</option>
                                    <option value="PACKAGING_UNBOXING">Packaging & Unboxing</option>
                                </select>
                            </div>

                            {/* 3. LAYOUT ENGINE LAYER */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Layout Preset</label>
                                <select
                                    className="w-full text-xs p-2 rounded-lg border border-gray-200 bg-white"
                                    value={layoutPreset}
                                    onChange={(e) => setLayoutPreset(e.target.value as any)}
                                >
                                    <option value="AMAZON_GRID">Amazon Grid (Standard)</option>
                                    <option value="POSTER_HEADLINE">Bold Poster Headline</option>
                                    <option value="SPLIT_PANEL">Split Panel (50/50)</option>
                                    <option value="LIFESTYLE_OVERLAY">Lifestyle Overlay</option>
                                    <option value="FEATURE_BADGE">Feature Badges (Hub & Spoke)</option>
                                    <option value="MINIMAL_EDITORIAL">Minimal Luxury</option>
                                    <option value="COMPARISON_TABLE">Comparison Table</option>
                                </select>
                            </div>

                            {/* 4. CREATIVE MODE LAYER */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Creative Mode</label>
                                    <span className="text-[9px] text-gray-400">Intensity: {creativeIntensity}%</span>
                                </div>
                                <select
                                    className="w-full text-xs p-2 rounded-lg border border-gray-200 bg-white"
                                    value={creativeMode}
                                    onChange={(e) => setCreativeMode(e.target.value as any)}
                                >
                                    <option value="CONVERSION_OPTIMIZED">Conversion Optimized (High CTR)</option>
                                    <option value="PREMIUM_EDITORIAL">Premium Editorial</option>
                                    <option value="VIRAL_SOCIAL">Viral Social (TikTok/IG)</option>
                                    <option value="EDUCATIONAL_AUTHORITY">Educational Authority</option>
                                    <option value="ATHLETIC_ENERGY">Athletic Energy</option>
                                    <option value="CALM_WELLNESS">Calm Wellness</option>
                                    <option value="LUXURY_MINIMAL">Luxury Minimal</option>
                                </select>
                                <input
                                    type="range"
                                    className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                                    min="0"
                                    max="100"
                                    value={creativeIntensity}
                                    onChange={(e) => setCreativeIntensity(parseInt(e.target.value))}
                                />
                            </div>

                        </div>

                        <div className="border-t border-gray-100 my-4"></div>

                        {/* Output Settings */}
                        <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Qty</label>
                                <select
                                    value={quantity}
                                    onChange={(e) => setQuantity(Number(e.target.value))}
                                    className="w-full text-xs font-semibold p-2 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:border-gray-300 cursor-pointer"
                                >
                                    <option value={1}>1</option>
                                    <option value={2}>2</option>
                                    <option value={3}>3</option>
                                    <option value={4}>4</option>
                                </select>
                            </div>
                            <div className="space-y-1 col-span-2">
                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Type / Format</label>
                                <select
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value)}
                                    className="w-full text-xs font-semibold p-2 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:border-gray-300 cursor-pointer"
                                >
                                    <option value="1:1">Gallery Images 1:1</option>
                                    <option value="16:9">A+ / PPC Ads 16:9</option>
                                    <option value="21:9">A+ Content 21:9</option>
                                    <option value="3:2">A+ Mobile 3:2</option>
                                    <option value="4:5">Post 4:5</option>
                                    <option value="2:3">Portrait 2:3</option>
                                    <option value="9:16">Social Story 9:16</option>
                                </select>
                            </div>
                            <div className="space-y-1 col-span-3">
                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Res</label>
                                <select
                                    value={resolution}
                                    onChange={(e) => setResolution(e.target.value)}
                                    className="w-full text-xs font-semibold p-2 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:border-gray-300 cursor-pointer"
                                >
                                    <option value="4K">4K</option>
                                    <option value="2K">2K</option>
                                    <option value="HD">HD</option>
                                </select>
                            </div>
                            <div className="space-y-1 col-span-3">
                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">AI Model</label>
                                <select
                                    value={aiModel}
                                    onChange={(e) => setAiModel(e.target.value)}
                                    className="w-full text-xs font-semibold p-2 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:border-gray-300 cursor-pointer"
                                >
                                    <option value="gemini-3.1-flash-image-preview">Nano Banana 2</option>
                                    <option value="gemini-3-pro-image-preview">Nano Banana Pro</option>
                                    <option value="gpt-image-2">GPT-2</option>
                                </select>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Bottom Action Area */}
            <div className="mt-auto p-6 bg-white border-t border-gray-100 z-20">
                {/* Validation Error Message */}
                {validationError && validationError.severity === 'error' && (
                    <div className="mb-3 p-3 bg-red-50 border border-red-100 rounded-lg flex gap-2 items-start animate-in fade-in slide-in-from-bottom-2">
                        <Info className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                        <div className="text-[10px] text-red-800">
                            <span className="font-bold block mb-0.5">{validationError.title}</span>
                            {validationError.message}
                        </div>
                    </div>
                )}

                {/* Generate Button */}
                <button
                    onClick={() => onGenerate({
                        quantity,
                        aspectRatio,
                        resolution,
                        isTextFree,
                        localInstructions,
                        shotIntent,
                        layoutPreset,
                        creativeMode,
                        creativeIntensity,
                        aiModel
                    })}
                    disabled={isGenerating || (validationError?.severity === 'error')}
                    className={
                        cn(
                            "w-full py-4 rounded-xl text-xs font-bold uppercase tracking-widest text-white shadow-lg transition-all transform flex items-center justify-center gap-2 relative overflow-hidden",
                            isGenerating ? "bg-gray-400 cursor-not-allowed shadow-none" :
                                (validationError?.severity === 'error') ? "bg-red-300 cursor-not-allowed shadow-none" :
                                    "bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] hover:shadow-purple-300 hover:-translate-y-0.5 cursor-pointer"
                        )
                    }
                >
                    {/* Progress Bar Background */}
                    {isGenerating && (
                        <div
                            className="absolute left-0 top-0 bottom-0 bg-black/10 transition-all duration-500 ease-out"
                            style={{ width: `${progress}%` }}
                        />
                    )}

                    <span className="relative z-10 flex items-center gap-2">
                        {
                            isGenerating ? (
                                <> Generating... {Math.round(progress)}%</>
                            ) : (validationError?.severity === 'error') ? (
                                <>
                                    <Info className="w-4 h-4" />
                                    Blocked
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4" />
                                    Generate New
                                </>
                            )
                        }
                    </span>
                </button>
            </div>
            {/* --- IMAGE PREVIEW MODAL --- */}
            {
                mounted && previewImage && createPortal(
                    <div
                        className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-8 animate-in fade-in duration-200"
                        onClick={() => setPreviewImage(null)}
                    >
                        <div className="relative max-w-4xl max-h-full" onClick={(e) => e.stopPropagation()}>
                            <img
                                src={previewImage}
                                alt="Preview"
                                className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl border border-white/10"
                            />
                            <button
                                onClick={() => setPreviewImage(null)}
                                className="absolute -top-12 right-0 p-2 text-white/50 hover:text-white transition-colors"
                            >
                                Close (ESC)
                            </button>
                        </div>
                    </div>,
                    document.body
                )
            }
        </aside >
    );
}

// --- SUBCOMPONENTS ---

interface ReferenceUploaderProps {
    label: string;
    icon?: React.ReactNode;
    tooltip: string;
    defaultImage?: string;
    variant?: 'default' | 'warm';
    onPreview?: (image: string) => void;
    // Controlled Mode Props
    value?: string | null;
    onChange?: (image: string | null) => void;
}

function ReferenceUploader({ label, icon, tooltip, defaultImage, variant = 'default', onPreview, value, onChange }: ReferenceUploaderProps) {
    const [localImage, setLocalImage] = useState<string | null>(defaultImage || null);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Determine effective image (Controlled vs Local)
    // If value is explicitly provided (even if null), use it. strict check for undefined to allow null.
    const isControlled = value !== undefined;
    const activeImage = isControlled ? value : localImage;

    const updateImage = (newImage: string | null) => {
        if (!isControlled) {
            setLocalImage(newImage);
        }
        onChange?.(newImage);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    // --- RESIZE HELPER ---
    const resizeImage = (file: File): Promise<string> => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    // INCREASED LIMIT: User requested larger reference images for details.
                    // REVERTED to 2048px (2K) for stability. 4K caused browser canvas crashes/silent failures.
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

                    // High quality for reference details
                    resolve(canvas.toDataURL(file.type, 0.98));
                };
                img.src = e.target?.result as string;
            };
            reader.readAsDataURL(file);
        });
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            const resized = await resizeImage(file);
            updateImage(resized);
        }
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        console.log("[ReferenceUploader] File selected");
        const file = e.target.files?.[0];
        if (file) {
            console.log(`[ReferenceUploader] Processing file: ${file.name} (${file.type})`);
            try {
                if (!file.type.startsWith('image/')) {
                    alert("Please select a valid image file.");
                    return;
                }
                const resized = await resizeImage(file);
                console.log("[ReferenceUploader] Image resized successfully, calling updateImage");
                updateImage(resized);
            } catch (err) {
                console.error("[ReferenceUploader] Error processing image:", err);
                alert("Failed to process image. Please try another file.");
            }
        } else {
            console.log("[ReferenceUploader] No file found in event");
        }
    };

    const handleClick = () => {
        console.log(`[ReferenceUploader] Clicked ${label}. Active: ${!!activeImage}, HasPreview: ${!!onPreview}`);
        if (activeImage && onPreview) {
            onPreview(activeImage);
        } else {
            if (!fileInputRef.current) {
                console.error("[ReferenceUploader] Ref Missing!");
                alert("System Error: Upload element missing. Please refresh.");
                return;
            }
            // Reset value to allow selecting same file again
            fileInputRef.current.value = '';
            fileInputRef.current.click();
        }
    }

    const bgClass = variant === 'warm' ? 'bg-[#EAE5DF]' : 'bg-gray-50/50';
    const borderClass = isDragging ? 'border-purple-500 ring-2 ring-purple-100' : 'border-gray-200';
    const textClass = isDragging ? 'text-purple-500' : 'text-gray-400';

    return (
        <TooltipWrapper content={tooltip}>
            <div
                className={cn(
                    "w-[120px] h-[120px] rounded-xl flex flex-col justify-between p-3 border cursor-pointer transition-all group relative overflow-hidden",
                    activeImage ? "bg-white border-solid" : `${bgClass} border-dashed hover:bg-gray-100`,
                    borderClass
                )}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={handleClick}
            >
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileSelect}
                />

                {activeImage ? (
                    <>
                        <img src={activeImage} alt={label} className="absolute inset-0 w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                        <button
                            onClick={(e) => { e.stopPropagation(); updateImage(null); }}
                            className="absolute top-2 right-2 p-1 bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-white text-red-500"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        {/* Show label overlay on hover if needed, or keep clean */}
                    </>
                ) : (
                    <>
                        <div className={cn("transition-colors", textClass)}>
                            {icon || (
                                <div className="absolute top-2 left-2 w-2 h-2 rounded-full bg-green-500 ring-2 ring-white z-10 opacity-50"></div>
                            )}
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-gray-500 pointer-events-none">{label}</span>
                            <Upload className="w-3.5 h-3.5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                    </>
                )}
            </div>
        </TooltipWrapper>
    );
}

function Switch({ checked, onCheckedChange, disabled }: { checked?: boolean, onCheckedChange?: (c: boolean) => void, disabled?: boolean }) {
    return (
        <button
            type="button"
            disabled={disabled}
            className={cn(
                "w-9 h-5 rounded-full relative transition-colors border cursor-pointer",
                checked ? "bg-purple-500 border-purple-600" : "bg-gray-100 border-gray-200",
                disabled && "opacity-50 cursor-not-allowed"
            )}
            onClick={() => !disabled && onCheckedChange?.(!checked)}
        >
            <div className={cn("absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform duration-200", checked ? "left-[18px]" : "left-0.5")} />
        </button>
    )
}

function InfoTooltip({ text }: { text: string }) {
    return (
        <TooltipWrapper content={text}>
            <Info className="w-3 h-3 text-gray-300 hover:text-gray-500 cursor-help transition-colors" />
        </TooltipWrapper>
    )
}

function TooltipWrapper({ children, content }: { children: React.ReactNode, content: string }) {
    const [visible, setVisible] = useState(false);
    const [coords, setCoords] = useState({ x: 0, y: 0 });
    const triggerRef = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const handleEnter = () => {
        if (triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            setCoords({ x: rect.right + 10, y: rect.top + (rect.height / 2) });
            setVisible(true);
        }
    };

    return (
        <>
            <div ref={triggerRef} onMouseEnter={handleEnter} onMouseLeave={() => setVisible(false)}>
                {children}
            </div>
            {mounted && visible && createPortal(
                <div
                    className="fixed z-[9999] px-3 py-2 bg-gray-900 text-white text-[10px] font-medium rounded shadow-xl -translate-y-1/2 pointer-events-none animate-in fade-in zoom-in-95 duration-100 max-w-[200px]"
                    style={{ left: coords.x, top: coords.y }}
                >
                    {content}
                    <div className="absolute left-[-4px] top-1/2 -translate-y-1/2 w-2 h-2 bg-gray-900 rotate-45"></div>
                </div>,
                document.body
            )}
        </>
    );
}
