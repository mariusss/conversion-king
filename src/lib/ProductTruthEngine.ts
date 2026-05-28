
import { ProductTruth } from "./types";

/**
 * THE PRODUCT TRUTH ENGINE
 * 
 * Responsibility:
 * Infer the non-negotiable physical reality of a product from its text description.
 * This establishes the "Physics Engine" for the image generation to prevent hallucinations.
 */
export class ProductTruthEngine {

    static async infer(productName: string, description: string): Promise<ProductTruth> {
        console.log(`[ProductTruthEngine] Inferring truth for: ${productName}`);

        try {
            const response = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: "gpt-4o",
                    messages: [
                        {
                            role: "system",
                            content: `You are a Lead Industrial Designer & Physics Engine.
Your goal is to infer the PHYSICAL TRUTH of a product based on its description.
You are defining the "Hitbox" and "Skeleton" of the object for a simulation.

RULES:
1. Identify the Form Factor (Cylinder, Box, Sphere, Amorphous, etc).
2. List FIXED components (Parts that never move/bend/change).
3. List MOVABLE components (Parts that can open, slide, rotate).
4. Define the INTERACTION MODEL (How a human hand touches it).
5. List FORBIDDEN HALLUCINATIONS (Things AI often gets wrong about this type of object).

OUTPUT JSON:
{
    "name": "Short canonical name",
    "form_factor": "Geometric description",
    "fixed_components": ["List of static parts"],
    "movable_components": ["List of interactive parts"],
    "interaction_model": "Action verb description",
    "forbidden_hallucinations": ["List of specific errors to avoid"]
}`
                        },
                        {
                            role: "user",
                            content: `Product: ${productName}\nDescription: ${description}`
                        }
                    ],
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) {
                console.error("[ProductTruthEngine] API Error", response.status);
                return this.getFallbackTruth(productName);
            }

            const data = await response.json();
            const truth = JSON.parse(data.choices[0].message.content) as ProductTruth;
            console.log("[ProductTruthEngine] Inferred:", truth.form_factor);
            return truth;

        } catch (e) {
            console.error("[ProductTruthEngine] Inference Failed:", e);
            return this.getFallbackTruth(productName);
        }
    }

    private static getFallbackTruth(name: string): ProductTruth {
        return {
            name: name,
            form_factor: "Standard Physical Object",
            fixed_components: ["Main Body"],
            movable_components: [],
            interaction_model: "Standard Handling",
            forbidden_hallucinations: ["Do not deform the object"]
        };
    }
}
