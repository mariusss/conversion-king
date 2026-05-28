
import { GenerationStrategy, ReferenceRule, ReferenceSlotType, VisualOverlayText, DesignRestraintLevel } from "./types";
import { LayoutEngine } from "./LayoutEngine";
import { CreativeEngine } from "./CreativeEngine";

/**
 * THE PROMPT COMPOSER (The "Voice" of the Creative Director)
 * 
 * This class is responsible for translating high-level strategy into 
 * low-level, deterministic, high-fidelity prompts for the image generation model.
 * 
 * DESIGN PHILOSOPHY:
 * - No ambiguity.
 * - Explicit constraints.
 * - Role-based instruction layers.
 */
export class PromptComposer {

    static compose(strategy: GenerationStrategy): string {
        const segments: string[] = [];

        // --- 0. PRODUCT IDENTITY (The Semantic Anchor) ---
        // HOISTED: Always run this first.
        segments.push(`[PRODUCT IDENTITY]: ${strategy.productName}`);
        segments.push(`[SITUATION]: Generating high-conversion marketing imagery for "${strategy.productName}".`);

        // --- VISUAL BRIEF (User Input) ---
        if (strategy.visualBrief && strategy.visualBrief !== "Product showcase") {
            segments.push(`[VISUAL BRIEF]: ${strategy.visualBrief}`);
        }

        // --- GLOBAL PROJECT RULES (User Overrides) ---
        if (strategy.globalInstructions) {
            segments.push(`[GLOBAL PROJECT RULES - STRICT OVERRIDES]:
${strategy.globalInstructions}
CRITICAL SCOPE: These rules apply to the BACKGROUND, LIGHTING, and MOOD.
CRITICAL EXCEPTION: DO NOT CHANGE THE PRODUCT STRUCTURE/SHELL.
PERMITTED MODIFICATION: You MAY add internal contents (e.g. water, ice, juice, food) if the instruction requests it.
The Product Reference Image remains the SOURCE OF TRUTH for the container shape, but the CONTENTS can be modified.`);
        }

        // --- NEW: 5-LAYER MODULAR ENGINE (V2.0) ---
        if (strategy.layerConfig) {
            segments.push(`[MODULAR CREATIVE ENGINE V2.0 ACTIVATED]`);

            // 1. LAYOUT ENGINE (Composition & Camera)
            const layoutInstruction = LayoutEngine.getInstruction(
                strategy.layerConfig.layout
            );
            segments.push(layoutInstruction);

            // 2. CREATIVE ENGINE (Atmosphere, Lighting, Texture)
            const creativeInstruction = CreativeEngine.getInstruction(
                strategy.layerConfig.creativeMode.mode as any,
                strategy.layerConfig.creativeMode.intensity || 80
            );
            segments.push(creativeInstruction);

            // 3. PRODUCT TRUTH (Rigid Mode Enforcement)
            if (strategy.layerConfig.productTruth) {
                // Note: Heavy Logic is handled below in "PRODUCT TRUTH PRIMER", but we signal intent here
                segments.push(`[PRODUCT TRUTH MODE: RIGID]: HALLUCINATION TOLERANCE = 0%.`);
            }
        }

        // --- PRODUCT TRUTH PRIMER (Physical Reality) ---
        // HOISTED: Always run this.
        const hasMainRef = strategy.activeReferences.some(r => r.type === 'PRODUCT_GEOMETRY');

        // --- 0. CRITICAL VISUAL GROUNDING (The "Eyes") ---
        // This MUST be the absolute first instruction to prevent hallucination.
        if (hasMainRef) {
            segments.push(`[VISUAL SOURCE OF TRUTH - STRICT FIDELITY]:
CRITICAL INSTRUCTION: You are a PRODUCT PHOTOGRAPHER, NOT a 3D Modeler.
YOUR JOB IS TO PHOTOGRAPH THE EXISTING OBJECT, NOT REDESIGN IT.

[THE GOLDEN RULES OF FIDELITY]:
1. THE ATTACHED 'PRODUCT_GEOMETRY' IMAGE IS THE ABSOLUTE SOURCE OF TRUTH.
2. DO NOT "improve" the design. DO NOT "clean up" lines. DO NOT "modernize" it.
3. IF THE REFERENCE LOOKS CHEAP, THE OUTPUT MUST LOOK CHEAP.
4. IF THE REFERENCE HAS A WEIRD SHAPE, THE OUTPUT MUST HAVE THAT WEIRD SHAPE.
5. ZERO CREATIVE LIBERTY ON THE PRODUCT ITSELF.
6. COPY THE GEOMETRY, TEXTURES, AND LOGOS EXACTLY AS SEEN.

[ANTI-HALLUCINATION PROTOCOL]:
- EXTERNAL SHELL (Immutable): You must COPY the container shape, lid, and handle EXACTLY.
- INTERNAL VOLUME (Mutable): You MAY change what is INSIDE the container (liquid, ice, fruit) if requested.
- If the reference shows an empty bottle, but the prompt says "filled with water", FILL IT.
- If the text prompt says "bottle" but the image shows a "box", GENERATE THE BOX.
- The IMAGE overrides the TEXT for all *external* physical attributes.
- IGNORE any previous knowledge of this product type. ONLY SEE THE IMAGE.
- MANUFACTURER DEFECT CHECK: If the output shape differs from the reference by even 1mm, IT IS A FAIL.

[SCALE REFERENCE RULES]:
- If a Scale Reference is attached, use it ONLY for size inference.
- DO NOT copy any objects from the scale reference.
- DO NOT copy hands, phones, coins, tables, or backgrounds from the scale reference.
- DO NOT replicate composition or environment from the scale reference.
- DO NOT place scale objects into the final render.
- Use it ONLY to infer real-world size proportions.`);

            // NEW: Strict Content Isolation for Catalog Mode
            if (strategy.mode === 'CATALOG') {
                segments.push(`[STRICT CONTENT ISOLATION]:
- The reference image contains environmental context (background, props, scene).
- YOU MUST IGNORE THE BACKGROUND.
- YOU MUST IGNORE THE ENVIRONMENT.
- EXTRACT ONLY THE PRODUCT GEOMETRY.
- The output must be the product on a PURE WHITE background. NO GHOSTING of the original scene.`);
            }
        }

        // --- PRODUCT TRUTH PRIMER (Physical Reality) ---
        if ((strategy as any).productTruth) {
            const pt = (strategy as any).productTruth;

            // CRITICAL FIX: If we have a Visual Reference, it MUST override any text inference.
            // Text descriptions (e.g. "Standard Brush") often contradict unique designs.
            if (hasMainRef) {
                segments.push(`[PRODUCT IDENTITY - VISUAL DOMINANCE]:
The product name is "${pt.name}".
However, for its PHYSICAL SHAPE, you must IGNORE any text description.
The 'PRODUCT_GEOMETRY' image is the ONLY definition of the product's form.
Do not let the word "${pt.name}" trigger generic knowledge.`);
            } else {
                // Fallback to text only if no image provided
                segments.push(`[PRODUCT TRUTH PRIMER - PHYSICAL REALITY]:`);
                segments.push(`The product is described as a ${pt.form_factor} named "${pt.name}".
- FIXED COMPONENTS: ${pt.fixed_components.join(", ")}.
- MOVABLE COMPONENTS: ${pt.movable_components.join(", ")}.
- INTERACTION MODEL: ${pt.interaction_model}.
- FORBIDDEN HALLUCINATIONS: ${pt.forbidden_hallucinations.join(", ")}.
CRITICAL: The scene must adapt to the product. NEVER alter the product's form factor to fit a scene.`);
            }
        }

        // --- PRODUCT FIDELITY (User Request: One-to-One Replica) ---
        if (hasMainRef) {
            segments.push(`[PRODUCT FIDELITY]:
- STRICT ADHERENCE REQUIRED.
- ZERO DEFORMATION TOLERANCE.
- The product in the output must be a ONE-TO-ONE PHOTOGRAPHY REPLICA of the reference.
- DO NOT "improve" the shape. DO NOT "stylize" the form.
- IF IT LOOKS DIFFERENT, IT IS WRONG.`);
        }

        // --- ANTI-HALLUCINATION: NO INTERNAL MECHANICS ---
        // PREVENT "Engineered" or "Safety" prompts from triggering cutaways/diagrams.
        segments.push(`[PHOTOGRAPHY RULE]:
- EXTERNAL TEXTURES ONLY.
- DO NOT SHOW INTERNAL MECHANICS.
- DO NOT CUT THE PRODUCT OPEN.
- NO CROSS-SECTIONS. NO PHANTOM VIEWS. NO X-RAY SPECS.
- This is a PHOTO of the OUTSIDE of the product.`);

        // --- PERSPECTIVE & INTEGRATION (Fix "Bad Photoshop" Look) ---
        segments.push(`[INTEGRATION RULE]:
- GROUND THE PRODUCT. IT MUST HAVE CONTACT SHADOWS.
- ALIGN PERSPECTIVE: The product perspective must match the scene horizon.
- LIGHTING MATCH: Global Illumination. Ray-traced shadows.
- NO "FLOATING" OBJECTS. NO "STICKER" LOOK.
- PHYSICAL PRESENCE: The object interacts with light and floor.`);



        // --- NEW: DESIGN INTENT LAYER (Architecture Upgrade) ---
        // If Design Intent is present, it drives the structure defined by the user.
        // CHECK: If mode is CATALOG, we IGNORE Design Intent (Editorial/Lifestyle rules)
        // because Main Image must be pure and standard.
        if (strategy.designIntent && strategy.mode !== 'CATALOG') {
            const di = strategy.designIntent;

            // 0. VISUAL ROLE (Psychological & Aesthetic Foundation)
            segments.push(`[VISUAL ROLE]: ${di.visualRole}`);
            segments.push(`[LAYOUT MODE]: ${di.layout} (Density: ${di.density})`);
            segments.push(`[COMPOSITION]: ${di.composition}`);

            // 1. PRIMARY LAYER (The Product)
            segments.push(`\n[LAYER 1: PRODUCT & HERO]:\n${di.layers.product}`);

            // 2. NARRATIVE LAYER (Context/Human)
            segments.push(`\n[LAYER 2: NARRATIVE & CONTEXT]:\n${di.layers.narrative}`);

            // 3. GRAPHIC LAYER (Icons/Badges/Overlays)
            // AQUA ENGINE: Blueprint Injection
            if (strategy.designIntent?.infographicArchetype) {
                const bp = strategy.designIntent;
                segments.push(`\n[INFOGRAPHIC BLUEPRINT - STRICT EXECUTION]:`);
                // BP is safe here because of the if check above
                segments.push(`- ARCHETYPE: ${bp.infographicArchetype?.replace(/_/g, " ")}`);
                segments.push(`- DECOR PACK: ${bp.decorPack?.replace(/_/g, " ")}`);
                segments.push(`- NOVELTY HOOK: ${bp.noveltyHook?.replace(/_/g, " ")}`);

                if (bp.compositionMap) {
                    segments.push(`- COMPOSITION MAP:`);
                    segments.push(`  * Product: ${bp.compositionMap.productZone}`);
                    segments.push(`  * Headline: ${bp.compositionMap.headlineZone}`);
                    segments.push(`  * Bullets: ${bp.compositionMap.bulletZone}`);
                }
            }

            segments.push(`\n[LAYER 3: GRAPHIC OVERLAYS]:\n- STYLE: ${di.illustrationStyle}`);
            di.layers.graphic.forEach(g => segments.push(`- ELEMENT: ${g}`));
            di.requiredBadges.forEach(b => segments.push(`- BADGE: ${b}`));

            // 4. TYPOGRAPHY LAYER (Hierarchy)
            segments.push(`\n[LAYER 4: TYPOGRAPHY]:\n${di.layers.typography}`);

            // NEW: TEXT CONTENT INJECTION (Infographic/Editorial Logic)
            // Passes raw overlay options to generate specific bullet instructions
            segments.push(this.getTextInstruction(di.overlayText, undefined, undefined, strategy.hasTypographyReference));

            // V4 COMPETITOR BEAT: Design Tokens Injection
            if (di.designTokens) {
                segments.push(`\n[V4 DESIGN TOKENS]:`);
                segments.push(`- ICON MOTIF: ${di.designTokens.icon_suggestion}`);
                segments.push(`- ILLUSTRATION STYLE: ${di.designTokens.illustration_motif}`);
                segments.push(`- LAYOUT INTENT: ${di.designTokens.layout_hint}`);
                if (di.designTokens.badge_option) segments.push(`- TRUST BADGE: ${di.designTokens.badge_option}`);
            }

            // 5. RESTRAINT & EDITORIAL OVERRIDES
            segments.push(this.getRestraintInstructions(di.restraintLevel));

            // 6. V10 MODULAR DESIGN SYSTEM (CRITICAL UPGRADE)
            // This enforces Shapes, Containers, and Depth to prevent "Flat" look.
            segments.push(`\n[V10 MODULAR SYSTEM - CRITICAL]:`);

            // SHAPE LANGUAGE
            if (di.shapeLanguage === 'ORGANIC_BLOBS') {
                segments.push(`- SHAPE LANGUAGE: ORGANIC & FLUID. Use soft, non-geometric blobs to frame content. No hard rectangles.`);
            } else if (di.shapeLanguage === 'GEO_FRAMES') {
                segments.push(`- SHAPE LANGUAGE: TECHNICAL FRAMES. Use thin, precise lines and corner brackets. Reference HUD interfaces.`);
            } else {
                segments.push(`- SHAPE LANGUAGE: MODULAR CARDS. Use rounded-rect containers with consistent corner radius.`);
            }

            // CONTAINER STYLE
            if (di.containerStyle === 'GLASS_CARD') {
                segments.push(`- VISUAL CONTAINER: GLASSMORPHISM. Background elements must be subtle, frosted glass cards with soft blur.`);
            } else if (di.containerStyle === 'SOLID_BLOCK') {
                segments.push(`- VISUAL CONTAINER: SOLID BLOCKS. High contrast, opaque panels behind text.`);
            } else {
                segments.push(`- VISUAL CONTAINER: SOFT PILL BADGES. Micro-containers for text elements.`);
            }

            // DEPTH STYLE
            if (di.depthStyle === 'HARD_SHADOW') {
                segments.push(`- DEPTH CUE: HARD DIRECTIONAL SHADOWS. Create strong foreground/background separation.`);
            } else if (di.depthStyle === 'SOFT_GLOW') {
                segments.push(`- DEPTH CUE: COSMETIC GLOW. Ambient occlusion and soft backlighting behind the product.`);
            } else {
                segments.push(`- DEPTH CUE: LAYERED VIGNETTE. Darken corners to pull focus to center. Interactive depth of field.`);
            }

            // FAIL CONDITIONS (STRICT)
            segments.push(`\n[FAIL CONDITIONS - AUTOMATIC REJECTION]:`);
            segments.push(`1. IF TEXT FLOATS ON BACKGROUND WITHOUT A CARD/CONTAINER -> FAIL.`);
            segments.push(`2. IF ICONS ARE PLACED DIRECTLY ON THE PHOTO WITHOUT A BADGE -> FAIL.`);
            segments.push(`3. IF THE IMAGE LOOKS FLAT OR 2D -> FAIL.`);
            segments.push(`4. IF TYPOGRAPHY IS HARD TO READ AGAINST BACKGROUND -> FAIL.`);

        } else if (strategy.mode !== 'CATALOG' && !strategy.layerConfig) {
            // FALLBACK: Role-Based Core Directive (Psychological Foundation)
            // Only apply if NOT Catalog and NOT utilizing Modular Engine
            const roleInstruction = this.getRoleInstruction(strategy.role);
            segments.push(roleInstruction);
        }

        // --- COMMON CONSTRAINTS (Apply to both paths) ---

        // 2. Vision-First Style Injection (if available) - OVERRIDES defaults
        if (strategy.styleDescription) {
            segments.push(`\nVISUAL STYLE SYSTEM (STRICT):`);
            segments.push(`- LIGHTING: ${strategy.styleDescription.lighting_profile}`);
            segments.push(`- PALETTE: ${strategy.styleDescription.color_palette}`);
            segments.push(`- TEXTURE: ${strategy.styleDescription.material_texture}`);
            segments.push(`- COMPOSITION: ${strategy.styleDescription.composition_vibe}`);
        } else if (strategy.activeReferences.some(r => r.type === 'BRAND_STYLE') && strategy.mode !== 'CATALOG') {
            // ONLY apply strict brand style adherence if NOT in Catalog mode.
            // Catalog mode must prioritize the White Background/Product Only rule over Brand Style layout.
            segments.push("STYLE: Strictly adhere to the uploaded Brand Style Reference image.");
        }

        // 3. Render Mode and Dynamic Constraints
        const hasBrandStyle = strategy.activeReferences.some(r => r.type === 'BRAND_STYLE');
        const modeInstruction = this.getModeInstruction(strategy.mode, hasBrandStyle, strategy.productName || "Product", strategy.styleDescription);
        segments.push(`\n[RENDER MODE]: ${modeInstruction}`);

        const dynamicNegativeConstraints = this.getGeometryProtection(hasMainRef, hasBrandStyle, strategy.hasTypographyReference);
        segments.push(dynamicNegativeConstraints);

        // 5. Reference Constraints (The Anchors)
        const referenceConstraints = this.getReferenceConstraints(strategy.activeReferences);
        segments.push(referenceConstraints);

        // 5.5 Scale Rules (Explicit)
        const hasScaleRef = strategy.activeReferences.some(r => r.type === 'SCALE_REFERENCE');
        segments.push(this.getScaleInstructions(hasScaleRef));

        // 5.5.1 Camera Angle Rules (Explicit)
        const hasAngleRef = strategy.activeReferences.some(r => r.type === 'CAMERA_ANGLE');
        segments.push(this.getCameraAngleInstructions(hasAngleRef));

        // 5.6 Character Consistency (Explicit)
        const charRefs = strategy.activeReferences.filter(r => r.type === 'CHARACTER_REFERENCE');
        if (charRefs.length > 0) {
            let charSegment = `[CHARACTER CONSISTENCY & MULTI-CHARACTER CASTING]:
- We have ${charRefs.length} character reference image(s) attached.
- You MUST match the face, identity, age, gender, ethnicity, and hair style for each character using the corresponding image.`;

            charRefs.forEach((ref, idx) => {
                const charLabel = ref.label || `Character ${idx + 1}`;
                charSegment += `\n- Character "${charLabel}": Map to the respective character reference image. Wherever "${charLabel}" (or dentist/doctor/patient synonyms) is mentioned in the prompt, you MUST render them looking exactly like this character reference image.`;
            });

            charSegment += `\n\n[IDENTITY LOCK RULES]:
- DO NOT mix up the characters. Match each mentioned person to their respective reference.
- DO NOT apply the patient's face to the doctor, and do not apply the doctor's face to the patient.
- DO NOT CHANGE ETHNICITY.
- DO NOT CHANGE AGE.
- DO NOT CHANGE GENDER.
- DO NOT CHANGE HAIR COLOR.
- NO RANDOM PEOPLE. NO "AVERAGE" FACES.`;
            
            segments.push(charSegment);
        }

        // 5.7 Subject/Macro Consistency (Explicit - Image 3 Slot)
        const hasMacroRef = strategy.activeReferences.some(r => r.type === 'DETAIL_MACRO');
        if (hasMacroRef) {
            segments.push(`[SUBJECT LIKENESS & MACRO DETAIL - STRICT]:
- A 'DETAIL_MACRO' image is attached.
- This is the SOURCE OF TRUTH for the "Likeness" of the main organic subject (e.g., Dog, Cat, Person, or specific texture) if requested in the prompt.
- DO NOT generate a generic or average version of the subject! You MUST extract the exact fur color, breed, pattern, or physical markers from this reference.
- ZERO LAYOUT EXTRACTION: DO NOT copy the spatial composition, setting, or background of the 'DETAIL_MACRO' image.
- CRITICAL: Do NOT attempt to merge the 'PRODUCT_GEOMETRY' and the 'DETAIL_MACRO' into a single object! They are separate entities in the same scene.`);
        }

        // --- NEW: ICONOGRAPHY ENGINE (User Request: 100% Custom) ---
        // Guide the "CUSTOM VECTOR ICON" instructions generated by DesignDirector
        // HOISTED: Moved up to prioritize Literal Translation over Art Direction
        segments.push(`[ICONOGRAPHY RULES - STRICT SEMANTIC TRANSLATION]:
- NO GENERIC ICONS. NO ABSTRACT SYMBOLS. NO DECORATIVE FLUFF.
- RULE: "VISUAL PUNS ONLY". The icon must be a literal drawing of the concept.
- IF TEXT SAYS "Anti-Slip", DRAW A HAND GRIPPING A SURFACE. (DO NOT DRAW A STAR).
- IF TEXT SAYS "Chemical Free", DRAW A MOLECULE WITH A CROSS-OUT. (DO NOT DRAW A SHIELD).
- IF TEXT SAYS "Durable", DRAW A DIAMOND OR A ROCK. (DO NOT DRAW A CHECKMARK).
- IF TEXT SAYS "Glass Purity", DRAW A SPARKING GLASS PANE. (DO NOT DRAW A DOT).
- REJECTED SYMBOLS: Shield, Star, Checkmark, Dot, Circle, Cloud, Leaf (unless text says Eco).
- The icon must tell the story WITHOUT words.
- STYLE: Clean, Minimalist Vector Line Art inside the container.
- CONTAINER: Soft, rounded, frosted glass pill.`);

        // 8. Global Art Direction & BRAND SAFETY (Hard Bans)
        const artDirection = this.getGlobalArtDirection();
        segments.push(artDirection);



        // --- RECALL: CHARACTER CONSISTENCY (End-of-Prompt Boost) ---
        if (charRefs.length > 0) {
            segments.push(`[FINAL REMINDER]:
- RE-CHECK THE CHARACTER REFERENCES.
- The persons in the image MUST be the ones from the character reference images.
- IF IT IS THE WRONG PERSON OR FACES ARE MIXED UP, THE IMAGE FAILED.`);
        }

        // --- RECALL: PRODUCT FIDELITY (End-of-Prompt Boost) ---
        if (hasMainRef) {
            segments.push(`[FINAL VISUAL CHECK]:
- LOOK AT THE 'PRODUCT_GEOMETRY' IMAGE AGAIN.
- The output object must be an EXACT MATCH to the reference object.
- If you changed the shape, the logo, or the details: REVERT IT.
- FIDELITY IS MORE IMPORTANT THAN AESTHETICS.`);
        }

        // FINAL HUMAN DESIGNER INSTRUCTION
        segments.push(`\n[FINAL INSTRUCTION]: DESIGN LIKE A PREMIUM BRAND. Show ONE thing exceptional well. Focus on Confidence and Whitespace.`);

        // --- HIGH CTR OPTIMIZATION (User Request V2) ---
        if (strategy.role === 'HIGH_CTR') {
            segments.push(this.getHighCTROptimization());
        }

        // --- MANDATORY TEXT OVERRIDE (Anti-Drop Protection) ---
        if (strategy.designIntent?.overlayText?.headline) {
            segments.push(`\n[CRITICAL OVERRIDE - MANDATORY TEXT]:
1. YOU MUST RENDER THE EXACT TEXT "${strategy.designIntent.overlayText.headline}" BOLDLY IN THE IMAGE.
2. DO NOT SKIP THE TEXT. TEXT RENDER IS REQUIRED FOR THIS JOB.
3. IF YOU FAIL TO RENDER THE TEXT, THE IMAGE IS REJECTED.`);
        }

        // --- FINAL SAFETY CHECK (The "Sandwich" Strategy) ---
        // Re-state the most critical rules at the very end to prevent context drift
        if (hasMainRef) {
            segments.push(PromptComposer.getFinalSafetyCheck());
        }

        return segments.join("\n\n");
    }

