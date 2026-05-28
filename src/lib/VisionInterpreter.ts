export interface StyleDescription {
    lighting_profile: string;
    color_palette: string;
    material_texture: string;
    composition_vibe: string;
    key_elements: string[];
}

export class VisionInterpreter {

    /**
     * Analyzes an image to extract a structured visual style description.
     * This "Visual Ground Truth" is then used to force the prompt to match reality.
     */
    static async describeStyle(base64Image: string): Promise<StyleDescription | null> {
        try {
            console.log("VisionInterpreter: Analyzing style reference...");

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
                            content: `You are an Expert Art Director. 
Your task: Analyze the provided image and extract its EXACT visual style into a JSON structure.
Be precise, descriptive, and poetic. This description will be used to RE-GENERATE this exact vibe.

OUTPUT FORMAT (JSON ONLY):
{
    "lighting_profile": "description of light (e.g., 'Soft diffused window light, warm golden hour')",
    "color_palette": "specific colors (e.g., 'Sage green, matte white, charcoal gray')",
    "material_texture": "surface details (e.g., 'Frosted borosilicate glass, brushed aluminum')",
    "composition_vibe": "mood (e.g., 'Minimalist luxury, spa-like serenity, high-end editorial')",
    "key_elements": ["List 3-5 key objects or features seen"]
}`
                        },
                        {
                            role: "user",
                            content: [
                                { type: "text", text: "Analyze this image style." },
                                {
                                    type: "image_url",
                                    image_url: {
                                        url: base64Image
                                    }
                                }
                            ]
                        }
                    ],
                    max_tokens: 500,
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) {
                console.error("VisionInterpreter: API Error", response.status, await response.text());
                return null;
            }

            const data = await response.json();
            const content = data.choices[0].message.content;

            console.log("VisionInterpreter: Analysis complete.", content.substring(0, 100));
            return JSON.parse(content) as StyleDescription;

        } catch (error) {
            console.error("VisionInterpreter: Failed to analyze image", error);
            return null;
        }
    }
}
