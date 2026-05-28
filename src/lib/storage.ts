export const storage = {
    async setItem<T>(key: string, value: T): Promise<void> {
        if (typeof window === 'undefined') return;
        return new Promise((resolve, reject) => {
            console.log(`[IndexedDB] setItem open for key: ${key}`);
            const request = indexedDB.open('amazon_vibe_db', 2);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('store')) {
                    db.createObjectStore('store');
                    console.log("[IndexedDB] Created 'store' object store during upgrade.");
                }
            };
            request.onsuccess = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('store')) {
                    console.warn("[IndexedDB] Store not found, resolving without save");
                    resolve();
                    return;
                }
                try {
                    const tx = db.transaction('store', 'readwrite');
                    const store = tx.objectStore('store');
                    const putReq = store.put(value, key);
                    putReq.onsuccess = () => {
                        console.log(`[IndexedDB] Successfully stored data for key: ${key}`);
                        if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('indexeddb_image_restored', { detail: { key } }));
                        }
                        resolve();
                    };
                    putReq.onerror = () => {
                        console.error(`[IndexedDB] put error for key ${key}:`, putReq.error);
                        reject(putReq.error);
                    };
                } catch (txErr) {
                    console.error(`[IndexedDB] transaction error for key ${key}:`, txErr);
                    reject(txErr);
                }
            };
            request.onerror = () => {
                console.error("[IndexedDB] Failed to open db in setItem:", request.error);
                reject(request.error);
            };
        });
    },

    async getItem<T>(key: string): Promise<T | null> {
        if (typeof window === 'undefined') return null;
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('amazon_vibe_db', 2);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('store')) {
                    db.createObjectStore('store');
                    console.log("[IndexedDB] Created 'store' object store during upgrade.");
                }
            };
            request.onsuccess = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('store')) {
                    resolve(null);
                    return;
                }
                try {
                    const tx = db.transaction('store', 'readonly');
                    const store = tx.objectStore('store');
                    const getReq = store.get(key);
                    getReq.onsuccess = () => resolve(getReq.result as T);
                    getReq.onerror = () => {
                        console.error(`[IndexedDB] get error for key ${key}:`, getReq.error);
                        reject(getReq.error);
                    };
                } catch (txErr) {
                    console.error(`[IndexedDB] read transaction error for key ${key}:`, txErr);
                    reject(txErr);
                }
            };
            request.onerror = () => reject(request.error);
        });
    }
};