    private static getRoleInstruction(role: string): string {
        switch (role) {
            case 'DESIRE_AMPLIFIER':
                return "ROLE: High-End Lifestyle Photography. GOAL: Evoke immediate desire and aspiration. LIGHTING: Golden hour, cinematic, warm and inviting. VIBE: Premium, effortless, euphoric.";
            case 'CAPABILITY_PROOF':
                return "ROLE: Technical Performance Photography. GOAL: Prove core capability without words. FOCUS: Action shot, frozen motion, or high-definition macro of the mechanism. VIBE: Sharp, powerful, competent.";
            case 'VERSATILITY_EXPANDER':
                return "ROLE: Contextual Catalog Photography. GOAL: Show adaptability and multiple use-cases. COMPOSITION: Split-screen consideration or wide environmental shot showing utility in a busy, authentic setting.";
            case 'EASE_SIGNAL':
                return "ROLE: Minimalist Product Photography. GOAL: Communicate simplicity and user-friendliness. COMPOSITION: Uncluttered, zen-like, frictionless. Hands interacting gently with the product.";
            case 'TRUST_ANCHOR':
                return "ROLE: Industrial Design Photography. GOAL: Project durability, safety, and reliability. MATERIALITY: Emphasize texture, weight, and build quality. LIGHTING: Studio neutral, high contrast on materials.";
            case 'LIFESTYLE_VALIDATION':
                return "ROLE: Social/Authentic Lifestyle. GOAL: Validate belonging and normalcy. SCENE: Real people, real homes, candid style. Not staged. Warm, trusting atmosphere.";
            default:
                return "ROLE: Commercial Product Photography. GOAL: Clean, high-fidelity representation.";
        }
    }

