// State of the publish or request dialog: whether it is open, which step it shows,
// the items it was opened with, their dependencies resolved by the server,
// and the selection over them: the one on screen and the one last applied.
// The commands that change this state live in `./commands`.

import { computed, map } from 'nanostores';
import type { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { ProjectHelper } from '../../../../app/settings/data/project/ProjectHelper';
import {
    calcDependantsSelection,
    type DependantsSelection,
    filterShownDependantIds,
    filterShownDependants,
    hasHideableExcludedDependants,
} from '../../../shared/lib/cms/content/dependantsSelection';
import { hasContentIdInIds, isIdsEqual } from '../../../shared/lib/cms/content/ids';

export const PUBLISH_OR_REQUEST_DIALOG_STEPS = ['items', 'publishing'] as const;

export type PublishOrRequestDialogStep = (typeof PUBLISH_OR_REQUEST_DIALOG_STEPS)[number];

/** What the user may do with the items the dialog was opened with. */
export type PublishOrRequestCapability = 'publish' | 'request' | 'publish-request' | 'none';

/** What is being sent to the server. A publish and a schedule run as a task; a request does not. */
export type PublishOrRequestSubmitting = 'publish' | 'schedule' | 'request';

export type PublishOrRequestDialogStore = {
    // Dialog
    open: boolean;
    step: PublishOrRequestDialogStep;

    // Items the dialog was opened with
    items: ContentSummary[];

    // Items whose children are left out; the children of the others come as dependencies
    excludeChildrenIds: ContentId[];

    // Loading of the dependencies. `loaded` is set by the first answer and stays: until then
    // what the user may do is not known.
    loading: boolean;
    failed: boolean;
    loaded: boolean;

    // Dependencies of the items, loaded a window at a time. Listed while the server reaches
    // them with the applied selection, or while the user keeps them unticked.
    dependants: ContentSummary[];
    dependantIds: ContentId[];
    dependantWindow: number;

    // Dependencies that cannot be unticked
    requiredDependantIds: ContentId[];

    // Selection on screen: the dependencies the user has unticked
    excludedDependantIds: ContentId[];

    // Selection last applied: the one the server resolved the dependencies with
    appliedExcludedDependantIds: ContentId[];

    // Checks of the applied selection: what stands in the way of publishing.
    // An item that is both invalid and in progress is listed as invalid only.
    invalidIds: ContentId[];
    inProgressIds: ContentId[];
    notPublishableIds: ContentId[];

    // Items that have something to publish, whatever is unticked
    publishableIds: ContentId[];

    // Whether the applied selection has something to schedule: an item that is offline or expired
    schedulable: boolean;

    // Whether the dependencies applied as excluded are listed ("Show / Hide excluded")
    showExcluded: boolean;

    // What is being submitted, if anything. A publish and a schedule run as a task on the
    // server, known by its id once the server has taken it.
    submitting: PublishOrRequestSubmitting | undefined;
    taskId: string | undefined;
};

export const INITIAL_PUBLISH_OR_REQUEST_DIALOG_STATE: PublishOrRequestDialogStore = {
    // Dialog
    open: false,
    step: 'items',

    // Items the dialog was opened with
    items: [],

    // Items whose children are left out; the children of the others come as dependencies
    excludeChildrenIds: [],

    // Loading of the dependencies. `loaded` is set by the first answer and stays: until then
    // what the user may do is not known.
    loading: false,
    failed: false,
    loaded: false,

    // Dependencies of the items, loaded a window at a time. Listed while the server reaches
    // them with the applied selection, or while the user keeps them unticked.
    dependants: [],
    dependantIds: [],
    dependantWindow: 0,

    // Dependencies that cannot be unticked
    requiredDependantIds: [],

    // Selection on screen: the dependencies the user has unticked
    excludedDependantIds: [],

    // Selection last applied: the one the server resolved the dependencies with
    appliedExcludedDependantIds: [],

    // Checks of the applied selection: what stands in the way of publishing.
    // An item that is both invalid and in progress is listed as invalid only.
    invalidIds: [],
    inProgressIds: [],
    notPublishableIds: [],

    // Items that have something to publish, whatever is unticked
    publishableIds: [],

    // Whether the applied selection has something to schedule: an item that is offline or expired
    schedulable: false,

    // Whether the dependencies applied as excluded are listed ("Show / Hide excluded")
    showExcluded: true,

    // What is being submitted, if anything. A publish runs as a task on the server, known by
    // its id once the server has taken it.
    submitting: undefined,
    taskId: undefined,
};

export const $publishOrRequestDialog = map<PublishOrRequestDialogStore>({
    ...INITIAL_PUBLISH_OR_REQUEST_DIALOG_STATE,
});

/** True while some dependencies are known by id but not loaded yet. */
export const $hasMorePublishOrRequestDependants = computed(
    $publishOrRequestDialog,
    ({ dependantIds, dependantWindow }): boolean => dependantWindow < dependantIds.length,
);

/** True when some dependency is applied as excluded, i.e. there is something to hide. */
export const $hasPublishOrRequestExcludedDependants = computed(
    $publishOrRequestDialog,
    ({ dependantIds, appliedExcludedDependantIds }): boolean =>
        hasHideableExcludedDependants(dependantIds, appliedExcludedDependantIds),
);

/** The loaded dependencies to list: without the ones applied as excluded while those are hidden. */
export const $publishOrRequestShownDependants = computed(
    $publishOrRequestDialog,
    ({ dependants, appliedExcludedDependantIds, showExcluded }): ContentSummary[] =>
        filterShownDependants(dependants, appliedExcludedDependantIds, showExcluded),
);

/** State of the "All (N)" checkbox over the dependencies. Counts every listed id, loaded or not. */
export const $publishOrRequestDependantsSelection = computed($publishOrRequestDialog, (state): DependantsSelection =>
    calcDependantsSelection(
        filterShownDependantIds(state.dependantIds, state.appliedExcludedDependantIds, state.showExcluded),
        state.requiredDependantIds,
        state.excludedDependantIds,
    ),
);

/** True when the selection on screen is the applied one, i.e. there is nothing to apply. */
export const $isPublishOrRequestSelectionSynced = computed(
    $publishOrRequestDialog,
    ({ excludedDependantIds, appliedExcludedDependantIds }): boolean =>
        isIdsEqual(excludedDependantIds, appliedExcludedDependantIds),
);

/** How many items would be published with the selection on screen. Zero means nothing to publish. */
export const $publishOrRequestPublishableCount = computed(
    $publishOrRequestDialog,
    ({ publishableIds, excludedDependantIds }): number =>
        publishableIds.filter((id) => !hasContentIdInIds(id, excludedDependantIds)).length,
);

/**
 * The given ids that can be unticked: the dependencies that are not required. A main item
 * never is.
 */
export function getPublishOrRequestExcludableIds(
    ids: ContentId[],
    { dependantIds, requiredDependantIds }: PublishOrRequestDialogStore,
): ContentId[] {
    return ids.filter((id) => hasContentIdInIds(id, dependantIds) && !hasContentIdInIds(id, requiredDependantIds));
}

/** True when "Exclude" can untick some of the in progress items. The others stay listed. */
export const $isPublishOrRequestInProgressExcludable = computed(
    $publishOrRequestDialog,
    (state): boolean => getPublishOrRequestExcludableIds(state.inProgressIds, state).length > 0,
);

/** True when "Exclude" can untick some of the invalid items. The others stay listed. */
export const $isPublishOrRequestInvalidExcludable = computed(
    $publishOrRequestDialog,
    (state): boolean => getPublishOrRequestExcludableIds(state.invalidIds, state).length > 0,
);

/** True when "Exclude" can untick some of the items the user cannot publish. The others stay listed. */
export const $isPublishOrRequestNotPublishableExcludable = computed(
    $publishOrRequestDialog,
    (state): boolean => getPublishOrRequestExcludableIds(state.notPublishableIds, state).length > 0,
);

/**
 * True when a check fails: something listed, a main item or a dependency, is in progress,
 * invalid, or not the user's to publish. Publishing is not possible then; requesting is.
 */
export const $hasPublishOrRequestFailedChecks = computed($publishOrRequestDialog, hasFailedCheck);

/** True when a schedule can be set, i.e. when an item to publish is offline or has expired. */
export const $isPublishOrRequestSchedulable = computed(
    $publishOrRequestDialog,
    ({ schedulable }): boolean => schedulable,
);

/**
 * What the user may do: publishing takes the permission on every item the dialog was opened with,
 * requesting a role in the project. Right only once the dependencies are resolved.
 */
export const $publishOrRequestCapability = computed(
    $publishOrRequestDialog,
    ({ items, notPublishableIds }): PublishOrRequestCapability => {
        const canPublish = !items.some((item) => hasContentIdInIds(item.getContentId(), notPublishableIds));
        const canRequest = ProjectHelper.canRequestPublish();

        if (canPublish) return canRequest ? 'publish-request' : 'publish';

        return canRequest ? 'request' : 'none';
    },
);

/**
 * True when the user may go on to the next step. A failed check stands in the way only when
 * they cannot request publishing: a request can be created whatever the checks say.
 */
export const $isPublishOrRequestNextAllowed = computed(
    [
        $publishOrRequestDialog,
        $isPublishOrRequestSelectionSynced,
        $publishOrRequestPublishableCount,
        $publishOrRequestCapability,
    ],
    (state, isSelectionSynced, publishableCount, capability): boolean => {
        if (hasBlocker(state, isSelectionSynced, publishableCount)) return false;

        const canRequest = capability === 'request' || capability === 'publish-request';

        return canRequest || !hasFailedCheck(state);
    },
);

/** True when "Publish now" is shown: the user can publish. Not before the first answer tells. */
export const $isPublishOrRequestPublishNowShown = computed(
    [$publishOrRequestDialog, $publishOrRequestCapability],
    ({ loaded }, capability): boolean => loaded && (capability === 'publish' || capability === 'publish-request'),
);

/** True when the items can be published right away: nothing stands in the way and every check passes. */
export const $isPublishOrRequestPublishNowAllowed = computed(
    [$publishOrRequestDialog, $isPublishOrRequestSelectionSynced, $publishOrRequestPublishableCount],
    (state, isSelectionSynced, publishableCount): boolean =>
        !hasBlocker(state, isSelectionSynced, publishableCount) && !hasFailedCheck(state),
);

// *
// * Internal
// *

// True when something stands in the way of going on, whatever the user may do: the items are not
// resolved, the selection is not applied, there is nothing to publish, or the dialog is being
// submitted already.
function hasBlocker(
    { loading, failed, submitting }: PublishOrRequestDialogStore,
    isSelectionSynced: boolean,
    publishableCount: number,
): boolean {
    if (loading || failed || submitting != null || !isSelectionSynced) return true;

    return publishableCount === 0;
}

// True when something listed is in progress, invalid, or not the user's to publish.
function hasFailedCheck({ inProgressIds, invalidIds, notPublishableIds }: PublishOrRequestDialogStore): boolean {
    return inProgressIds.length > 0 || invalidIds.length > 0 || notPublishableIds.length > 0;
}
