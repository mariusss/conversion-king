import { GenerationStrategy, ValidationAlert } from "./types";

export class StrategyValidator {
    static validate(strategy: GenerationStrategy): ValidationAlert[] {
        const alerts: ValidationAlert[] = [];

        // 1. LIFESTYLE MODE CHECKS
        if (strategy.mode === 'LIFESTYLE') {
            const hasScaleRef = strategy.activeReferences.some(r => r.type === 'SCALE_REFERENCE');
            if (!hasScaleRef) {
                alerts.push({
                    id: 'missing-scale-ref',
                    severity: 'warning',
                    title: 'Missing Scale Reference',
                    message: 'Lifestyle images without a scale reference often look fake or floaty. Upload a photo of the product next to a common object (coin, hand, phone).',
                    action: 'Upload Scale Ref'
                });
            }

            const hasBrandStyle = strategy.activeReferences.some(r => r.type === 'BRAND_STYLE');
            if (!hasBrandStyle) {
                alerts.push({
                    id: 'missing-brand-style',
                    severity: 'info',
                    title: 'Using Generic Style',
                    message: 'No Brand Style Reference detected. The AI will use a generic "High-End" style. For consistent branding, upload a Style Reference.',
                    action: 'Upload Style Ref'
                });
            }
        }

        // 2. CATALOG MODE CHECKS
        if (strategy.mode === 'CATALOG') {
            const hasBrandStyle = strategy.activeReferences.some(r => r.type === 'BRAND_STYLE');
            if (hasBrandStyle) {
                alerts.push({
                    id: 'catalog-ignore-style',
                    severity: 'info',
                    title: 'Style Reference Ignored',
                    message: 'Catalog Mode enforces a strict white background. Your Brand Style Reference will be ignored for the background.',
                });
            }
        }

        // 3. TEXT OVERLAY CHECKS
        if (strategy.textOverlay) {
            const { headline, subheading } = strategy.textOverlay;
            if (!headline && !subheading) {
                // Actually if object exists but empty
            }
        }

        // 4. BRIEF CHECKS (Blocking if too generic in Lifestyle Mode)
        if (strategy.mode === 'LIFESTYLE' && strategy.visualBrief.length < 5 && !strategy.activeReferences.some(r => r.type === 'BRAND_STYLE')) {
            alerts.push({
                id: 'blocking-no-direction',
                severity: 'error',
                title: 'Generation Blocked: No Creative Direction',
                message: 'You are in Lifestyle Mode but provided no Visual Brief and no Style Reference. The AI has 0 information on what to build. Please write a brief or upload a Style Ref.',
                action: 'Focus on Brief'
            });
        } else if (strategy.visualBrief.length < 10) {
            alerts.push({
                id: 'short-brief',
                severity: 'warning',
                title: 'Brief Too Short',
                message: 'Your visual brief is very short. The AI might hallucinate details. Add 2-3 keywords about mood/lighting.',
            });
        }

        return alerts;
    }
}
