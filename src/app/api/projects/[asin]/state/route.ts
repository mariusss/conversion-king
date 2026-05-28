import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Define State Shape
interface WorkspaceState {
    references: {
        mainImage: string | null;
        visualStyleImage: string | null;
        angleImage: string | null;
        backImage: string | null;
        scaleImage: string | null;
        detailImage: string | null;
        textureImage: string | null;
        typographyImage: string | null;
    };
    fonts: {
        heading: string;
        secondary: string;
    };
    globalInstructions: string;
    lastUpdated: string;
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;

    // Path: public/generated/[asin]/workspace_state.json
    const statePath = path.join(process.cwd(), 'public', 'generated', asin, 'workspace_state.json');

    if (fs.existsSync(statePath)) {
        try {
            const data = fs.readFileSync(statePath, 'utf-8');
            return NextResponse.json(JSON.parse(data));
        } catch (e) {
            console.error("Error reading state:", e);
            return NextResponse.json({ error: "Corrupt state file" }, { status: 500 });
        }
    }

    // Return empty default state if not found
    return NextResponse.json({
        references: {},
        fonts: { heading: "Oswald", secondary: "Poppins" },
        globalInstructions: ""
    });
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ asin: string }> }
) {
    const { asin } = await params;

    try {
        const body = await req.json();
        const statePath = path.join(process.cwd(), 'public', 'generated', asin, 'workspace_state.json');

        // Ensure directory exists
        const dir = path.dirname(statePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const state: WorkspaceState = {
            ...body,
            lastUpdated: new Date().toISOString()
        };

        fs.writeFileSync(statePath, JSON.stringify(state, null, 2));

        return NextResponse.json({ success: true });
    } catch (e) {
        console.error("Error saving state:", e);
        return NextResponse.json({ error: "Failed to save state" }, { status: 500 });
    }
}
