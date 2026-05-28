/**
 * Simple secure session signing using Web Crypto API (SHA-256).
 * Fully compatible with Next.js Middleware (Edge Runtime) and Node.js route handlers.
 */

export type SessionPayload = {
    username: string;
    role: 'admin' | 'user';
    approved: boolean;
    email: string;
};

export async function signSession(payload: SessionPayload, secret: string): Promise<string> {
    const payloadStr = JSON.stringify(payload);
    
    // Edge-safe Base64 encoding
    const bytes = new TextEncoder().encode(payloadStr);
    const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    const encodedPayload = btoa(binString);

    const encoder = new TextEncoder();
    const data = encoder.encode(`${encodedPayload}:${secret}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return `${encodedPayload}.${hashHex}`;
}

export async function verifySession(sessionCookie: string | undefined, secret: string): Promise<SessionPayload | null> {
    if (!sessionCookie) return null;
    const parts = sessionCookie.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, hash] = parts;
    try {
        const encoder = new TextEncoder();
        const data = encoder.encode(`${encodedPayload}:${secret}`);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const expectedHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

        if (expectedHash !== hash) return null;

        // Edge-safe Base64 decoding
        const binString = atob(encodedPayload);
        const bytes = Uint8Array.from(binString, (m) => m.charCodeAt(0));
        const payloadStr = new TextDecoder().decode(bytes);
        
        return JSON.parse(payloadStr) as SessionPayload;
    } catch (e) {
        return null;
    }
}
