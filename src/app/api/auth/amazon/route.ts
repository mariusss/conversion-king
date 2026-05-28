import { NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

export async function POST(request: Request) {
    try {
        console.log(`🚀 Starting Amazon Login Session...`);

        const scriptPath = "/Users/mariusserban/.gemini/antigravity/scratch/amazon_local_scraper/login_amazon.py";

        // Spawn python process
        const pythonProcess = spawn('python3', [scriptPath], {
            detached: true,
            stdio: 'ignore',
            cwd: path.dirname(scriptPath)
        });

        pythonProcess.unref();

        return NextResponse.json({ success: true, message: `Login browser opened.` });

    } catch (error) {
        console.error('Login launch error:', error);
        return NextResponse.json({ error: 'Failed to launch login' }, { status: 500 });
    }
}
