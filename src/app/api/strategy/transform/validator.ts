import { HolisticStrategyItem, MarketingRole } from "@/lib/types";

export interface ValidationResult {
    isValid: boolean;
    violations: string[];
}

// Banned terms that indicate problem-first language or defensive tone
const BANNED_TERMS = [
    "hassle", "problem", "issue", "fail", "broken", "break", "messy", "spill",
    "cheap", "alternative", "struggle", "worry", "risk", "damage", "faulty",
    "stuck", "complicated", "hard to", "difficult", "upgrade from"
    // REMOVED: "no more", "stop", "avoid", "don't", "prevent" to allow natural phrasing
];

// Required emotional order
const EMOTIONAL_ORDER: MarketingRole[] = [
    'DESIRE_AMPLIFIER',
    'CAPABILITY_PROOF',
    'VERSATILITY_EXPANDER',
    'EASE_SIGNAL',
    'TRUST_ANCHOR',
    'LIFESTYLE_VALIDATION'
];

export function validateStrategyItem(item: HolisticStrategyItem): ValidationResult {
    const violations: string[] = [];

    // 1. Check for Banned Terms
    const textFields = [
        item.headline,
        item.subheadline,
        ...(item.bullets || []),
        item.content_strategy
    ].filter(Boolean) as string[];

    textFields.forEach(text => {
        BANNED_TERMS.forEach(term => {
            if (text.toLowerCase().includes(term.toLowerCase())) {
                violations.push(`Text contains banned term '${term}': "${text}"`);
            }
        });
    });

    // 2. Structure Check
    if (!item.headline) violations.push("Missing headline");
    // Outcome-first check (heuristic: shouldn't start with "No" or "Stop")
    if (item.headline && /^(No |Stop |Don't |Avoid )/i.test(item.headline)) {
        violations.push("Headline uses negative constraints (No/Stop/Avoid) instead of outcomes");
    }

    if (!item.bullets || item.bullets.length === 0) {
        violations.push("Missing bullets");
    } else if (item.bullets.length > 3) {
        violations.push(`Too many bullets (${item.bullets.length}); max 3 allowed`);
    }

    // STRICT BULLET LENGTH CHECK
    if (item.bullets) {
        item.bullets.forEach((b, i) => {
            const wordCount = b.split(' ').length;
            if (wordCount > 7) {
                violations.push(`Bullet ${i + 1} is too long (${wordCount} words). HARD LIMIT: 7 WORDS. Truncate it.`);
            }
        });
    }

    // 3. Role Check
    if (!item.role) violations.push("Missing MarketingRole");

    return {
        isValid: violations.length === 0,
        violations
    };
}

export function sortStrategyItems(items: HolisticStrategyItem[]): HolisticStrategyItem[] {
    return [...items].sort((a, b) => {
        const indexA = EMOTIONAL_ORDER.indexOf(a.role);
        const indexB = EMOTIONAL_ORDER.indexOf(b.role);
        return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
    });
}
