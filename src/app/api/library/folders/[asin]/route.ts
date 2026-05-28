import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { addDeletedFolder } from '@/lib/deletedFoldersTracker';

export async function DELETE(
    request: Request,
    props: { params: Promise<{ asin: string }> }
) {
    try {
        const params = await props.params;
        const { asin } = params;

        // Prevent directory traversal
        const safeAsin = path.basename(asin);

        const localFolderPath = path.join(process.cwd(), 'public', 'generated', safeAsin);
        const tmpFolderPath = path.join('/tmp', 'generated', safeAsin);

        console.log(`[DELETE] Attempting to delete folder for ASIN: ${safeAsin}`);

        const localExists = fs.existsSync(localFolderPath);
        const tmpExists = fs.existsSync(tmpFolderPath);

        if (!localExists && !tmpExists) {
            console.warn(`[DELETE] Folder not found for ${safeAsin}`);
            return NextResponse.json(
                { error: 'Folder not found' },
                { status: 404 }
            );
        }

        // Delete from local storage if exists
        if (localExists) {
            fs.rmSync(localFolderPath, { recursive: true, force: true });
        }

        // Delete from tmp storage if exists
        if (tmpExists) {
            fs.rmSync(tmpFolderPath, { recursive: true, force: true });
        }

        // Verify deletion
        const stillExists = fs.existsSync(localFolderPath) || fs.existsSync(tmpFolderPath);
        if (stillExists) {
            console.error(`[DELETE] ⚠️ Folder deletion failed - folder still exists`);
            return NextResponse.json(
                { error: 'Folder deletion failed - folder still exists' },
                { status: 500 }
            );
        }

        console.log(`[DELETE] ✅ Successfully deleted library folder: ${safeAsin}`);

        // Track deletion to prevent automatic recreation
        addDeletedFolder(safeAsin);

        return NextResponse.json({ success: true, message: `Folder ${safeAsin} deleted` });
    } catch (error: any) {
        console.error('[DELETE] ❌ Error deleting library folder:', error);
        return NextResponse.json(
            { error: `Failed to delete folder: ${error.message || String(error)}` },
            { status: 500 }
        );
    }
}
