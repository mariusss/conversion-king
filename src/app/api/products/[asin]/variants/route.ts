import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';

interface Variant {
    id: string;
    name: string;
    attributes: Record<string, string>;
    isDefault: boolean;
    createdAt: string;
}

interface VariantsData {
    variants: Variant[];
    activeVariant: string;
}

function getVariantsPath(asin: string): string {
    return path.join(process.cwd(), 'public', 'generated', asin, 'variants.json');
}

function loadVariants(asin: string): VariantsData {
    const variantsPath = getVariantsPath(asin);

    if (!fs.existsSync(variantsPath)) {
        // Create default variant
        const defaultVariant: VariantsData = {
            variants: [{
                id: 'default',
                name: 'Original',
                attributes: {},
                isDefault: true,
                createdAt: new Date().toISOString()
            }],
            activeVariant: 'default'
        };

        const dir = path.dirname(variantsPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFileSync(variantsPath, JSON.stringify(defaultVariant, null, 2));
        return defaultVariant;
    }

    return JSON.parse(fs.readFileSync(variantsPath, 'utf-8'));
}

function saveVariants(asin: string, data: VariantsData): void {
    const variantsPath = getVariantsPath(asin);
    fs.writeFileSync(variantsPath, JSON.stringify(data, null, 2));
}

// GET /api/products/[asin]/variants - List all variants
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    try {
        const { asin } = await params;
        const data = loadVariants(asin);

        return NextResponse.json(data);
    } catch (error: any) {
        console.error('Error loading variants:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// POST /api/products/[asin]/variants - Create new variant
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    try {
        const { asin } = await params;
        const body = await req.json();
        const { name, attributes } = body;

        if (!name) {
            return NextResponse.json({ error: 'Variant name is required' }, { status: 400 });
        }

        const data = loadVariants(asin);

        // Generate unique ID
        const id = `v-${Date.now()}-${Math.random().toString(36).substring(7)}`;

        const newVariant: Variant = {
            id,
            name,
            attributes: attributes || {},
            isDefault: false,
            createdAt: new Date().toISOString()
        };

        data.variants.push(newVariant);
        saveVariants(asin, data);

        return NextResponse.json({
            success: true,
            variant: newVariant
        });
    } catch (error: any) {
        console.error('Error creating variant:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// PUT /api/products/[asin]/variants - Update active variant
export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    try {
        const { asin } = await params;
        const body = await req.json();
        const { variantId } = body;

        if (!variantId) {
            return NextResponse.json({ error: 'variantId is required' }, { status: 400 });
        }

        const data = loadVariants(asin);

        // Verify variant exists
        const variant = data.variants.find(v => v.id === variantId);
        if (!variant) {
            return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
        }

        data.activeVariant = variantId;
        saveVariants(asin, data);

        return NextResponse.json({
            success: true,
            activeVariant: variantId
        });
    } catch (error: any) {
        console.error('Error updating active variant:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// DELETE /api/products/[asin]/variants - Delete a variant
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    try {
        const { asin } = await params;
        const body = await req.json();
        const { variantId } = body;

        if (!variantId) {
            return NextResponse.json({ error: 'variantId is required' }, { status: 400 });
        }

        const data = loadVariants(asin);
        const initialCount = data.variants.length;

        // Filter out the variant
        data.variants = data.variants.filter(v => v.id !== variantId);

        if (data.variants.length === initialCount) {
            return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
        }

        // If we deleted the active variant, reset to default (first one)
        if (data.activeVariant === variantId) {
            data.activeVariant = data.variants.length > 0 ? data.variants[0].id : '';
        }

        saveVariants(asin, data);

        return NextResponse.json({
            success: true,
            activeVariant: data.activeVariant
        });
    } catch (error: any) {
        console.error('Error deleting variant:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// PATCH /api/products/[asin]/variants - Update variant (Rename/Edit)
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    try {
        const { asin } = await params;
        const body = await req.json();
        const { variantId, name, attributes } = body;

        if (!variantId) {
            return NextResponse.json({ error: 'variantId is required' }, { status: 400 });
        }

        const data = loadVariants(asin);
        const variantIndex = data.variants.findIndex(v => v.id === variantId);

        if (variantIndex === -1) {
            return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
        }

        // Update fields if provided
        if (name) data.variants[variantIndex].name = name;
        if (attributes) data.variants[variantIndex].attributes = attributes;

        saveVariants(asin, data);

        return NextResponse.json({
            success: true,
            variant: data.variants[variantIndex]
        });
    } catch (error: any) {
        console.error('Error updating variant:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
