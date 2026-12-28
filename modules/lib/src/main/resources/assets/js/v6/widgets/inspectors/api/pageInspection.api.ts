import { ResultAsync, errAsync } from 'neverthrow';
import { requestJson } from '@enonic/ui-utils/request';
import { AppError } from '@enonic/ui-utils';
import type { ContentId } from '../../../../app/content/ContentId';
import type { ContentJson } from '../../../../app/content/ContentJson';
import { type PageTemplate, PageTemplateBuilder } from '../../../../app/content/PageTemplate';
import { Descriptor } from '../../../../app/page/Descriptor';
import type { DescriptorJson } from '../../../../app/page/DescriptorJson';
import { getCmsApiUrl, getCmsProjectUrl, getCmsRestUri } from '../../../shared/lib/url/cms';
import { type ContentTypeName } from '../../../shared/lib/cms/schema/contentTypeName';
import { clearDescriptorCache } from './descriptorCache';

/**
 * Load page templates that can render the given content type within a site.
 * Used by: widgets/inspectors/model/page-inspection.store.
 */
export function loadPageTemplatesByCanRender(
    siteId: ContentId,
    contentTypeName: ContentTypeName,
    signal?: AbortSignal,
): ResultAsync<PageTemplate[], AppError> {
    const params = new URLSearchParams({
        siteId: siteId.toString(),
        contentTypeName: contentTypeName.toString(),
    });
    const url = `${getCmsApiUrl('page/template/listByCanRender')}?${params}`;

    return requestJson<{ contents?: ContentJson[] }>(url, { signal }).map((json) =>
        (json.contents ?? []).map((c) => new PageTemplateBuilder().fromContentJson(c).build()),
    );
}

/**
 * Load page controller descriptors available for a given content.
 * Used by: widgets/inspectors/model/page-inspection.store.
 */
export function loadPageControllers(contentId: ContentId, signal?: AbortSignal): ResultAsync<Descriptor[], AppError> {
    const params = new URLSearchParams({ contentId: contentId.toString() });
    const url = `${getCmsProjectUrl('content/schema/filter/pages')}?${params}`;

    return requestJson<{ descriptors?: DescriptorJson[] }>(url, { signal }).map((json) =>
        (json.descriptors ?? []).map((d) => Descriptor.fromJson(d)),
    );
}

// Cache for page descriptors (same pattern as details.api.ts)
const descriptorCache = new Map<string, ResultAsync<Descriptor, AppError>>();

/**
 * Forgets the cached page descriptors of the application, or all of them.
 * Used by: app/applicationCaches.service.
 */
export function clearPageDescriptorCache(applicationKey?: string): void {
    clearDescriptorCache(descriptorCache, applicationKey);
}

/**
 * Load a single page descriptor by key.
 * Results are cached by descriptor key.
 * Used by: widgets/inspectors/model/page-inspection.store.
 */
export function loadPageDescriptor(descriptorKey: string): ResultAsync<Descriptor, AppError> {
    const cacheKey = `page::${descriptorKey}`;

    const cached = descriptorCache.get(cacheKey);
    if (cached) {
        return cached;
    }

    const url = `${getCmsRestUri('content/page/descriptor')}?key=${encodeURIComponent(descriptorKey)}`;

    const request = requestJson<DescriptorJson>(url)
        .map((json) => Descriptor.fromJson(json))
        .orElse((error) => {
            descriptorCache.delete(cacheKey);
            return errAsync(error);
        });

    descriptorCache.set(cacheKey, request);
    return request;
}
