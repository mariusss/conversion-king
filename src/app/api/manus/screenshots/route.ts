import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

const execFilePromise = promisify(execFile);

function getYoutubeVideoId(url: string): string | null {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = req.nextUrl;
        const videoUrl = searchParams.get('videoUrl');

        if (!videoUrl) {
            return NextResponse.json({ error: 'Missing videoUrl parameter' }, { status: 400 });
        }

        const videoId = getYoutubeVideoId(videoUrl);
        if (!videoId) {
            return NextResponse.json({ error: 'Not a valid YouTube URL' }, { status: 400 });
        }

        // Define output paths
        const publicGeneratedDir = path.join(process.cwd(), 'public', 'generated');
        
        // Ensure public/generated directory exists
        if (!fs.existsSync(publicGeneratedDir)) {
            fs.mkdirSync(publicGeneratedDir, { recursive: true });
        }

        const filenameA = `screenshot_${videoId}_a.png`;
        const filenameB = `screenshot_${videoId}_b.png`;
        const filenameC = `screenshot_${videoId}_c.png`;
        const filenameD = `screenshot_${videoId}_d.png`;
        const filenameE = `screenshot_${videoId}_e.png`;

        const pathA = path.join(publicGeneratedDir, filenameA);
        const pathB = path.join(publicGeneratedDir, filenameB);
        const pathC = path.join(publicGeneratedDir, filenameC);
        const pathD = path.join(publicGeneratedDir, filenameD);
        const pathE = path.join(publicGeneratedDir, filenameE);

        const urlA = `/generated/${filenameA}`;
        const urlB = `/generated/${filenameB}`;
        const urlC = `/generated/${filenameC}`;
        const urlD = `/generated/${filenameD}`;
        const urlE = `/generated/${filenameE}`;

        const timestampsParam = searchParams.get('timestamps');
        const timestamps = timestampsParam ? timestampsParam.split(',') : [];

        const noCache = searchParams.get('nocache') === 'true' || searchParams.get('force') === 'true';
        console.log(`[YouTube Screenshots] Request URL: ${req.url}, noCache: ${noCache}, videoId: ${videoId}`);
        if (noCache) {
            console.log(`[YouTube Screenshots] Cache-bust requested. Deleting existing screenshot files for videoId: ${videoId}`);
            [pathA, pathB, pathC, pathD, pathE].forEach(p => {
                if (fs.existsSync(p)) {
                    try { fs.unlinkSync(p); } catch (e) {}
                }
            });
        }

        // If not forcing bypass, and all 5 files already exist, return them immediately (Caching)
        if (
            !noCache &&
            fs.existsSync(pathA) && 
            fs.existsSync(pathB) && 
            fs.existsSync(pathC) &&
            fs.existsSync(pathD) &&
            fs.existsSync(pathE)
        ) {
            console.log(`[YouTube Screenshots] Cache hit for videoId: ${videoId}`);
            return NextResponse.json({
                success: true,
                cached: true,
                frames: [urlA, urlB, urlC, urlD, urlE]
            });
        }

        console.log(`[YouTube Screenshots] Cache miss. Starting extraction of 5 frames for videoId: ${videoId}`);
        
        const pythonPath = '/opt/homebrew/bin/python3';
        const scriptPath = path.join(process.cwd(), 'src', 'app', 'api', 'manus', 'screenshots', 'capture.py');

        const pyArgs = [scriptPath, videoUrl, pathA, pathB, pathC, pathD, pathE];
        if (timestamps.length >= 5) {
            pyArgs.push(...timestamps.slice(0, 5));
        }

        // Run the python script
        const { stdout, stderr } = await execFilePromise(pythonPath, pyArgs);
        
        console.log('[YouTube Screenshots] Python stdout:', stdout);
        if (stderr) {
            console.warn('[YouTube Screenshots] Python stderr:', stderr);
        }

        // Check if files were successfully created
        if (
            fs.existsSync(pathA) && 
            fs.existsSync(pathB) && 
            fs.existsSync(pathC) &&
            fs.existsSync(pathD) &&
            fs.existsSync(pathE)
        ) {
            console.log(`[YouTube Screenshots] Successfully extracted 5 frames for videoId: ${videoId}`);
            return NextResponse.json({
                success: true,
                cached: false,
                frames: [urlA, urlB, urlC, urlD, urlE]
            });
        } else {
            console.warn('[YouTube Screenshots] Script finished but one or more files are missing. Falling back to native thumbnails.');
            return NextResponse.json({
                success: true,
                cached: false,
                fallback: true,
                frames: [
                    `https://img.youtube.com/vi/${videoId}/hq1.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq2.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq3.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq1.jpg?index=fallback`
                ]
            });
        }

    } catch (err: any) {
        console.warn('[YouTube Screenshots] Script execution failed, falling back to YouTube native thumbnails:', err);
        const videoUrl = req.nextUrl.searchParams.get('videoUrl') || '';
        const videoId = getYoutubeVideoId(videoUrl);
        if (videoId) {
            return NextResponse.json({
                success: true,
                cached: false,
                fallback: true,
                frames: [
                    `https://img.youtube.com/vi/${videoId}/hq1.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq2.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq3.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
                    `https://img.youtube.com/vi/${videoId}/hq1.jpg?index=fallback`
                ]
            });
        }
        return NextResponse.json({
            error: err.message || 'Internal server error',
            stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
        }, { status: 500 });
    }
}
