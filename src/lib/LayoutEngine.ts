
import { LayoutPreset } from './types';

/**
 * LAYOUT ENGINE (Layer 4)
 * 
 * Responsible for the structural composition of the image.
 * Does NOT define the subject (Shot Intent) or the mood (Style DNA).
 * ONLY defines where things go, how much space they take, and the visual hierarchy.
 */
export class LayoutEngine {

    static getInstruction(preset: LayoutPreset): string {
        switch (preset) {
            case 'AMAZON_GRID':
                return `[LAYOUT STRUCTURE: AMAZON COMMERCE GRID]:
- COMPOSITION: Rule of Thirds - Product Center-Weighted.
- BACKGROUND: Pure White (#FFFFFF) or extremely subtle gray gradient.
- NEGATIVE SPACE: 40% margin. Product must breathe.
- ALIGNMENT: Center-Center.
- TEXT PLACEMENT: If text is requested, float it in the top-left or top-right "safe zones".
- HIERARCHY: Product (1st), Headline (2nd), Badges (3rd).
- VIBE: Clean, Trustworthy, Standard.`;

            case 'POSTER_HEADLINE':
                return `[LAYOUT STRUCTURE: BOLD POSTER]:
- COMPOSITION: Top-Heavy Typography, Bottom-Heavy Product.
- BACKGROUND: Solid color from Brand Palette.
- TEXT SCALE: HEADLINE IS MASSIVE (30% of frame height). San-serif, Impactful.
- PRODUCT POSITION: Anchored at the bottom center or bottom right.
- INTERACTION: Product can slightly overlap the text (depth cue).
- VIBE: Advertising, Campaign, Loud.`;

            case 'SPLIT_PANEL':
                return `[LAYOUT STRUCTURE: SPLIT SCREEN]:
- COMPOSITION: 50/50 Horizontal or Vertical Split.
- ZONE A (Left/Top): Lifestyle Context (Blurry background, product in use).
- ZONE B (Right/Bottom): Solid Color Studio Shot (Clean product check).
- DIVIDER: Sharp line or soft gradient transition.
- TEXT: Placed in the Studio Zone (Zone B) for readability.
- VIBE: Educational, "Best of Both Worlds".`;

            case 'LIFESTYLE_OVERLAY':
                return `[LAYOUT STRUCTURE: IMMERSIVE LIFESTYLE]:
- COMPOSITION: Full Bleed Photography. No borders.
- DEPTH: Product in foreground focus. Background naturally blurred (Bokeh).
- TEXT INTEGRATION: Text must "float" in a natural negative space within the scene (e.g., on a wall, in the sky, or on a blurred surface).
- CONTAINER: Use a "Glassmorphic" card if text readability is low.
- VIBE: Editorial, Magazine Spread, Organic.`;

            case 'FEATURE_BADGE':
                return `[LAYOUT STRUCTURE: HUB & SPOKE]:
- COMPOSITION: Product Dead Center.
- ELEMENTS: 3-4 Circular "Feature Badges" orbiting the product.
- CONNECTIONS: Thin, elegant lines connecting badges to specific product parts.
- BACKGROUND: Radial Gradient (Lighter in center).
- VIBE: Technical, Informative, "Science of the Product".`;

            case 'MINIMAL_EDITORIAL':
                return `[LAYOUT STRUCTURE: MINIMALIST LUXURY]:
- COMPOSITION: Extreme Asymmetry. Product small (20% screen real estate).
- NEGATIVE SPACE: 80% Massive Empty Space.
- PRODUCT POSITION: Low-Left or Bottom-Right corner.
- SHADOWS: Long, dramatic, hard shadows.
- TEXT: Tiny, tracked-out serif font. Very subtle.
- VIBE: High-End Fashion, Perfume, Expensive.`;

            case 'COMPARISON_TABLE':
                return `[LAYOUT STRUCTURE: DIRECT COMPARISON]:
- COMPOSITION: Two Distinct Columns.
- LEFT COLUMN: "Us" (Bright, Colorful, Checkmarks).
- RIGHT COLUMN: "Them" (Gray, Dull, X-marks).
- PRODUCT: Our product stands tall on the left. Competitor (generic) slumped on the right.
- VIBE: Aggressive Marketing, Superiority.`;

            default:
                // Default to Amazon Grid if unknown
                return LayoutEngine.getInstruction('AMAZON_GRID');
        }
    }

    /**
     * Future feature: Analyze an uploaded image to determine its layout structure.
     */
    static extractLayout(imageUrl: string): LayoutPreset {
        // Placeholder for Vision API Layout Analysis
        return 'AMAZON_GRID';
    }
}
