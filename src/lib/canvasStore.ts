import fs from 'fs';
import path from 'path';

export function getCanvasDir(asin: string): string {
    const localDir = path.join(process.cwd(), 'public', 'generated', asin, 'canvases');
    const tmpDir = path.join('/tmp', 'generated', asin, 'canvases');
    
    try {
        if (!fs.existsSync(localDir)) {
            fs.mkdirSync(localDir, { recursive: true });
        }
        // Test write permission
        const testFile = path.join(localDir, '.write-test');
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
        return localDir;
    } catch (e) {
        // Fallback to /tmp in read-only serverless environments
        try {
            if (!fs.existsSync(tmpDir)) {
                fs.mkdirSync(tmpDir, { recursive: true });
            }
        } catch (_) {}
        return tmpDir;
    }
}

export function getCanvasFilePath(asin: string, id: string): string {
    const localPath = path.join(process.cwd(), 'public', 'generated', asin, 'canvases', `${id}.json`);
    const tmpPath = path.join('/tmp', 'generated', asin, 'canvases', `${id}.json`);
    
    if (fs.existsSync(localPath)) {
        return localPath;
    }
    if (fs.existsSync(tmpPath)) {
        return tmpPath;
    }
    
    // Default to writable directory path for writing new files
    const dir = getCanvasDir(asin);
    return path.join(dir, `${id}.json`);
}

export function listCanvasFiles(asin: string): string[] {
    const localDir = path.join(process.cwd(), 'public', 'generated', asin, 'canvases');
    const tmpDir = path.join('/tmp', 'generated', asin, 'canvases');
    
    const fileNames = new Set<string>();
    const filePaths: string[] = [];
    
    const addFilesFromDir = (dir: string) => {
        try {
            if (fs.existsSync(dir)) {
                fs.readdirSync(dir)
                    .filter(f => f.endsWith('.json'))
                    .forEach(f => {
                        if (!fileNames.has(f)) {
                            fileNames.add(f);
                            filePaths.push(path.join(dir, f));
                        }
                    });
            }
        } catch (e) {
            console.warn(`[CanvasStore] Failed to read dir ${dir}:`, e);
        }
    };
    
    addFilesFromDir(localDir);
    addFilesFromDir(tmpDir);
    
    return filePaths;
}
