
import {
    DesignIntent,
    MarketingRole,
    VisualOverlayText,
    VisualLayoutType,
    CompositionGrammar,
    IllustrationStyle,
    GraphicDensity,
    DesignRestraintLevel,
    DesignTokens,
    ShapeLanguage,
    DepthStyle,
    ContainerStyle,
    InfographicArchetype,
    DecorPack,
    NoveltyHook
} from "./types";

/**
 * THE DESIGN DIRECTOR
 * 
 * Responsible for deterministically constructing a "Design Intent Object" 
 * before any prompting occurs.
 * 
 * PHILOSOPHY:
 * - Strategy -> Design Intent -> Prompt
 * - Design is a first-class citizen, not a side effect.
 * - Enforces "Award-Winning" rules (Density, Layers, Vocabulary).
 */
export class DesignDirector {

    // --- 1. ICON & BADGE VOCABULARY ---
    // REMOVED: Static ICON_VOCABULARY in favor of Dynamic Generation.


    private static readonly BADGE_VOCABULARY = {
        GUARANTEE: "Gold Seal '100% Satisfaction'",
        TESTED: "Blue Stamp 'Lab Tested'",
        PREMIUM: "Black Label 'Premium Quality'",
        WINNER: "Ribbon 'Best in Class'"
    };

    /**
     * Creates a fully resolved Design Intent based on Marketing Role & Content.
     */
    static createIntent(role: MarketingRole, overlay?: VisualOverlayText, restraintLevel: DesignRestraintLevel = 'EDITORIAL', designTokens?: DesignTokens): DesignIntent {

        // 1. DETERMINE LAYOUT & GRAMMAR (Role -> Architecture)
        // Enforce Restraint: Minimal/Editorial cannot use complex layouts
        const structure = this.getStructureFromRole(role, restraintLevel);

        // 2. DETERMINE ILLUSTRATION STYLE (Role -> Vibe)
        const illustrationStyle = this.getIllustrationStyle(role);

        // 3. V10 MODULAR SYSTEM (Shape/Depth/Container)
        const shapeLanguage = this.getShapeLanguage(role);
        const depthStyle = this.getDepthStyle(role, restraintLevel);
        const containerStyle = this.getContainerStyle(restraintLevel);

        // 4. RESOLVE LAYERS (The 4-Layer Construction)
        const layers = {
            product: this.getProductLayer(role),
            narrative: this.getNarrativeLayer(role),
            graphic: this.getGraphicLayer(role, overlay, structure.density, structure.layout, restraintLevel),
            typography: this.getTypographyLayer(role, overlay)
        };

        // --- BLUEPRINT GENERATION (Stage 1) ---
        let infographicArchetype, decorPack, noveltyHook, compositionMap;

        // AUTO-ACTIVATE INFOGRAPHIC ENGINE for High Density or Explicit Request
        if (restraintLevel === 'INFOGRAPHIC' || role === 'CAPABILITY_PROOF') {
            infographicArchetype = this.getInfographicArchetype(role);
            decorPack = this.getDecorPack(role);
            noveltyHook = this.getNoveltyHook(decorPack);
            compositionMap = this.getCompositionMap(infographicArchetype);

            // Override basic layers with advanced directive later in PromptComposer
        }

        // 4. BADGES (Restrained by Level)
        const requiredBadges = restraintLevel === 'MINIMAL' ? [] : this.getRequiredBadges(role);

        return {
            restraintLevel,
            layout: structure.layout,
            density: structure.density,
            composition: structure.composition,
            illustrationStyle: illustrationStyle,
            visualRole: this.mapmarketingToVisualRole(role),
            layers,
            requiredBadges,
            designTokens, // NEW: Pass V4 tokens for prompt consumption
            overlayText: overlay, // NEW: Pass through for PromptComposer

            shapeLanguage,
            depthStyle,
            containerStyle,

            // Blueprint Fields
            infographicArchetype,
            decorPack,
            noveltyHook,
            compositionMap
        };
    }

    // --- V10 MODULAR SYSTEM MAPPERS ---

