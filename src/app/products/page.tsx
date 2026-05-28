import { ProductCard } from '@/components/ProductCard';
import fs from 'fs';
import path from 'path';

interface Product {
    asin: string;
    title: string;
    thumbnail: string;
    variants: Array<{
        id: string;
        name: string;
        attributes: Record<string, string>;
    }>;
}

async function getProducts(): Promise<Product[]> {
    const generatedDir = path.join(process.cwd(), 'public', 'generated');

    if (!fs.existsSync(generatedDir)) {
        return [];
    }

    const asins = fs.readdirSync(generatedDir).filter(item => {
        const itemPath = path.join(generatedDir, item);
        return fs.statSync(itemPath).isDirectory();
    });

    const products = asins.map(asin => {
        // Load product data from shared_data (where scraper stores metadata)
        const sharedDataDir = '/Users/mariusserban/.gemini/antigravity/scratch/shared_data';
        const metaPath = path.join(sharedDataDir, `${asin}_meta.json`);
        const variantsPath = path.join(generatedDir, asin, 'variants.json');

        let title = `Product ${asin}`;
        let image = '';
        if (fs.existsSync(metaPath)) {
            try {
                const metaData = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
                title = metaData.title || title;
                image = metaData.image || '';
            } catch (e) {
                console.error(`Error reading meta for ${asin}:`, e);
            }
        }

        let variants = [{ id: 'default', name: 'Original', attributes: {} }];
        if (fs.existsSync(variantsPath)) {
            try {
                const variantsData = JSON.parse(fs.readFileSync(variantsPath, 'utf-8'));
                variants = variantsData.variants || variants;
            } catch (e) {
                console.error(`Error reading variants for ${asin}:`, e);
            }
        }

        // Use scraped image if available, otherwise search for generated images
        let thumbnail = image; // Use image from metadata first

        if (!thumbnail) {
            // Fallback: search in images/uploads directories
            const imagesDir = path.join(generatedDir, asin, 'images');
            const uploadsDir = path.join(generatedDir, asin, 'uploads');

            if (fs.existsSync(imagesDir)) {
                const images = fs.readdirSync(imagesDir).filter(f =>
                    f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg')
                );
                if (images.length > 0) {
                    thumbnail = `/generated/${asin}/images/${images[0]}`;
                }
            } else if (fs.existsSync(uploadsDir)) {
                const uploads = fs.readdirSync(uploadsDir).filter(f =>
                    f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg')
                );
                if (uploads.length > 0) {
                    thumbnail = `/generated/${asin}/uploads/${uploads[0]}`;
                }
            }
        }

        // Final fallback to prevent broken images
        if (!thumbnail) {
            thumbnail = 'https://via.placeholder.com/300x300?text=No+Image';
        }

        return {
            asin,
            title,
            thumbnail,
            variants
        };
    });

    return products;
}

export default async function ProductsPage() {
    const products = await getProducts();

    return (
        <div className="min-h-screen bg-[#f9fafb] p-8">
            <div className="max-w-7xl mx-auto">
                <h1 className="text-3xl font-bold text-gray-900 mb-8">Products</h1>

                {products.length === 0 ? (
                    <div className="text-center py-12">
                        <p className="text-gray-500">No products found. Add products to get started.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {products.map(product => (
                            <ProductCard key={product.asin} {...product} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
