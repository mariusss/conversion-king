export interface ReviewInsight {
    text: string;
    sentiment_ratio?: string;
    classification?: string;
}

export interface ConversionDriver {
    title: string;
    description: string;
    visual_implementation_ideas: string[];
    relevance_score?: number;
}

export interface ConversionBlocker {
    blocker: string;
    problem_description: string;
    visual_implementation_ideas: string[];
    relevance_score?: number;
}

export interface ProductImprovement {
    improvement: string;
    impact_score?: number;
    difficulty?: string;
}


export interface VisualOverlayText {
    headline: string;
    subheading: string;
    callouts: string[];
    trust_badges: string[];
}

export interface VisualStructure {
    layout: string;
    focus: string;
    scene: string;
}

export interface HolisticStrategyItem {
    role: MarketingRole;
    image_index: number;
    title: string;
    purpose: string; // Internal rationale
    content_strategy: string; // The "Abstract Benefit Theme"
    visual_brief: string; // Scene, focus, camera intent
    visual_structure?: VisualStructure; // Missing field restored
    primary_message?: string; // Legacy support (can map to headline)

    // Strict Schema
    headline: string; // Outcome-first
    subheadline?: string;
    bullets: string[]; // 2-3 items max
    confidence_signals: string[]; // Warranty, social proof, etc.
    overlay_text?: VisualOverlayText; // Keep for backward compatibility if needed, or map headline to it

    // V4 Competitor Beat Extensions
    buyer_belief_shift?: string; // "From X to Y"
    proof_type?: 'SPEC' | 'VISUAL_DEMO' | 'COMPARISON' | 'SOCIAL_PROOF' | 'PROCESS_PROOF';
    what_to_show?: string; // One sentence visual direction
    design_tokens?: DesignTokens;
    source_signals?: string[]; // IDs or Titles of RawShopperSignals used
    psychology?: PsychologyLayer; // V6 Competitor Beat

    // V8 Final Architecture
    theme?: string; // Grouping folder
    is_secondary?: boolean; // Presentation filter
    visual_moment?: string; // V9 Visual Anchoring

    // Debug/Internal
    source_trace?: string[];
}

export interface RawShopperSignal {
    id: string; // "RSS_01"
    title: string; // 3-6 words
    detail: string; // 1 sentence max
    evidence_hint: string; // "Mentioned in 5 reviews..."
    shopper_emotion: 'ANXIETY' | 'HOPE' | 'FRUSTRATION' | 'PRIDE' | 'RELIEF' | 'CURIOSITY';
    confidence: 'HIGH' | 'MED' | 'LOW';
}

export interface DesignTokens {
    icon_suggestion: string; // 1-2 words
    illustration_motif: string; // "gentle ripple lines"
    layout_hint: 'HERO_CENTERED' | 'SPLIT' | 'BEFORE_AFTER' | 'STEPS' | 'GRID';
    badge_option?: string; // Max 1, <= 2 words
}

export interface ProductStrategyData {
    reviewInsights: ReviewInsight[];
    conversionDrivers: ConversionDriver[];
    conversionBlockers: ConversionBlocker[];
    productImprovements: ProductImprovement[];
    holisticStrategy?: HolisticStrategyItem[]; // Added optional support
    title?: string; // Product Title from metadata
    image?: string; // Main Product Image from metadata
}

// --- INTELLIGENCE ENGINE TYPES ---

export type MarketingRole =
    | 'DESIRE_AMPLIFIER'      // Aspirational outcome
    | 'CAPABILITY_PROOF'      // Performance evidence
    | 'VERSATILITY_EXPANDER'  // Multiple use cases
    | 'EASE_SIGNAL'           // Simplicity, effortlessness
    | 'TRUST_ANCHOR'          // Warranty, reliability, safety
    | 'LIFESTYLE_VALIDATION'  // Belonging, normalcy
    | 'HIGH_CTR';             // NEW: Clickbait/Scroll-Stopper

export type ReferenceSlotType =
    | 'PRODUCT_GEOMETRY'  // Hard lock (Shape/Color)
    | 'CAMERA_ANGLE'      // Perspective lock
    | 'SCALE_REFERENCE'   // Dimension/Size lock
    | 'DETAIL_MACRO'      // Texture/Feature lock
    | 'BRAND_STYLE'       // Lighting/Mood lock
    | 'LIFESTYLE_LAYOUT'  // Composition guide
    | 'TYPOGRAPHY'        // Font/Text Style lock
    | 'CHARACTER_REFERENCE' // NEW: Consistency (Face/Person lock)
    | 'LIGHTING_REFERENCE'; // NEW: Dedicated illumination lock

