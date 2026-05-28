import { useState, useEffect } from 'react';
import { storage } from '@/lib/storage';

export function useResolvedImageUrl(url: string | null | undefined) {
    const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!url) {
            setResolvedUrl(null);
            return;
        }

        const currentUrl = url;

        if (currentUrl.startsWith('data:') || currentUrl.startsWith('blob:')) {
            setResolvedUrl(currentUrl);
            return;
        }

        let isMounted = true;

        async function resolve() {
            try {
                // Query IndexedDB using the dynamic path as key
                let localData = await storage.getItem<string>(`image_data_${currentUrl}`);
                
                if (!localData) {
                    if (currentUrl.includes('/generated/')) {
                        const fallbackUrl = currentUrl.replace('/generated/', '/api/images/');
                        localData = await storage.getItem<string>(`image_data_${fallbackUrl}`);
                    } else if (currentUrl.includes('/api/images/')) {
                        const fallbackUrl = currentUrl.replace('/api/images/', '/generated/');
                        localData = await storage.getItem<string>(`image_data_${fallbackUrl}`);
                    }
                }

                if (isMounted) {
                    if (localData) {
                        setResolvedUrl(localData);
                    } else {
                        setResolvedUrl(currentUrl);
                    }
                }
            } catch (e) {
                if (isMounted) {
                    setResolvedUrl(currentUrl);
                }
            }
        }

        resolve();

        const handleCacheRestore = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail && detail.key) {
                const targetKey1 = `image_data_${currentUrl}`;
                let targetKey2 = '';
                if (currentUrl.includes('/generated/')) {
                    targetKey2 = `image_data_${currentUrl.replace('/generated/', '/api/images/')}`;
                } else if (currentUrl.includes('/api/images/')) {
                    targetKey2 = `image_data_${currentUrl.replace('/api/images/', '/generated/')}`;
                }
                
                if (detail.key === targetKey1 || detail.key === targetKey2) {
                    resolve();
                }
            } else {
                resolve();
            }
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('indexeddb_image_restored', handleCacheRestore);
        }

        return () => {
            isMounted = false;
            if (typeof window !== 'undefined') {
                window.removeEventListener('indexeddb_image_restored', handleCacheRestore);
            }
        };
    }, [url]);

    return resolvedUrl;
}
