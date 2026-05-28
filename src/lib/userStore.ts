import fs from 'fs';
import path from 'path';
const DEFAULT_USERS: User[] = [
    {
        username: "marius",
        email: "marius.print@gmail.com",
        passwordHash: "b0c3ea24f2456fbba07289948f5a583f7d402bc0f3d3cac8b5a42e84776d6da2", // marius123
        role: "admin",
        approved: true
    }
];

export type User = {
    username: string;
    passwordHash: string;
    email: string;
    role: 'admin' | 'user';
    approved: boolean;
};

const LOCAL_PATH = path.join(process.cwd(), 'public', 'generated', 'users.json');
const TMP_PATH = path.join('/tmp', 'users.json');

let memoryUsers: User[] | null = null;

function getStorePath(): string {
    const localDir = path.dirname(LOCAL_PATH);
    try {
        if (!fs.existsSync(localDir)) {
            fs.mkdirSync(localDir, { recursive: true });
        }
        // Test write permission
        const testFile = path.join(localDir, '.write-test');
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
        return LOCAL_PATH;
    } catch (e) {
        // Fallback to /tmp in read-only serverless environments
        const tmpDir = path.dirname(TMP_PATH);
        try {
            if (!fs.existsSync(tmpDir)) {
                fs.mkdirSync(tmpDir, { recursive: true });
            }
        } catch (_) {}
        return TMP_PATH;
    }
}

export async function getUsers(): Promise<User[]> {
    if (memoryUsers !== null) {
        return memoryUsers;
    }

    const storePath = getStorePath();
    let loadedUsers: User[] = [];
    try {
        if (fs.existsSync(storePath)) {
            const content = fs.readFileSync(storePath, 'utf8');
            loadedUsers = JSON.parse(content) as User[];
        }
    } catch (e) {
        console.error('[UserStore] Failed to read users from primary store:', e);
    }

    if (loadedUsers.length === 0) {
        // Try fallback path as read source
        const fallbackPath = storePath === LOCAL_PATH ? TMP_PATH : LOCAL_PATH;
        try {
            if (fs.existsSync(fallbackPath)) {
                const content = fs.readFileSync(fallbackPath, 'utf8');
                loadedUsers = JSON.parse(content) as User[];
            }
        } catch (e) {}
    }

    // Merge default users with loaded users
    const mergedUsers = [...loadedUsers];
    for (const defUser of DEFAULT_USERS) {
        if (!mergedUsers.some(u => u.username.toLowerCase() === defUser.username.toLowerCase())) {
            mergedUsers.push(defUser);
        }
    }

    memoryUsers = mergedUsers;
    return memoryUsers;
}

export async function saveUsers(users: User[]): Promise<void> {
    memoryUsers = users;
    const storePath = getStorePath();
    try {
        fs.writeFileSync(storePath, JSON.stringify(users, null, 2), 'utf8');
    } catch (e) {
        console.error('[UserStore] Failed to write users to primary store:', e);
        // Fallback to second store
        const fallbackPath = storePath === LOCAL_PATH ? TMP_PATH : LOCAL_PATH;
        try {
            fs.writeFileSync(fallbackPath, JSON.stringify(users, null, 2), 'utf8');
        } catch (err) {
            console.error('[UserStore] Failed to write users to fallback store:', err);
        }
    }
}

export async function hashPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