export interface ReferenceRule {
    type: ReferenceSlotType;
    imageUrl: string;
    isRequired: boolean;
    strength: number; // 0.0 - 1.0 influence
    label?: string; // NEW: Semantic/character label mapping
}

export interface GenerationStrategy {
    // The "Why"
    role: MarketingRole;
    targetObjection?: string;
    primaryBenefit?: string;
    productName: string; // MANDATORY: Grounding Anchor

    // The "What"
    mode: 'CATALOG' | 'LIFESTYLE';
    visualBrief: string;

    // The "How" (Constraints)
    activeReferences: ReferenceRule[];
    activeFonts?: {
        heading: string;
        secondary: string;
    };
    textOverlay?: VisualOverlayText;
    hasTypographyReference?: boolean;
    styleDescription?: {
        lighting_profile: string; // Missing field restored
        color_palette: string;   // Missing field restored
        material_texture: string;
        composition_vibe: string;
    };
    designIntent?: DesignIntent; // NEW: Design Layer Logic
    designRestraint?: DesignRestraintLevel; // User Override
    globalInstructions?: string; // NEW: Global Rules from Project Settings
    layerConfig?: LayerConfig; // NEW: 5-Layer Engine Configuration
}

// --- DESIGN INTENT TYPES ---
export type VisualLayoutType =
    | 'HERO_CENTERED'
    | 'SPLIT_BEFORE_AFTER'
    | 'RADIAL_BENEFIT_MAP'
    | 'TIMELINE_PROGRESSION'
    | 'COMPARISON_PANEL'
    | 'EXPLODED_DIAGRAM'
    | 'OFFSET_NARRATIVE';

export type GraphicDensity = 'LOW' | 'MEDIUM' | 'HIGH';

export type IllustrationStyle =
    | 'HAND_DRAWN_ICONS'
    | 'SOFT_3D_GLYPHS'
    | 'FLAT_VECTOR_BADGES'
    | 'MIXED_MEDIA'
    | 'TECHNICAL_LINEART';

export type CompositionGrammar =
    | 'CENTRAL_ANCHOR_WITH_ORBITS'
    | 'STACKED_PANELS_VERTICAL'
    | 'LEFT_NARRATIVE_RIGHT_PROOF'
    | 'ASYMMETRIC_BALANCE'
    | 'GRID_SYSTEM';

export type DesignRestraintLevel = 'MINIMAL' | 'EDITORIAL' | 'INFOGRAPHIC';

// V10 MODULAR SYSTEM TYPES
export type ShapeLanguage =
    | 'ORGANIC_BLOBS'       // Soft, fluid, comforting
    | 'MODULAR_CARDS'       // Structured, pill-shaped, information-dense
    | 'GEO_FRAMES';         // Sharp, technical, precise frames

export type DepthStyle =
    | 'SOFT_GLOW'           // High-end cosmetic feel
    | 'HARD_SHADOW'         // Technical/Realism
    | 'LAYERED_VIGNETTE';   // Focus-pulling depth

export type ContainerStyle =
    | 'PILL_BADGE'          // For secondary metrics
    | 'GLASS_CARD'          // For primary text
    | 'SOLID_BLOCK';        // For high-contrast info

// --- NEW CREATIVE ENGINE TYPES (5-LAYER SYSTEM) ---

export type LayoutPreset =
    | 'AMAZON_GRID'         // Classic e-comm, white background, structured
    | 'POSTER_HEADLINE'     // Big bold text, product lower
    | 'SPLIT_PANEL'         // 50/50 split (Lifestyle / Product)
    | 'LIFESTYLE_OVERLAY'   // Full bleed lifestyle with text overlay
    | 'FEATURE_BADGE'       // Product center, 3-4 badges around
    | 'MINIMAL_EDITORIAL'   // Vast negative space, small text
    | 'COMPARISON_TABLE';   // Information dense

export type CreativeMode =
    | 'CONVERSION_OPTIMIZED' // Original "High CTR" logic
    | 'PREMIUM_EDITORIAL'    // Low saturation, high contrast, elegant
    | 'VIRAL_SOCIAL'         // High saturation, punchy, dynamic angles
    | 'EDUCATIONAL_AUTHORITY'// Clean, medical/scientific vibe
    | 'ATHLETIC_ENERGY'      // High motion, sweat, grit
    | 'CALM_WELLNESS'        // Soft light, pastel tones, zen
    | 'LUXURY_MINIMAL';      // Gold/Black/White, severe restraint

