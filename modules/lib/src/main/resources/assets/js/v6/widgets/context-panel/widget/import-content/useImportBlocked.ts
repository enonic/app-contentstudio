import { useEffect, useState } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { type ApplicationEventKind, onApplicationEvent } from '../../../../entities/application';
import { clearAllowsChildContentCache, fetchAllowsChildContent } from '../../../../entities/schema';
import { isInvalidTargetType } from '../../../../features/shared/selectors/path/pathSelectorFilters';

const SCHEMA_CHANGE_KINDS: readonly ApplicationEventKind[] = ['started', 'updated'];

/**
 * Whether nothing can be imported under the given content, because of its type.
 * Stays `false` until the type is checked. The type is checked again when an
 * application changes; a failed check keeps the last answer. The server makes
 * the same check on import.
 */
export function useImportBlocked(content: ContentSummary | null | undefined): boolean {
    const [blockedType, setBlockedType] = useState<string | undefined>(undefined);
    const [schemaRevision, setSchemaRevision] = useState(0);

    const type = content?.getType()?.toString();
    const isInvalidType = content != null && isInvalidTargetType(content);

    useEffect(
        () =>
            onApplicationEvent(({ kind }) => {
                if (!SCHEMA_CHANGE_KINDS.includes(kind)) return;

                clearAllowsChildContentCache();
                setSchemaRevision((revision) => revision + 1);
            }),
        [],
    );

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
    }, [type, isInvalidType, schemaRevision]);

    return isInvalidType || (type != null && blockedType === type);
}
