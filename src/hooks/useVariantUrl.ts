'use client';

import { useRouter, useSearchParams } from 'next/navigation';

/**
 * Hook to sync variant selection with URL query parameters
 * Usage: const { variantId, setVariant } = useVariantUrl();
 */
export function useVariantUrl() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const variantId = searchParams.get('variant') || 'default';

    const setVariant = (newVariantId: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('variant', newVariantId);

        // Update URL without full page reload
        router.push(`?${params.toString()}`, { scroll: false });
    };

    return { variantId, setVariant };
}