    private static getCompositionGuidance(role: string): string {
        // Simplified logic for brevity, mapping new roles to existing composition logic logic where possible or new logic
        switch (role) {
            case 'DESIRE_AMPLIFIER':
                return "COMPOSITION: Aspiratonal framing. Product hero in a perfect moment. Low angle or wide aperture.";
            case 'CAPABILITY_PROOF':
                return "COMPOSITION: Action-oriented or Macro. Focus on the mechanism of action. Sharp details.";
            case 'VERSATILITY_EXPANDER':
                return "COMPOSITION: Environmental context is key. Show the product 'in use' in a busy scene.";
            case 'EASE_SIGNAL':
                return "COMPOSITION: Clean, high negative space. Zen-like. Product + 1 human element (hand) max.";
            case 'TRUST_ANCHOR':
                return "COMPOSITION: Solid, weighted framing. Center-weighted or symmetry to convey stability.";
            case 'LIFESTYLE_VALIDATION':
                return "COMPOSITION: Candid, not staged. 'Over the shoulder' or 'in the moment' framing.";
            default:
                return "COMPOSITION: Balanced commercial framing. Rule of thirds.";
        }
    }

    private static getModeInstruction(mode: 'CATALOG' | 'LIFESTYLE', hasBrandStyle: boolean, productName: string, styleDescription?: { lighting_profile: string; color_palette: string; material_texture: string; composition_vibe: string; }): string {
        if (mode === 'CATALOG') {
            return `AMAZON MAIN IMAGE MODE (Primary Listing Photo).
[PRIMARY GOAL]: MAXIMUM CLICK-THROUGH RATE.
[BACKGROUND]: NON-NEGOTIABLE PURE WHITE (#FFFFFF) BACKGROUND. No shadows, no props, no gradient.
[COMPOSITION]: PRODUCT MUST FILL 90-95% OF THE FRAME. DOMINANT BUT NOT CROPPED.
[GEOMETRY RULE]: RESPECT THE CORNERS. IF SQUARED, KEEP SQUARED. FIND THE BOUNDING BOX.
[SAFETY MARGIN]: ENSURE ALL EDGES AND CORNERS ARE FULLY VISIBLE. DO NOT CUT OFF THE PRODUCT.
[TEXT RULE]: ABSOLUTELY NO TEXT, NO BADGES, NO LOGOS. Pure product geometry only.
[CONTEXT STRIPPING]: If the reference image has a background, REMOVE IT COMPLETELY.`;
        } else {
            // LIFESTYLE MODE
            let instruction = `LIFESTYLE MODE. Context: "${productName}".`;

            if (hasBrandStyle || styleDescription) {
                instruction += `\n[STYLE MERGE STRATEGY - CRITICAL]:
- AESTHETIC SOURCE ONLY: Use the 'BRAND_STYLE' image strictly for its Color Palette, Graphic Textures, Lighting Vibe, and Atmospheric Mood.
- AUTOMATIC COLOR MATCH: You MUST extract the exact primary and secondary color palette from the 'BRAND_STYLE' reference and apply it to the final image (background, lighting, and typography).
- ZERO LAYOUT EXTRACTION: DO NOT copy the spatial composition, framing, or object placement from the 'BRAND_STYLE' image.
- ZERO POSE EXTRACTION: Do NOT position the "${productName}" (or subjects like pets/people) in the same pose or location as the human/object in the 'BRAND_STYLE' reference.
- INDEPENDENT COMPOSITION: Invent a completely NEW layout suitable for a ${productName} commercial, painting it with the colors and vibe from the style reference.
- FORMAT PERMISSION: If the 'BRAND_STYLE' is highly graphic (like a poster or ad), YOU MUST MAKE THE Output look like a graphic poster/ad, even if the user didn't request text! Do not default to boring realism if the style reference is stylized!
- IGNORE HUMAN SUBJECTS: If the 'BRAND_STYLE' image features a specific person, completely ignore their identity and pose.
- TEXT OVERLAY: If text instructions are provided, YOU MUST render them using the typographic vibe and colors of the 'BRAND_STYLE'.`;
            } else {
                instruction += `\n[SCENE CONSTRUCTION]: Reconstruct a real-world environment appropriate for "${productName}".`;
            }
            return instruction;
        }
    }