    private static getShapeLanguage(role: MarketingRole): ShapeLanguage {
        switch (role) {
            case 'EASE_SIGNAL':
            case 'LIFESTYLE_VALIDATION':
                return 'ORGANIC_BLOBS'; // Soft visuals for comfort
            case 'CAPABILITY_PROOF':
            case 'TRUST_ANCHOR':
                return 'GEO_FRAMES'; // Hard lines for tech/trust
            default:
                return 'MODULAR_CARDS'; // Standard UI for others
        }
    }

    private static getDepthStyle(role: MarketingRole, restraint: DesignRestraintLevel): DepthStyle {
        if (restraint === 'MINIMAL') return 'SOFT_GLOW';
        if (role === 'CAPABILITY_PROOF') return 'HARD_SHADOW';
        return 'LAYERED_VIGNETTE'; // Default "Premium" look
    }

    private static getContainerStyle(restraint: DesignRestraintLevel): ContainerStyle {
        if (restraint === 'INFOGRAPHIC') return 'SOLID_BLOCK'; // High contrast
        if (restraint === 'MINIMAL') return 'PILL_BADGE'; // Subtle
        return 'GLASS_CARD'; // Modern standard
    }

    // --- MAPPING LOGIC ---

    // --- MAPPING LOGIC ---

    private static getStructureFromRole(role: MarketingRole, restraint: DesignRestraintLevel): { layout: VisualLayoutType, composition: CompositionGrammar, density: GraphicDensity } {
        // RESTRAINT OVERRIDE:
        if (restraint !== 'INFOGRAPHIC') {
            switch (role) {
                case 'LIFESTYLE_VALIDATION':
                    return { layout: 'OFFSET_NARRATIVE', composition: 'ASYMMETRIC_BALANCE', density: 'LOW' };
                case 'HIGH_CTR':
                    return { layout: 'HERO_CENTERED', composition: 'CENTRAL_ANCHOR_WITH_ORBITS', density: 'LOW' }; // Ultra-focused
                default:
                    return { layout: 'HERO_CENTERED', composition: 'CENTRAL_ANCHOR_WITH_ORBITS', density: 'LOW' };
            }
        }

        switch (role) {
            case 'DESIRE_AMPLIFIER':
                return { layout: 'HERO_CENTERED', composition: 'CENTRAL_ANCHOR_WITH_ORBITS', density: 'LOW' };
            case 'CAPABILITY_PROOF':
                return { layout: 'EXPLODED_DIAGRAM', composition: 'LEFT_NARRATIVE_RIGHT_PROOF', density: 'HIGH' }; // High density for tech specs
            case 'VERSATILITY_EXPANDER':
                return { layout: 'RADIAL_BENEFIT_MAP', composition: 'GRID_SYSTEM', density: 'MEDIUM' };
            case 'EASE_SIGNAL':
                return { layout: 'TIMELINE_PROGRESSION', composition: 'ASYMMETRIC_BALANCE', density: 'MEDIUM' }; // Step 1, 2, 3
            case 'TRUST_ANCHOR':
                return { layout: 'COMPARISON_PANEL', composition: 'STACKED_PANELS_VERTICAL', density: 'HIGH' }; // Data heavy
            case 'LIFESTYLE_VALIDATION':
                return { layout: 'OFFSET_NARRATIVE', composition: 'ASYMMETRIC_BALANCE', density: 'LOW' }; // Editorial look
            case 'HIGH_CTR':
                return { layout: 'HERO_CENTERED', composition: 'CENTRAL_ANCHOR_WITH_ORBITS', density: 'LOW' }; // Even in Infographic mode, keep it simple
            default:
                return { layout: 'HERO_CENTERED', composition: 'CENTRAL_ANCHOR_WITH_ORBITS', density: 'MEDIUM' };
        }
    }

    private static getIllustrationStyle(role: MarketingRole): IllustrationStyle {
        switch (role) {
            case 'EASE_SIGNAL': return 'HAND_DRAWN_ICONS'; // Friendly
            case 'CAPABILITY_PROOF': return 'TECHNICAL_LINEART'; // Precise
            case 'TRUST_ANCHOR': return 'FLAT_VECTOR_BADGES'; // Authoritative
            case 'DESIRE_AMPLIFIER': return 'SOFT_3D_GLYPHS'; // Premium
            case 'HIGH_CTR': return 'TECHNICAL_LINEART'; // Industrial/Sharp
            default: return 'MIXED_MEDIA';
        }
    }