export type ShotIntent =
    | 'HERO_SHOWCASE'       // Standard studio hero
    | 'IN_HAND_SCALE'       // Held by human (scale context)
    | 'LIFESTYLE_CONTEXT'   // Sitting in environment
    | 'ACTION_DEMO'         // Frozen motion / splash / use
    | 'TEXTURE_MACRO'       // Extreme close-up
    | 'PACKAGING_UNBOXING'; // Box + Product

export interface BrandGuide {
    id?: string;
    colors: {
        primary: string;
        secondary: string;
        accent: string;
        background?: string;
    };
    typography: {
        headingFont: string;
        bodyFont: string;
    };
    voice?: string; // e.g. "Playful", "Serious"
}

export type LayerConfig = {
    productTruth: ProductTruth;
    shotIntent: ShotIntent;
    styleDNA: {
        strength: number; // 0-100
        referenceId?: string;
    };
    layout: LayoutPreset;
    creativeMode: {
        mode: CreativeMode;
        intensity: number; // 0-100
    };
    brandGuide?: BrandGuide;
};



// --- NEW AQUA INFOGRAPHIC ENGINE TYPES ---

export type InfographicArchetype =
    | 'LIFESTYLE_HERO_CHECKS'       // 1. Lifestyle Hero + 3 Benefit Checks
    | 'PRODUCT_CENTER_SPOKES'       // 2. Product Center + 4 Callouts (hub/spoke)
    | 'BEFORE_AFTER_SPLIT'          // 3. Before/After Split
    | 'TIMELINE_PROGRESSION_BAR'    // 4. Timeline (Week 0 -> Week N)
    | 'GUARANTEE_TRUST_TRIO'        // 5. Guarantee Badge + Trust Trio
    | 'HOW_TO_STEPS_SIMPLE'         // 6. How-To Steps (1-3)
    | 'DOSAGE_TABLE_GRID'           // 7. Dosage Table (size -> pumps)
    | 'INGREDIENT_SPOTLIGHT_3'      // 8. Ingredient Spotlight (3 actives)
    | 'PROBLEM_SOLUTION_SPLIT'      // 9. Problem -> Solution (left/right)
    | 'COMPARISON_VS_TYPICAL'       // 10. Comparison (vs typical)
    | 'WHATS_INCLUDED_GRID'         // 11. What's Included Grid
    | 'USE_CASES_GRID_4';           // 12. Use-Cases Grid (Perfect for...)

export type DecorPack =
    | 'PACK_A_ORGANIC_BLOBS'        // Organic blobs + subtle pattern + sticker badge
    | 'PACK_B_DIAGONAL_RIBBON'      // Diagonal ribbon + corner shapes + outlined icons
    | 'PACK_C_SPLIT_GRADIENT'       // Split gradient + sparkles + stamp seal
    | 'PACK_D_SOFT_3D_GLASS'        // Soft 3D shapes + glassy cards + premium shadows
    | 'PACK_E_WARM_PAPER'           // Warm paper texture + hand-drawn icons + thick headings
    | 'PACK_F_MINIMAL_LUXE';        // Clean premium minimal (use sparingly)

export type NoveltyHook =
    | 'STICKER_WITH_SHADOW'
    | 'CURVED_BANNER_HEADLINE'
    | 'SPLIT_SCREEN_CONTRAST'
    | 'TIMELINE_BAR'
    | 'DOSAGE_MICRO_TABLE'
    | 'STAMP_SEAL_QUALITY'
    | 'SPARKLE_ACCENTS'
    | 'PATTERN_FRAME_LIGHT';

// Update DesignIntent to include these new "Blueprint" fields
export interface DesignIntent {
    restraintLevel: DesignRestraintLevel; // Default: EDITORIAL

    // V10 MODULAR SYSTEM
    shapeLanguage: ShapeLanguage;
    depthStyle: DepthStyle;
    containerStyle: ContainerStyle;

    // AQUA INFOGRAPHIC BLUEPRINT (Optional - active if restraint == INFOGRAPHIC)
    infographicArchetype?: InfographicArchetype;
    decorPack?: DecorPack;
    noveltyHook?: NoveltyHook;
    compositionMap?: {
        productZone: string;
        headlineZone: string;
        bulletZone: string;
        badgeZone: string;
    };

