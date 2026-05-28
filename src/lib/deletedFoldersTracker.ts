import fs from 'fs';
import path from 'path';

const DELETED_FOLDERS_FILE = path.join(process.cwd(), 'public', 'generated', '.deleted_folders.json');

interface DeletedFoldersData {
    deletedFolders: string[];
    lastUpdated: string;
}

/**
 * Read the deleted folders tracking file
 */
function readDeletedFolders(): DeletedFoldersData {
    try {
        if (!fs.existsSync(DELETED_FOLDERS_FILE)) {
            return { deletedFolders: [], lastUpdated: new Date().toISOString() };
        }
        const data = fs.readFileSync(DELETED_FOLDERS_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error('[DeletedFolders] Error reading tracking file:', error);
        return { deletedFolders: [], lastUpdated: new Date().toISOString() };
    }
}

/**
 * Write to the deleted folders tracking file
 */
function writeDeletedFolders(data: DeletedFoldersData): void {
    try {
        const dir = path.dirname(DELETED_FOLDERS_FILE);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(DELETED_FOLDERS_FILE, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('[DeletedFolders] Error writing tracking file:', error);
        console.error('[DeletedFolders] Deletion will still proceed, but tracking may be incomplete');
        // Don't throw - make tracking non-blocking so deletions can still succeed
    }
}

/**
 * Add a folder to the deleted list
 */
export function addDeletedFolder(asin: string): void {
    const data = readDeletedFolders();
    if (!data.deletedFolders.includes(asin)) {
        data.deletedFolders.push(asin);
        data.lastUpdated = new Date().toISOString();
        writeDeletedFolders(data);
        console.log(`[DeletedFolders] Added '${asin}' to deleted list`);
    }
}

/**
 * Check if a folder is in the deleted list
 */
export function isDeleted(asin: string): boolean {
    const data = readDeletedFolders();
    return data.deletedFolders.includes(asin);
}

/**
 * Remove a folder from the deleted list (restore it)
 */
export function removeDeletedFolder(asin: string): void {
    const data = readDeletedFolders();
    const index = data.deletedFolders.indexOf(asin);
    if (index > -1) {
        data.deletedFolders.splice(index, 1);
        data.lastUpdated = new Date().toISOString();
        writeDeletedFolders(data);
        console.log(`[DeletedFolders] Removed '${asin}' from deleted list`);
    }
}

/**
 * Get all deleted folders
 */
export function getDeletedFolders(): string[] {
    const data = readDeletedFolders();
    return data.deletedFolders;
}
