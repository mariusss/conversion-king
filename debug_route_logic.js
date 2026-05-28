
const fs = require('fs');
const path = require('path');

const asin = "B09ZKFK4JD";
const sharedDir = "/Users/mariusserban/.gemini/antigravity/scratch/shared_data";
const metaPath = path.join(sharedDir, `${asin}_meta.json`);

console.log(`Reading from: ${metaPath}`);

try {
    if (fs.existsSync(metaPath)) {
        const fileContent = fs.readFileSync(metaPath, 'utf-8');
        const safeMeta = JSON.parse(fileContent);

        console.log("File exists and parsed.");
        console.log(`Title: ${safeMeta.title}`);
        console.log(`Total Reviews Scraped (Raw): ${safeMeta.total_reviews_scraped}`);

        const responseData = {
            totalReviews: safeMeta.total_reviews_scraped || 0,
            confidence: (safeMeta.total_reviews_scraped > 10) ? "High" : "Low",
            product_intelligence_keys: Object.keys(safeMeta.product_intelligence || {}),
            drivers_count: (safeMeta.product_intelligence?.conversion_drivers || []).length
        };

        console.log("Simulated API Response:", JSON.stringify(responseData, null, 2));
    } else {
        console.log("File does NOT exist.");
    }
} catch (e) {
    console.error("Error:", e);
}