    private static getGeometryProtection(hasMainRef: boolean, hasBrandStyle: boolean, hasTypographyRef?: boolean): string {
        if (!hasMainRef) return "";

        let constraints = `[GEOMETRY PROTECTION - ALWAYS ON]:
- The 'PRODUCT_GEOMETRY' image is the ONLY source for the object's shape.
- DO NOT CHANGE THE SHAPE. DO NOT ROUND CORNERS. DO NOT "SOFTEN" EDGES.
- PRESERVE COMPONENT DETAILS: If the product has blades, teeth, or specific mechanical parts, THEY MUST BE IDENTICAL to the reference.
- MATERIALITY LOCK: Respect the material (Metal, Plastic, Fur) shown in the reference.
- EXCEPTION: You MAY modify the INTERNAL CONTENTS (liquid, ice, food) if the prompt requests it.`;

        if (hasBrandStyle) {
            constraints += `\n[STYLE ISOLATION - STRICT]:
- ANALYZE the Brand Style Reference for Color, Lighting, and Vibe ONLY.
- CRITICAL: DO NOT COPY SHAPES OR OBJECTS from the Brand Style Reference.
- IGNORE THE GEOMETRY IN THE STYLE REFERENCE.
- IF THE STYLE REFERENCE SHOWS A ROUND OBJECT, DO NOT MAKE THE PRODUCT ROUND.
- IF THE STYLE REFERENCE SHOWS A DIFFERENT PRODUCT, IGNORE IT COMPLETELY.
- YOUR SUBJECT IS THE 'PRODUCT_GEOMETRY' IMAGE. THE STYLE REFERENCE IS JUST A BACKGROUND/VIBE.`;
        }

        if (hasTypographyRef) {
            constraints += `\n- IGNORE text content in 'BRAND_STYLE' reference.`;
        }

        return constraints;
    }

