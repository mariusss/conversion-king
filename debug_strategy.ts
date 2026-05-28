
import { getProductData } from './src/lib/data';

async function run() {
    console.log("Fetching data for B0D2GDLTXH...");
    const data = await getProductData('B0D2GDLTXH') as any;

    if (!data) {
        console.error("No data found!");
        return;
    }

    console.log("Strategy Data Structure:");
    console.log(JSON.stringify(data.strategy, null, 2));

    // Simulate Distribution Logic
    const index = 0; // Main Image
    const drivers = data.strategy.conversionDrivers || [];
    const insights = data.strategy.reviewInsights || [];

    console.log("\nDistributed Strategy (Index 0):");
    const distributed = {
        conversionDrivers: drivers.slice(0, 2),
        reviewInsights: insights.slice(0, 1)
    };
    console.log(JSON.stringify(distributed, null, 2));
}

run();
