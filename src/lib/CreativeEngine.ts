
import { CreativeMode } from './types';

/**
 * CREATIVE ENGINE (Layer 5)
 * 
 * Responsible for the "Vibe", "Mood", and "Emotional Grading" of the image.
 * This is the "Colorist" and "Art Director" layer.
 */
export class CreativeEngine {

    static getInstruction(mode: CreativeMode, intensity: number = 80): string {
        const baseInstruction = CreativeEngine.getBaseInstruction(mode);
        const intensityMod = CreativeEngine.getIntensityModifier(intensity);

        return `[CREATIVE DIRECTION: ${mode} (Intensity: ${intensity}%)]:
${baseInstruction}
${intensityMod}`;
    }

    private static getBaseInstruction(mode: CreativeMode): string {
        switch (mode) {
            case 'CONVERSION_OPTIMIZED':
                return `- PRIMARY GOAL: CLICK-THROUGH RATE.
- LIGHTING: Bright, High-Key, Even illumination. No dark shadows.
- COLOR: Satanically saturated. Colors must "pop" off the screen.
- CONTRAST: High. Blacks are distinct, Whites are pure.
- EMOTION: Excitement, Clarity, "Buy Now".
- PROHIBITED: Artsy blur, dark moody corners, grainy film effects.`;

            case 'PREMIUM_EDITORIAL':
                return `- PRIMARY GOAL: BRAND ELEVATION.
- LIGHTING: Soft, directed, "Rembrandt" style. Complex shadow gradients.
- COLOR: Desaturated, sophisticated palette. Avoid neon or primary colors.
- TEXTURE: Emphasize material quality (grain, leather, metal, condensation).
- EMOTION: Desire, Exclusivity, "Expensive".
- CAMERA: Shallow depth of field (f/1.8). Focus strictly on the logo/hero.`;

            case 'VIRAL_SOCIAL':
                return `- PRIMARY GOAL: STOP THE SCROLL.
- ANGLE: Dynamic, Dutch angle, or wide-angle lens close-up.
- COLOR: Trendy, Gen-Z Acid graphics, High contrast warmth.
- VIBE: UGC (User Generated Content) feel but polished.
- PROPS: Hand holding the product, sun flares, hard flash photography.
- EMOTION: Fun, Now, Trending.`;

            case 'EDUCATIONAL_AUTHORITY':
                return `- PRIMARY GOAL: TRUST & CLARITY.
- STYLE: Clinical, Scientific, Clean.
- BACKGROUND: laboratory white, soft blue gradients, or sterile countertop.
- LIGHTING: Cool temperature (5000K). Shadowless.
- PROPS: Beakers, clipboards, or abstract "data" visualizations (lines/grids).
- EMOTION: Safety, Proven Results, Intelligence.`;

            case 'ATHLETIC_ENERGY':
                return `- PRIMARY GOAL: POWER & MOTION.
- STYLE: High shutter speed, frozen action.
- ELEMENTS: Sweat droplets, flying particles (dirt, water, powder).
- LIGHTING: Rim lighting (backlit subject) to highlight silhouette.
- COLOR: Dark background with neon accent lights.
- EMOTION: Adrenaline, Strength, Endurance.`;

            case 'CALM_WELLNESS':
                return `- PRIMARY GOAL: RELAXATION & PEACE.
- STYLE: Soft focus, pastel tones, airy.
- LIGHTING: Morning sunlight, diffused through curtains.
- PROPS: Plants, stones, wood, linen textures.
- COLOR: Sage green, beige, soft pink, earth tones.
- EMOTION: Zen, Balance, Health.`;

            case 'LUXURY_MINIMAL':
                return `- PRIMARY GOAL: STATUS & PURITY.
- STYLE: Severe minimalism. Zero clutter.
- BACKGROUND: Deep Matte Black or Marble White.
- LIGHTING: Single hard spotlight (Chiaroscuro) or laser sheet.
- REFLECTIONS: Glassy floor reflection.
- EMOTION: Authority, Perfection, Silence.`;

            default:
                return CreativeEngine.getBaseInstruction('CONVERSION_OPTIMIZED');
        }
    }

    private static getIntensityModifier(intensity: number): string {
        if (intensity <= 30) {
            return `- INTENSITY: SUBTLE. The style should be a "hint". Prioritize realism and natural look.`;
        } else if (intensity >= 80) {
            return `- INTENSITY: EXTREME. The style should DOMINATE the image. Push the lighting and color grading to the limit.`;
        } else {
            return `- INTENSITY: BALANCED. The style is clear but does not overwhelm the product.`;
        }
    }
}