    private static getReferenceConstraints(references: ReferenceRule[]): string {
        if (references.length === 0) return "";
        let constraints = "\n[REFERENCE CONSTRAINTS]:";
        references.forEach(r => {
            let label = `REFERENCE IMAGE: ${r.type}`;
            if (r.type === 'PRODUCT_GEOMETRY') label = "PRIMARY SUBJECT - GEOMETRY SOURCE OF TRUTH";
            else if (r.type === 'BRAND_STYLE') label = "STYLE REFERENCE - VIBE/COLOR ONLY";
            else if (r.type === 'CHARACTER_REFERENCE') label = "CHARACTER REFERENCE - IDENTITY LOCK";
            else if (r.type === 'DETAIL_MACRO') label = "SUBJECT LIKENESS - TEXTURE AND MACRO SOURCE";

            constraints += `\n- USE REFERENCE (${r.strength * 100}% strength): ${r.type}. (See attachment labeled [${label}])`;
        });
        return constraints;
    }

    // MOVED: Scale Logic extracted to avoid scope errors
    private static getScaleInstructions(hasScaleRef: boolean): string {
        if (!hasScaleRef) return "";
        return `
[SCALE & GEOMETRY RULES (PRIORITY)]:
- STRICTLY ADHERE to the Size and Proportions of the 'SCALE_REFERENCE' image.
- The product's size relative to hands/bodies/environment must match the reference 100%.
- DO NOT hallucinate arbitrary sizes. Real-world physics apply.`;
    }

