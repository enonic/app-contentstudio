// Rules shared by whatever lists items to publish: which checks an answer of the server
// fails, and which of the failing items can be unticked.

import type { ContentId } from '../../../../../app/content/ContentId';
import type { ResolvePublishDependenciesResult } from '../../../../../app/resource/ResolvePublishDependenciesResult';
import { hasContentIdInIds } from './ids';

/** The items that fail each check. One that is both invalid and in progress is invalid only. */
export type PublishChecks = {
    invalidIds: ContentId[];
    inProgressIds: ContentId[];
    notPublishableIds: ContentId[];
};

/** The items that fail each check, by the given answer of the server. */
export function resolvePublishChecks(
    result: Pick<ResolvePublishDependenciesResult, 'getInvalid' | 'getInProgress' | 'getNotPublishable'>,
): PublishChecks {
    const invalidIds = result.getInvalid();

    return {
        invalidIds,
        inProgressIds: result.getInProgress().filter((id) => !hasContentIdInIds(id, invalidIds)),
        notPublishableIds: result.getNotPublishable(),
    };
}

/** The given ids that can be unticked: listed besides the main items, and not required. */
export function filterExcludableIds(ids: ContentId[], listedIds: ContentId[], requiredIds: ContentId[]): ContentId[] {
    return ids.filter((id) => hasContentIdInIds(id, listedIds) && !hasContentIdInIds(id, requiredIds));
}
