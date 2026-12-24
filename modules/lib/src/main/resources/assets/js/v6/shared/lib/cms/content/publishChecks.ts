// Rules shared by whatever lists items to publish: which checks an answer of the server
// fails, which of the failing items can be unticked, and what holds back a single item.

import type { ContentId } from '../../../../../app/content/ContentId';
import type { ResolvePublishDependenciesResult } from '../../../../../app/resource/ResolvePublishDependenciesResult';
import { hasContentIdInIds } from './ids';

/** The items that fail each check. One that is both invalid and in progress is invalid only. */
export type PublishChecks = {
    /** Do not pass validation. */
    invalidIds: ContentId[];
    /** Valid, but not marked as ready. */
    inProgressIds: ContentId[];
    /** The user has no permission to publish them. */
    notPublishableIds: ContentId[];
};

/** A check the items to publish can fail, as the status area over them names it. */
export type PublicationCheck = 'inProgress' | 'invalid' | 'notPublishable';

/** What stands in the way of publishing one item. */
export type PublishBlocker = 'invalid' | 'in-progress' | 'no-permission';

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

/** The items failing the given check. */
export function getFailingIds(checks: PublishChecks, check: PublicationCheck): ContentId[] {
    return checks[CHECK_IDS[check]];
}

/** The given ids that can be unticked: listed besides the main items, and not required. */
export function filterExcludableIds(ids: ContentId[], listedIds: ContentId[], requiredIds: ContentId[]): ContentId[] {
    return ids.filter((id) => hasContentIdInIds(id, listedIds) && !hasContentIdInIds(id, requiredIds));
}

/** What stands in the way of publishing the item, by the given checks. Empty when nothing does. */
export function resolvePublishBlockers(
    id: ContentId,
    { invalidIds, inProgressIds, notPublishableIds }: PublishChecks,
): PublishBlocker[] {
    const blockers: PublishBlocker[] = [];

    if (hasContentIdInIds(id, invalidIds)) blockers.push('invalid');
    if (hasContentIdInIds(id, inProgressIds)) blockers.push('in-progress');
    if (hasContentIdInIds(id, notPublishableIds)) blockers.push('no-permission');

    return blockers;
}

// *
// * Internal
// *

// Where the checks keep the items failing each one.
const CHECK_IDS: Record<PublicationCheck, keyof PublishChecks> = {
    inProgress: 'inProgressIds',
    invalid: 'invalidIds',
    notPublishable: 'notPublishableIds',
};