    private static getCameraAngleInstructions(hasAngleRef: boolean): string {
        if (!hasAngleRef) return "";
        return `
[CAMERA ANGLE & PERSPECTIVE (STRICT)]:
- A 'CAMERA_ANGLE' reference image is attached.
- YOU MUST MATCH THE EXACT ANGLE OF THE PRODUCT IN THIS IMAGE.
- Copy the Rotation, Pitch, and Yaw.
- If the reference shows a 3/4 view, GENERATE A 3/4 VIEW.
- If the reference shows a Side Profile, GENERATE A SIDE PROFILE.
- IGNORE the angle in the 'PRODUCT_GEOMETRY' image if it conflicts. The 'CAMERA_ANGLE' reference overrides it for perspective.`;
    }

    private static getGlobalArtDirection(): string {
        return `[ART DIRECTION RULES (ALWAYS ON)]:
- Establish a clear visual hierarchy (one hero, others secondary).
- Avoid perfectly even spacing (no AI grid look).
- Use controlled depth of field.
- Avoid perfectly even spacing (no AI grid look).
- Use controlled depth of field.
- Camera angle must feel intentional, editorial, and premium.
- PERSONA: SENIOR BRAND DESIGNER (Top 1% Talent).
- MANTRA: "Confidence comes from Restraint."
- NO CLUTTER. NO FILLER. EVERY PIXEL MUST EARN ITS PLACE.

[HARD NEGATIVE PROMPT (STRICTLY FORBIDDEN)]:
- NO AUTHORIZED BRANDING OTHER THAN THE MAIN PRODUCT.
- ABSOLUTELY NO COMPETITOR LOGOS.
- NO lables, tags, stickers.
- NO low-res textures.
- NO ILLUSTRATIONS. NO CGI. NO 3D RENDERS. NO VECTORS.
- NO CROSS-SECTIONS. NO SCHEMATICS. NO DIAGRAMS.
- NO CARTOONS. NO PAINTINGS.
- NO BAD ANATOMY. NO SEVERED LIMBS. NO FLOATING HANDS. NO CUT-OFF FINGERS.
- NO DISFIGURED BODIES. KEEP HUMAN ANATOMY PERFECT.
- [LAYOUT BAN]: NO PICTURE-IN-PICTURE. NO CIRCULAR INSERTS. NO BUBBLES.
- NO COLLAGE. NO SPLIT SCREEN. NO FLOATING ZOOM-INS.
- SINGLE COHESIVE SCENE ONLY.`;
    }

