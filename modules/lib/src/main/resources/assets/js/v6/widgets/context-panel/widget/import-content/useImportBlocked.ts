import { useEffect, useState } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { fetchAllowsChildContent } from '../../../../entities/schema';
import { isInvalidTargetType } from '../../../../features/shared/selectors/path/pathSelectorFilters';

/**
 * Whether nothing can be imported under the given content, because of its type.
 * Stays `false` until the type is checked, and when the check fails: the server
 * makes the same check on import.
 */
export function useImportBlocked(content: ContentSummary | null | undefined): boolean {
    const [blockedType, setBlockedType] = useState<string | undefined>(undefined);

    const type = content?.getType()?.toString();
    const isInvalidType = content != null && isInvalidTargetType(content);

    useEffect(() => {
        if (!type || isInvalidType) return;

        let isStale = false;
        void fetchAllowsChildContent(type).match(
            (allowed) => {
                if (!isStale) setBlockedType(allowed ? undefined : type);
            },
            () => undefined,
        );

        return () => {
            isStale = true;
        };
    }, [type, isInvalidType]);

    return isInvalidType || (type != null && blockedType === type);
}
