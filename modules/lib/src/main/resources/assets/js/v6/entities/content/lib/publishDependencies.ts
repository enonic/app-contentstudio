import { err, ok, type Result, type ResultAsync } from 'neverthrow';
import type { AppError } from '@enonic/ui-utils';
import { type ContentId } from '../../../../app/content/ContentId';
import { type ResolvePublishDependenciesResult } from '../../../../app/resource/ResolvePublishDependenciesResult';
import { uniqueIds } from '../../../shared/lib/cms/content/ids';
import { resolvePublishDependencies } from '../api/publish.api';

export type AppliedPublishDependencies = {
    /** Resolved without dependant exclusions: the full, re-includable dependant list. */
    maxResult: ResolvePublishDependenciesResult;
    /** Resolved with the applied exclusions: re-evaluated required items. */
    minResult: ResolvePublishDependenciesResult;
    /** The exclusions `resolveMoreExcludedIds` added to the given ones. Empty without it. */
    moreExcludedIds: ContentId[];
};

export type ResolveAppliedPublishDependenciesParams = {
    ids: ContentId[];
    excludeChildrenIds: ContentId[];
    excludedIds: ContentId[];
    /**
     * Exclusions to add to `excludedIds`, told from the dependants the first pass found.
     * For a caller that excludes by default what it has not listed yet.
     */
    resolveMoreExcludedIds?: (dependantIds: ContentId[]) => ResultAsync<ContentId[], AppError>;
};

/**
 * Two-pass dependency resolve for dialogs with a draft/applied selection.
 *
 * The exclusion-free pass yields the list the user can still re-include; the excluded pass
 * re-evaluates which dependants are mandatory, so excluding a child frees its required parent.
 * The second request is skipped when nothing is excluded, keeping the common case a single
 * round-trip.
 */
export const resolveAppliedPublishDependencies = async ({
    ids,
    excludeChildrenIds,
    excludedIds,
    resolveMoreExcludedIds,
}: ResolveAppliedPublishDependenciesParams): Promise<Result<AppliedPublishDependencies, AppError>> => {
    const maxResult = await resolvePublishDependencies({ ids, excludeChildrenIds });
    if (maxResult.isErr()) {
        return err(maxResult.error);
    }

    let moreExcludedIds: ContentId[] = [];
    if (resolveMoreExcludedIds != null) {
        const moreResult = await resolveMoreExcludedIds(maxResult.value.getDependants());
        if (moreResult.isErr()) {
            return err(moreResult.error);
        }
        moreExcludedIds = moreResult.value;
    }

    const allExcludedIds = moreExcludedIds.length > 0 ? uniqueIds([...excludedIds, ...moreExcludedIds]) : excludedIds;
    if (allExcludedIds.length === 0) {
        return ok({ maxResult: maxResult.value, minResult: maxResult.value, moreExcludedIds });
    }

    const minResult = await resolvePublishDependencies({ ids, excludeChildrenIds, excludedIds: allExcludedIds });
    if (minResult.isErr()) {
        return err(minResult.error);
    }

    return ok({ maxResult: maxResult.value, minResult: minResult.value, moreExcludedIds });
};