    private static mapmarketingToVisualRole(role: MarketingRole): string {
        switch (role) {
            case 'DESIRE_AMPLIFIER': return "Concept: 'EUPHORIA'. One hero moment. Golden light. No text needed.";
            case 'CAPABILITY_PROOF': return "Concept: 'MECHANICAL TRUTH'. Exploded view or Macro. Sharp focus on metal/structure.";
            case 'VERSATILITY_EXPANDER': return "Concept: 'ADAPTATION'. Montage of 3 distinct environments. Busy but organized.";
            case 'EASE_SIGNAL': return "Concept: 'FRICTIONLESS'. One hand touching the product. Negative space = Ease.";
            case 'TRUST_ANCHOR': return "Concept: 'SOLIDITY'. Symmetrical framing. Heavy materials. Low angle.";
            case 'LIFESTYLE_VALIDATION': return "Concept: 'BELONGING'. Blurred real background. Product in situ.";
            case 'HIGH_CTR': return "Concept: 'CLICKBAIT'. Max contrast. 95% Fill. Zero negative space. Product is King.";
            default: return "Concept: 'COMMERCIAL STANDARD'. Clean product on white.";
        }
    }

    // --- LAYER CONSTRUCTION ---

    private static getProductLayer(role: MarketingRole): string {
        if (role === 'CAPABILITY_PROOF') return "Product mechanism EXPOSED or in ACTION state.";
        if (role === 'EASE_SIGNAL') return "Product shown with HAND INTERACTION (Gentle usage).";
        if (role === 'HIGH_CTR') return "Product + Box filling 95% of frame. No negative space. Rake head is anchor.";
        return "Product as HERO OBJECT. Pristine condition.";
    }

    private static getNarrativeLayer(role: MarketingRole): string {
        if (role === 'VERSATILITY_EXPANDER') return "Contextual vignettes showing 3 distinct use-cases.";
        if (role === 'LIFESTYLE_VALIDATION') return "Soft background blur of a real home environment.";
        if (role === 'TRUST_ANCHOR') return "Studio environment, neutral, lab-like precision.";
        if (role === 'HIGH_CTR') return "Pure white background (#FFFFFF). High contrast studio lighting.";
        return "Clean, abstract depth.";
    }

    private static getGraphicLayer(role: MarketingRole, overlay?: VisualOverlayText, density?: GraphicDensity, layout?: VisualLayoutType, restraint: DesignRestraintLevel = 'EDITORIAL'): string[] {
        const graphics: string[] = [];

        // HIGH CTR SPECIFIC: NO GRAPHICS
        if (role === 'HIGH_CTR') return [];

        // HARD LIMITS PER LEVEL (STRICT ENFORCEMENT)
        let maxIcons = 2; // Editorial Default (Visual Balance)
        if (restraint === 'MINIMAL') maxIcons = 1;
        if (restraint === 'INFOGRAPHIC') maxIcons = 3; // Reduced from 4 to 3 for clarity

        // DYNAMIC ICON GENERATION (User Request: 100% Custom)
        // Instead of picking from a static list, we instruct the prompt to generate a custom icon.
        if (overlay?.callouts) {
            overlay.callouts.slice(0, maxIcons).forEach((c, i) => {
                // Sanitize callout for prompt safety
                const cleanText = c.replace(/[^a-zA-Z0-9 ]/g, "").substring(0, 50);
                graphics.push(`Icon ${i + 1}: DETAILED VECTOR ILLUSTRATION of "${cleanText}" (NO GENERIC SYMBOLS)`);
            });
        }

        // Add framing elements (ONLY IF NOT MINIMAL)
        if (restraint !== 'MINIMAL') {
            if (layout === 'TIMELINE_PROGRESSION') graphics.push("Connecting Arrows (Flow)");
            if (layout === 'EXPLODED_DIAGRAM') graphics.push("Leader Lines (Thin, Technical)");
        }

        return graphics;
    }

