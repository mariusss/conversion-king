
const fs = require('fs');
const path = require('path');

const META_PATH = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data/B0D2GDLTXH_meta.json";

function debugData() {
    if (!fs.existsSync(META_PATH)) {
        console.error("Meta file not found:", META_PATH);
        return;
    }

    const metadata = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
    console.log("Metadata Loaded. Product Intelligence Keys:", Object.keys(metadata.product_intelligence || {}));

    if (metadata?.product_intelligence) {
        const pi = metadata.product_intelligence;

        // Extract Drivers
        if (pi.conversion_drivers) {
            console.log("\n--- Raw Drivers ---");
            pi.conversion_drivers.forEach((d, i) => {
                console.log(`Driver ${i}: Keys = ${Object.keys(d).join(', ')}`);
                console.log(`Visual Ideas: ${JSON.stringify(d.visual_implementation_ideas)}`);
                console.log(`Title: ${d.title}`);
                console.log(`Description: ${d.description}`);
            });
        }

        // Test Extraction Logic (mimicking data.ts)
        const strategy = {
            conversionDrivers: pi.conversion_drivers ? pi.conversion_drivers.map((d) => ({
                title: d.title,
                description: d.description,
                visual_implementation_ideas: d.visual_implementation_ideas || [],
                relevance_score: d.relevance_score
            })) : []
        };

        console.log("\n--- Extracted Strategy ---");
        console.log(JSON.stringify(strategy.conversionDrivers, null, 2));
    } else {
        console.error("No product_intelligence found!");
    }
}

debugData();