    layout: VisualLayoutType;
    density: GraphicDensity;
    illustrationStyle: IllustrationStyle;
    composition: CompositionGrammar;
    visualRole: string; // The "Visual Role" mapped from MarketingRole
    layers: {
        product: string; // Layer 1: The Product
        narrative: string; // Layer 2: The Context/Action
        graphic: string[]; // Layer 3: Icons, badges, overlays
        typography: string; // Layer 4: Text hierarchy
    };
    requiredBadges: string[]; // Specific visual proofs (e.g. "Trusted")
    designTokens?: DesignTokens; // NEW: V4 Competitor Beat Tokens
    overlayText?: VisualOverlayText; // NEW: Persist raw text for PromptComposer
}

// --- PRODUCT TRUTH PRIMER (Physical Reality) ---
export interface ProductTruth {
    name: string;
    form_factor: string; // "Cylindrical Bottle", "Rectangular Box", etc.
    fixed_components: string[]; // "Handle", "Spout", "Base" - Things that CANNOT move
    movable_components: string[]; // "Lid", "Straw", "Cap" - Things that CAN state-change
    interaction_model: string; // "Held by handle", "Sipped from straw", "Poured"
    forbidden_hallucinations: string[]; // "Two handles", "Transparent body (if metal)", "Steam (if cold)"
}

export interface ProductTruthStrategy extends GenerationStrategy {
    productTruth?: ProductTruth;
}

export type AlertSeverity = 'info' | 'warning' | 'error';
export interface ValidationAlert {
    id: string;
    severity: AlertSeverity;
    title: string;
    message: string;
    action?: string; // e.g. "Upload Scale Ref"
}

export interface PsychologyLayer {
    raw_insight: string; // The factual observation
    human_fear_or_desire: string; // "Parents fear X..."
    buyer_self_talk: string; // "I don't want to look like..."
    emotional_trigger: 'FEAR' | 'RELIEF' | 'PRIDE' | 'TRUST' | 'ANXIETY' | 'CONFIDENCE';
    social_risk_or_gain: string; // "If this fails, I look cheap."
    emotional_visual_cue: {
        scene: string; // "Mother sighing in relief..."
        facial_expression?: string;
        failure_state_to_avoid: string;
    };
}

// --- CREATIVE DIRECTOR & ANIMATION PROMPT GENERATOR TYPES ---

export interface ShotMetadata {
    lens: string;
    shotSize: string;
    cameraAngle: string;
    cameraMovement: string;
    subjectPositionAndEyeline: string;
    depthOfField: string;
    lighting: {
        location: string;
        timeOfDay: string;
        direction: string;
        colorTemp: string;
    };
    colorPalette: string[];
    characters: {
        name: string;
        wardrobeOrState: string;
    }[];
    uiOverlay: {
        present: boolean;
        style: string;
    };
    emotionalBeat: string;
    duration: number;
}

export interface PairwiseAnalysis {
    pairIndex: number;
    eyelineMatch: {
        score: number;
        issue: string;
        suggestion: string;
    };
    rule180: {
        score: number;
        issue: string;
        suggestion: string;
    };
    motionContinuity: {
        score: number;
        issue: string;
        suggestion: string;
    };
    matchOnAction: {
        present: boolean;
        issue: string;
        suggestion: string;
    };
    lensAngleVariety: {
        score: number;
        issue: string;
        suggestion: string;
    };
    lightColorJump: {
        score: number;
        issue: string;
        suggestion: string;
    };
    pacing: {
        score: number;
        issue: string;
        suggestion: string;
    };
    recommendedTransition: {
        type: string;
        reason: string;
    };
}

export interface SequenceAnalysis {
    narrativeArc: {
        score: number;
        feedback: string;
    };
    coverage: {
        score: number;
        feedback: string;
    };
    characterContinuity: {
        score: number;
        feedback: string;
    };
    locationContinuity: {
        score: number;
        feedback: string;
    };
}

export interface CreativeDirectorOutput {
    scores: {
        cinematography: number;
        editFlow: number;
        continuity: number;
    };
    issues: {
        id: string;
        shotIndices: number[];
        category: 'cinematography' | 'editFlow' | 'continuity';
        description: string;
        suggestedRewrite: {
            shotIndex: number;
            revisedPrompt: string;
        };
    }[];
    shots: ShotMetadata[];
    pairwiseAnalyses: PairwiseAnalysis[];
    sequenceAnalysis: SequenceAnalysis;
}

export interface AnimationPromptGeneratorData {
    targetModel: 'kling_3.0' | 'seedance_2.0';
    animationPrompt: string;
    negativePrompt: string;
    firstFrameDescription: string;
    lastFrameDescription: string;
    showsContinuityWith?: string;
    isLoading?: boolean;
}