    private static getTextInstruction(overlay?: VisualOverlayText, fonts?: { heading: string, secondary: string }, mode?: 'CATALOG' | 'LIFESTYLE', hasTypographyReference?: boolean): string {
        if (mode === 'CATALOG') return "[TEXT RULE]: NO TEXT overlay allowed in Catalog Mode.";

        if (!overlay) return "[TEXT GOVERNANCE]: NO numeric pricing, NO tags, NO stickers. Editorial style only.";

        const parts = [];
        parts.push(`[TEXT OVERLAY INSTRUCTION]:`);

        // HEADLINE
        if (overlay.headline) {
            parts.push(`- RENDER TEXT: "${overlay.headline}"`);
            parts.push(`- LOCATION: Defined by layout (avoid covering product).`);

            if (hasTypographyReference) {
                parts.push(`- STYLE: [STRICT MIMICRY]: Use the EXACT font style, weight, and kerning from the 'TYPOGRAPHY' reference image.`);
                parts.push(`- COLOR: Match the text color from the 'TYPOGRAPHY' reference.`);
            } else {
                parts.push(`- STYLE: Clean sans-serif, High Contrast, Amazon Readable.`);
            }
        }

        // SUBHEADLINE
        if (overlay.subheading) {
            parts.push(`- RENDER SUBTEXT: "${overlay.subheading}"`);
            parts.push(`- STYLE: Smaller, secondary hierarchy.`);
        }

        // BULLETS (Cleaned up for V2.1)
        if (overlay.callouts && overlay.callouts.length > 0) {
            const limitedCallouts = overlay.callouts.slice(0, 3); // Max 3
            parts.push(`\n[ADDITIONAL TEXT ELEMENTS]:`);
            limitedCallouts.forEach(c => {
                // Truncate to 7 words max
                const words = c.split(' ');
                const compressed = words.length > 7 ? words.slice(0, 7).join(' ') + "..." : c;
                parts.push(`- CALLOUT: "${compressed}" (Optional icon)`);
            });
        }

        parts.push(`\n[TEXT RULES (STRICT)]:`);
        parts.push(`- NO decorative fonts.`);
        parts.push(`- NEVER allow text to overlap product.`);
        parts.push(`- NEVER crop product.`);
        parts.push(`- NEVER distort product.`);
        parts.push(`- NEVER add fictional elements.`);

        return parts.join("\n");
    }
    private static getRestraintInstructions(level: DesignRestraintLevel): string {
        const base = `\n[DESIGN RESTRAINT: ${level} MODE]\n`;

        if (level === 'MINIMAL') {
            return base + `- COMPOSITION: Maximum Negative Space. Zero Clutter. 1 Focal Point only.\n- TEXT: Headline Only. No bullets.\n- GRAPHICS: None allowed except 1 subtle brand mark.`;
        }
        if (level === 'EDITORIAL') {
            return base + `- COMPOSITION: "Cinematic Editorial". Asymmetrical balance. Dramatic lighting.
- ATMOSPHERE: High-End Fashion Magazine (Vogue/GQ style).
- LIGHTING: Soft, volumetric, or golden hour. No harsh studio flash.
- ANCHORS: Use thin lines or soft typographic alignment instead of boxes.
- TEXT: Restrained. 1 Headline + Max 2 sub-points.
- ICONS: Small, single-color, functional only.`;
        }
        // Infographic
        return base + `- COMPOSITION: Structured Grid. Clear Information Hierarchy.\n- CLARITY: Every element must earn its place. No decoration.`;
    }