    private static getTypographyLayer(role: MarketingRole, overlay?: VisualOverlayText): string {
        if (!overlay) return "No text layer active.";
        if (role === 'HIGH_CTR') return "NO TEXT OVERLAYS. Pure product focus.";

        // Hierarchy rules
        let rules = `Primary: "${overlay.headline || ''}" (Dominant).`;
        if (overlay.subheading) rules += ` Secondary: "${overlay.subheading}" (Supporting).`;

        if (overlay.callouts && overlay.callouts.length > 0) {
            rules += ` Tertiary: Callout Labels (Small, functional).`;
        }
        return rules;
    }

    private static getRequiredBadges(role: MarketingRole): string[] {
        const badges: string[] = [];
        if (role === 'TRUST_ANCHOR') badges.push(this.BADGE_VOCABULARY.TESTED);
        if (role === 'CAPABILITY_PROOF') badges.push(this.BADGE_VOCABULARY.PREMIUM);
        // Always add at least one proof badge for high density
        if (role === 'DESIRE_AMPLIFIER') badges.push(this.BADGE_VOCABULARY.WINNER);
        // HIGH_CTR gets NO badges (Clean)
        return badges;
    }


    // --- AQUA INFOGRAPHIC ENGINE (BLUEPRINT GENERATOR) ---

    // STAGE 1: CREATIVE DIRECTOR
    private static getInfographicArchetype(role: MarketingRole): InfographicArchetype {
        // Map Role to Best Fit Archetype
        switch (role) {
            case 'CAPABILITY_PROOF': return 'PRODUCT_CENTER_SPOKES'; // Tech specs
            case 'VERSATILITY_EXPANDER': return 'USE_CASES_GRID_4'; // Multiple uses
            case 'EASE_SIGNAL': return 'HOW_TO_STEPS_SIMPLE'; // 1-2-3
            case 'TRUST_ANCHOR': return 'GUARANTEE_TRUST_TRIO'; // Trust badges
            case 'LIFESTYLE_VALIDATION': return 'LIFESTYLE_HERO_CHECKS'; // Integrated
            case 'HIGH_CTR': return 'COMPARISON_VS_TYPICAL'; // Aggressive
            default: return 'WHATS_INCLUDED_GRID'; // Safe default
        }
    }

    private static getDecorPack(role: MarketingRole): DecorPack {
        // Map Role to Vibe
        switch (role) {
            case 'EASE_SIGNAL': return 'PACK_A_ORGANIC_BLOBS'; // Soft
            case 'CAPABILITY_PROOF': return 'PACK_D_SOFT_3D_GLASS'; // Tech
            case 'TRUST_ANCHOR': return 'PACK_C_SPLIT_GRADIENT'; // Official
            case 'LIFESTYLE_VALIDATION': return 'PACK_E_WARM_PAPER'; // Human
            case 'HIGH_CTR': return 'PACK_B_DIAGONAL_RIBBON'; // Action
            default: return 'PACK_F_MINIMAL_LUXE';
        }
    }

    private static getNoveltyHook(pack: DecorPack): NoveltyHook {
        switch (pack) {
            case 'PACK_A_ORGANIC_BLOBS': return 'STICKER_WITH_SHADOW';
            case 'PACK_B_DIAGONAL_RIBBON': return 'CURVED_BANNER_HEADLINE';
            case 'PACK_C_SPLIT_GRADIENT': return 'STAMP_SEAL_QUALITY';
            case 'PACK_D_SOFT_3D_GLASS': return 'SPARKLE_ACCENTS';
            case 'PACK_E_WARM_PAPER': return 'DOSAGE_MICRO_TABLE';
            default: return 'TIMELINE_BAR';
        }
    }

    private static getCompositionMap(archetype: InfographicArchetype): any {
        switch (archetype) {
            case 'LIFESTYLE_HERO_CHECKS':
                return { productZone: "Bottom-Right (60%)", headlineZone: "Top-Left", bulletZone: "Left Column", badgeZone: "Top-Right" };
            case 'PRODUCT_CENTER_SPOKES':
                return { productZone: "Center (50%)", headlineZone: "Top-Center", bulletZone: "Radial Spoke", badgeZone: "Corner" };
            default:
                return { productZone: "Center", headlineZone: "Top", bulletZone: "Grid", badgeZone: "Corner" };
        }
    }
}
