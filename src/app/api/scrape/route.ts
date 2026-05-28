import { NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

export async function POST(request: Request) {
    try {
        const { asin, url } = await request.json();

        if (url) {
            console.log(`🚀 Triggering URL scraping for: ${url}`);
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
                }
            });
            if (!res.ok) {
                return NextResponse.json({ error: `Failed to fetch URL. Status: ${res.status}` }, { status: 400 });
            }
            const html = await res.text();
            const cleanedText = html
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
                .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            return NextResponse.json({ success: true, text: cleanedText.slice(0, 15000) });
        }

        if (!asin) {
            return NextResponse.json({ error: 'ASIN or URL is required' }, { status: 400 });
        }

        console.log(`🚀 Triggering scraper for ${asin}...`);

        // Path to the python script
        // Path to the python script (The Orchestrator)
        const scriptPath = "/Users/mariusserban/.gemini/antigravity/scratch/amazon_scraper/analyze_product.py";

        // Spawn the python process in detached mode (Fire and Forget)
        // Spawn the python process with debug logging
        // We use 'fs' to open a log file descriptor
        const fs = require('fs');

        // RESET STATUS: Delete existing status file so UI starts from 0%
        const statusFile = `/Users/mariusserban/.gemini/antigravity/scratch/shared_data/${asin}_status.json`;
        if (fs.existsSync(statusFile)) {
            fs.unlinkSync(statusFile);
        }

        const out = fs.openSync('/Users/mariusserban/.gemini/antigravity/scratch/amazon_local_scraper/scraper_debug.log', 'a');
        const err = fs.openSync('/Users/mariusserban/.gemini/antigravity/scratch/amazon_local_scraper/scraper_error.log', 'a');

        const pythonProcess = spawn('python3', [scriptPath, asin], {
            detached: true,
            stdio: ['ignore', out, err], // Redirect stdout/stderr to files
            cwd: path.dirname(scriptPath)
        });

        // Unref the child process so the parent (Next.js server) doesn't wait for it
        pythonProcess.unref();

        return NextResponse.json({ success: true, message: `Scraping started for ${asin}` });

    } catch (error) {
        console.error('Scraper error:', error);
        return NextResponse.json({ error: 'Failed to run scraper' }, { status: 500 });
    }
}