    private static getFinalSafetyCheck(): string {
        return `[CRITICAL OVERRIDE - FINAL GEOMETRY LOCK - DO NOT IGNORE]:
1. THE SHAPE AND FORM OF THE PRODUCT IN THE 'PRODUCT_GEOMETRY' IMAGE CANNOT BE ALTERED UNDER ANY CIRCUMSTANCES.
2. Even if the text prompt describes a "different shape" or "different style", YOU MUST KEEP the shape exactly as shown in the reference image.
3. THE IMAGE OVERRIDES ALL TEXT DESCRIPTIONS REGARDING PHYSICAL SHAPE.
4. DO NOT change the thickness, curvature, component count, or mechanics of the original object.
5. You are authorizing a PHOTOGRAPH, not a REDESIGN.
6. A single hallucinated detail or shape change = FAILED GENERATION.`;
    }

    private static getHighCTROptimization(): string {
        return `[HIGH CTR SCROLL OPTIMIZATION - STRICT MODE]:
(The following rules OVERRIDE all default composition logic)

1. [CRITICAL PRODUCT LOCK]:
- The product geometry must remain IDENTICAL to the reference.
- No blade count changes. No neck curvature changes.
- No perspective exaggeration.
- Only uniform scaling, repositioning, lighting, and shadow adjustments allowed.

2. [STRUCTURE - CLICKBAIT PROTOCOL]:
- KILL NEGATIVE WHITE SPACE: Product + Box must fill 95% of the frame.
- MARGINS: Extremely tight but compliant.
- ANCHOR: The Rake Head must be the visual anchor.
- POSITION: Shift rake slightly lower-right. Box slightly further back and left.
- CONTRAST: Engineer maximum contrast. Deepen steel midtones. Increase metallic edge highlights.

3. [LIGHTING - STUDIO POWER]:
- Directional studio lighting from UPPER-LEFT.
- Create depth separation. Avoid flat lighting.
- Increase ribbed handle micro-shadow detail.
- Maintain exact purple tone accuracy.

4. [PHYSICAL PRESENCE]:
- Add stronger grounded shadow beneath rake head.
- Add softer secondary shadow beneath box.
- Very subtle reflection under blade only.

5. [THUMBNAIL TEST]:
- Blade silhouette must be BOLD and READABLE at small size.
- Avoid busy box dominance.
- Product must POP against the white grid.`;
    }

    private static getShotInstruction(intent: import("./types").ShotIntent): string {
        switch (intent) {
            case 'HERO_SHOWCASE':
                return `[SHOT INTENT: STUDIO HERO].
- SUBJECT: Single Product.
- ANGLE: Eye-level or slight 3/4 hero angle.
- GOAL: Perfect clarity of form and label.`;
            case 'IN_HAND_SCALE':
                return `[SHOT INTENT: IN-HAND SCALE].
- SUBJECT: Product held by a human hand.
- POSE: Natural grip showing use or size.
- CASTING: Hand must be manicured, clean, anonymous.`;
            case 'LIFESTYLE_CONTEXT':
                return `[SHOT INTENT: ENVIRONMENTAL CONTEXT].
- SUBJECT: Product placed in its natural habitat (e.g. kitchen counter, bathroom shelf).
- DEPTH: Product in sharp focus, background blurred (f/2.8).`;
            case 'ACTION_DEMO':
                return `[SHOT INTENT: ACTION FREEZE].
- SUBJECT: Product in motion (pouring, spraying, moving).
- SHUTTER: High speed freeze frame. No motion blur on the product itself.`;
            case 'TEXTURE_MACRO':
                return `[SHOT INTENT: MACRO DETAIL].
- SUBJECT: Extreme close-up of a specific feature (bristles, texture, button).
- LIGHTING: Raking light to emphasize surface topography.`;
            case 'PACKAGING_UNBOXING':
                return `[SHOT INTENT: UNBOXING EXPERIENCE].
- SUBJECT: Product + Packaging Box.
- ARRANGEMENT: Product standing next to or slightly in front of its box.
- ANGLE: 45-degree isometric look.`;
            default:
                return `[SHOT INTENT: STANDARD HERO].`;
        }
    }
}
