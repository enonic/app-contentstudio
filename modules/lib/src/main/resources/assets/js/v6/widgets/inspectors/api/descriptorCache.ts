/**
 * Drops the cached descriptors of the application from a cache keyed by
 * `<componentType>::<descriptorKey>`, or every entry when no application is given.
 */
export function clearDescriptorCache(cache: Map<string, unknown>, applicationKey?: string): void {
    if (applicationKey == null) {
        cache.clear();
        return;
    }

    const prefix = `${applicationKey}:`;
    cache.forEach((_value, cacheKey) => {
        const descriptorKey = cacheKey.substring(cacheKey.indexOf('::') + 2);
        if (descriptorKey.startsWith(prefix)) cache.delete(cacheKey);
    });
}
