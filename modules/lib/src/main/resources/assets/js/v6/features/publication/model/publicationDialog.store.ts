// State of the publication dialog: whether it is open, which step it shows,
// the items it was opened with, their descendants and dependencies resolved by the server,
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
import {
    filterExcludableIds,
    getFailingIds,
    type PublicationCheck,
    type PublishBlocker,
    type PublishChecks,
    resolvePublishBlockers,
} from '../../../shared/lib/cms/content/publishChecks';
import { isOnline } from '../../../shared/lib/cms/content/status';

export const PUBLICATION_DIALOG_STEPS = ['items', 'publishing', 'summary'] as const;

export type PublicationDialogStep = (typeof PUBLICATION_DIALOG_STEPS)[number];

/** What the user may do with the items the dialog was opened with. */
export type PublicationCapability = 'publish' | 'request' | 'publish-request' | 'none';

/** How many of the listed items fail each check. All zero when every check passes. */
export type PublicationCheckCounts = {
    inProgress: number;
    invalid: number;
    notPublishable: number;
};

/** The items that fail each check. One that is both invalid and in progress is invalid only. */
export type PublicationChecks = PublishChecks;

/** What stands in the way of publishing one item. */
export type PublicationItemBlocker = PublishBlocker;

/** What is being sent to the server. A publish and a schedule run as a task; a request does not. */
export type PublicationSubmitting = 'publish' | 'schedule' | 'request';

/** A row of the main list: an item the dialog was opened with, or a descendant listed under it. */
export type PublicationPrimaryRow = {
    kind: 'item' | 'descendant';
    content: ContentSummary;
};

export type PublicationDialogStore = {
    // Dialog
    open: boolean;
    step: PublicationDialogStep;

    // Opened with the children of every item included ("Publish tree"): the descendants are
    // listed under their item, not among the dependencies
    tree: boolean;

    // Items the dialog was opened with
    items: ContentSummary[];

    // Items the user has unticked: still listed, but not asked to be published
    excludedItemIds: ContentId[];

    // Items whose children are left out; the children of the others come as dependencies
    excludeChildrenIds: ContentId[];

    // Items whose children the next load ticks, once it learns which they are
    childrenToTickRootIds: ContentId[];

    // Loading of the dependencies. `loaded` is set by the first answer and stays: until then
    // what the user may do is not known.
    loading: boolean;
    failed: boolean;
    loaded: boolean;

    // The in progress items are being marked as ready, in a task on the server, known by its id
    // once the server has taken it. The dialog shows as loading meanwhile, and what changes on
    // the server waits for the end of the task. The id stays after it.
    markingAsReady: boolean;
    markAsReadyTaskId: string | undefined;

    // Dependencies of the items, loaded a window at a time. Listed while the server reaches
    // them with the applied selection, or while the user keeps them unticked.
    dependants: ContentSummary[];
    dependantIds: ContentId[];
    dependantWindow: number;

    // Descendants of the items, listed under their item with "Publish tree" and loaded a window
    // at a time. In the order they are listed, and by the id of the item they are listed under.
    descendants: ContentSummary[];
    descendantIds: ContentId[];
    descendantIdsByRoot: ReadonlyMap<string, ContentId[]>;
    descendantWindow: number;

    // Ticked dependencies hidden from the list while only an unticked one needs them
    hiddenDependantIds: ContentId[];

    // Dependencies and descendants that cannot be unticked
    requiredDependantIds: ContentId[];

    // Selection on screen: the dependencies and descendants the user has unticked
    excludedDependantIds: ContentId[];

    // Selection last applied: the one the server resolved the dependencies with
    appliedExcludedDependantIds: ContentId[];

    // Checks of the applied selection: what stands in the way of publishing.
    // An item that is both invalid and in progress is listed as invalid only.
    invalidIds: ContentId[];
    inProgressIds: ContentId[];
    notPublishableIds: ContentId[];

    // Checks of every row, ticked or not: what its status says
    rowChecks: PublicationChecks;

    // Items that have something to publish, whatever is unticked
    publishableIds: ContentId[];

    // Whether the applied selection has something to schedule: an item that is offline or expired
    schedulable: boolean;

    // Whether the dependencies applied as excluded are listed ("Show / Hide excluded")
    showExcluded: boolean;

    // Filter of the lists: only the items failing this check are listed. The descendants and
    // dependencies among them are loaded a window at a time, apart from the lists without filter.
    checkFilter: PublicationCheck | undefined;
    filtered: ContentSummary[];
    filteredWindow: number;

    // What is being submitted, if anything. A publish and a schedule run as a task on the
    // server, known by its id once the server has taken it.
    submitting: PublicationSubmitting | undefined;
    taskId: string | undefined;
};

export const INITIAL_PUBLICATION_DIALOG_STATE: PublicationDialogStore = {
    // Dialog
    open: false,
    step: 'items',

    // Opened with the children of every item included ("Publish tree"): the descendants are
    // listed under their item, not among the dependencies
    tree: false,

    // Items the dialog was opened with
    items: [],

    // Items the user has unticked: still listed, but not asked to be published
    excludedItemIds: [],

    // Items whose children are left out; the children of the others come as dependencies
    excludeChildrenIds: [],

    // Items whose children the next load ticks, once it learns which they are
    childrenToTickRootIds: [],

    // Loading of the dependencies. `loaded` is set by the first answer and stays: until then
    // what the user may do is not known.
    loading: false,
    failed: false,
    loaded: false,

    // The in progress items are being marked as ready, in a task on the server
    markingAsReady: false,
    markAsReadyTaskId: undefined,

    // Dependencies of the items, loaded a window at a time. Listed while the server reaches
    // them with the applied selection, or while the user keeps them unticked.
    dependants: [],
    dependantIds: [],
    dependantWindow: 0,

    // Descendants of the items, listed under their item with "Publish tree" and loaded a window
    // at a time. In the order they are listed, and by the id of the item they are listed under.
    descendants: [],
    descendantIds: [],
    descendantIdsByRoot: new Map(),
    descendantWindow: 0,

    // Ticked dependencies hidden from the list while only an unticked one needs them
    hiddenDependantIds: [],

    // Dependencies and descendants that cannot be unticked
    requiredDependantIds: [],

    // Selection on screen: the dependencies and descendants the user has unticked
    excludedDependantIds: [],

    // Selection last applied: the one the server resolved the dependencies with
    appliedExcludedDependantIds: [],

    // Checks of the applied selection: what stands in the way of publishing.
    // An item that is both invalid and in progress is listed as invalid only.
    invalidIds: [],
    inProgressIds: [],
    notPublishableIds: [],

    // Checks of every row, ticked or not: what its status says
    rowChecks: { invalidIds: [], inProgressIds: [], notPublishableIds: [] },

    // Items that have something to publish, whatever is unticked
    publishableIds: [],

    // Whether the applied selection has something to schedule: an item that is offline or expired
    schedulable: false,

    // Whether the dependencies applied as excluded are listed ("Show / Hide excluded")
    showExcluded: true,

    // Filter of the lists: only the items failing this check are listed
    checkFilter: undefined,
    filtered: [],
    filteredWindow: 0,

    // What is being submitted, if anything. A publish runs as a task on the server, known by
    // its id once the server has taken it.
    submitting: undefined,
    taskId: undefined,
};

export const $publicationDialog = map<PublicationDialogStore>({
    ...INITIAL_PUBLICATION_DIALOG_STATE,
});

/**
 * The descendants and dependencies the filter lists, loaded or not, in the order they are
 * listed. None without a filter.
 */
export function getPublicationFilteredIds(
    state: Pick<PublicationDialogStore, 'descendantIds' | 'dependantIds'> & FilterState,
): ContentId[] {
    return state.checkFilter != null ? keepFiltered(getPublicationListedIds(state), state) : [];
}

/** True while some dependencies to list are known by id but not loaded yet. */
export const $hasMorePublicationDependants = computed($publicationDialog, (state): boolean => {
    // The filtered list is one: the descendants come first, so the dependencies end it.
    if (state.checkFilter != null) return state.filteredWindow < getPublicationFilteredIds(state).length;

    return state.dependantWindow < state.dependantIds.length;
});

/** True while some descendants to list are known by id but not loaded yet. */
export const $hasMorePublicationDescendants = computed($publicationDialog, (state): boolean => {
    if (state.checkFilter != null) return state.filteredWindow < keepFiltered(state.descendantIds, state).length;

    return state.descendantWindow < state.descendantIds.length;
});

/**
 * The rows of the main list: every item, followed by its descendants with "Publish tree".
 * - It stops at the first descendant that is not loaded, so the rows stay in order while the
 *   rest loads.
 * - With "Publish tree" an item that is online is left out: only its descendants are listed.
 * - With a filter, only the items and descendants failing its check are listed.
 */
export const $publicationPrimaryRows = computed($publicationDialog, (state): PublicationPrimaryRow[] => {
    const { tree, items, descendantIdsByRoot } = state;
    const isFiltered = state.checkFilter != null;
    const isListed = createFilterTest(state);
    const descendants = isFiltered ? state.filtered : state.descendants;
    const descendantWindow = isFiltered ? state.filteredWindow : state.descendantWindow;
    const descendantsById = new Map(descendants.map((item) => [item.getId(), item]));
    const rows: PublicationPrimaryRow[] = [];
    let position = 0;

    for (const item of items) {
        const hasRow = !tree || !isOnline(item);
        if (hasRow && isListed(item.getContentId())) rows.push({ kind: 'item', content: item });

        for (const id of descendantIdsByRoot.get(item.getId()) ?? []) {
            if (!isListed(id)) continue;
            if (position >= descendantWindow) return rows;
            position += 1;

            const descendant = descendantsById.get(id.toString());
            if (descendant != null) rows.push({ kind: 'descendant', content: descendant });
        }
    }

    return rows;
});

/**
 * True when some dependency is applied as excluded, i.e. there is something to hide. Never
 * with a filter: it lists none of them.
 */
export const $hasPublicationExcludedDependants = computed(
    $publicationDialog,
    ({ dependantIds, appliedExcludedDependantIds, checkFilter }): boolean =>
        checkFilter == null && hasHideableExcludedDependants(dependantIds, appliedExcludedDependantIds),
);

/**
 * The loaded dependencies to list: without the ones applied as excluded while those are hidden.
 * With a filter: the ones failing its check.
 */
export const $publicationShownDependants = computed($publicationDialog, (state): ContentSummary[] => {
    const { dependants, descendantIds, appliedExcludedDependantIds, showExcluded, checkFilter, filtered } = state;

    // The filtered list has the descendants too: those are rows of the main list.
    if (checkFilter != null) return filtered.filter((item) => !hasContentIdInIds(item.getContentId(), descendantIds));

    return filterShownDependants(dependants, appliedExcludedDependantIds, showExcluded);
});

/**
 * True when the dependencies show: there is one, loaded or not. With a filter, once one
 * failing its check is loaded: they come after the descendants.
 */
export const $hasPublicationDependants = computed(
    [$publicationDialog, $publicationShownDependants],
    ({ dependantIds, checkFilter }, shownDependants): boolean =>
        checkFilter != null ? shownDependants.length > 0 : dependantIds.length > 0,
);

/** State of the "All (N)" checkbox over the dependencies. Counts every listed id, loaded or not. */
export const $publicationDependantsSelection = computed($publicationDialog, (state): DependantsSelection => {
    const { dependantIds, appliedExcludedDependantIds, showExcluded, checkFilter } = state;
    const listedIds =
        checkFilter != null
            ? keepFiltered(dependantIds, state)
            : filterShownDependantIds(dependantIds, appliedExcludedDependantIds, showExcluded);

    return calcDependantsSelection(listedIds, state.requiredDependantIds, state.excludedDependantIds);
});

/** True when the selection on screen is the applied one, i.e. there is nothing to apply. */
export const $isPublicationSelectionSynced = computed(
    $publicationDialog,
    ({ excludedDependantIds, appliedExcludedDependantIds }): boolean =>
        isIdsEqual(excludedDependantIds, appliedExcludedDependantIds),
);

/** How many items would be published with the selection on screen. Zero means nothing to publish. */
export const $publicationPublishableCount = computed(
    $publicationDialog,
    ({ publishableIds, excludedDependantIds }): number =>
        publishableIds.filter((id) => !hasContentIdInIds(id, excludedDependantIds)).length,
);

/** The items that are ticked: the ones the server is asked to publish. */
export function getPublicationIncludedItems({
    items,
    excludedItemIds,
}: Pick<PublicationDialogStore, 'items' | 'excludedItemIds'>): ContentSummary[] {
    return items.filter((item) => !hasContentIdInIds(item.getContentId(), excludedItemIds));
}

/**
 * The items with no row of their own: with "Publish tree" an online item only lists its
 * descendants.
 */
export function getPublicationRowlessItemIds({
    tree,
    items,
}: Pick<PublicationDialogStore, 'tree' | 'items'>): ContentId[] {
    return tree ? items.filter(isOnline).map((item) => item.getContentId()) : [];
}

/**
 * The ids to publish without: the dependencies applied as excluded and the unticked items,
 * as the dependencies were resolved. The server still publishes an unticked item that a
 * ticked one requires.
 */
export function getPublicationExcludedIds({
    appliedExcludedDependantIds,
    excludedItemIds,
}: Pick<PublicationDialogStore, 'appliedExcludedDependantIds' | 'excludedItemIds'>): ContentId[] {
    return [...appliedExcludedDependantIds, ...excludedItemIds];
}

/** The ids listed besides the items: their descendants, then their dependencies. */
export function getPublicationListedIds({
    descendantIds,
    dependantIds,
}: Pick<PublicationDialogStore, 'descendantIds' | 'dependantIds'>): ContentId[] {
    return descendantIds.length > 0 ? [...descendantIds, ...dependantIds] : dependantIds;
}

/** The summaries loaded besides the items: of their descendants, then of their dependencies. */
export function getPublicationListedSummaries({
    descendants,
    dependants,
}: Pick<PublicationDialogStore, 'descendants' | 'dependants'>): ContentSummary[] {
    return descendants.length > 0 ? [...descendants, ...dependants] : dependants;
}

/**
 * The given ids that can be unticked: the dependencies and descendants that are not required.
 * A main item never is.
 */
export function getPublicationExcludableIds(ids: ContentId[], state: PublicationDialogStore): ContentId[] {
    return filterExcludableIds(ids, getPublicationListedIds(state), state.requiredDependantIds);
}

/**
 * What stands in the way of publishing the item, by the given checks. Empty when nothing
 * does. Who can only request publishing is not held back by what they cannot publish, so
 * that is no blocker for them.
 */
export function getPublicationItemBlockers(
    id: ContentId,
    checks: PublicationChecks,
    capability: PublicationCapability,
): PublicationItemBlocker[] {
    const blockers = resolvePublishBlockers(id, checks);

    return capability === 'request' ? blockers.filter((blocker) => blocker !== 'no-permission') : blockers;
}

/** True when "Exclude" can untick some of the in progress items. The others stay listed. */
export const $isPublicationInProgressExcludable = computed(
    $publicationDialog,
    (state): boolean => getPublicationExcludableIds(state.inProgressIds, state).length > 0,
);

/** True when "Exclude" can untick some of the invalid items. The others stay listed. */
export const $isPublicationInvalidExcludable = computed(
    $publicationDialog,
    (state): boolean => getPublicationExcludableIds(state.invalidIds, state).length > 0,
);

/** True when "Exclude" can untick some of the items the user cannot publish. The others stay listed. */
export const $isPublicationNotPublishableExcludable = computed(
    $publicationDialog,
    (state): boolean => getPublicationExcludableIds(state.notPublishableIds, state).length > 0,
);

/**
 * True when a check fails: something listed, a main item or a dependency, is in progress,
 * invalid, or not the user's to publish. Publishing is not possible then; requesting is.
 */
export const $hasPublicationFailedChecks = computed($publicationDialog, hasFailedCheck);

/** True when a schedule can be set, i.e. when an item to publish is offline or has expired. */
export const $isPublicationSchedulable = computed($publicationDialog, ({ schedulable }): boolean => schedulable);

/**
 * What the user may do: publishing takes the permission on every ticked item, requesting a role
 * in the project. Right only once the dependencies are resolved.
 */
export const $publicationCapability = computed($publicationDialog, (state): PublicationCapability => {
    const { notPublishableIds } = state;
    const items = getPublicationIncludedItems(state);
    const canPublish = !items.some((item) => hasContentIdInIds(item.getContentId(), notPublishableIds));
    const canRequest = ProjectHelper.canRequestPublish();

    if (canPublish) return canRequest ? 'publish-request' : 'publish';

    return canRequest ? 'request' : 'none';
});

/**
 * The checks as the user is told about them. Who can only request publishing is not held back
 * by what they cannot publish, so that check counts nothing for them.
 */
export const $publicationCheckCounts = computed(
    [$publicationDialog, $publicationCapability],
    ({ inProgressIds, invalidIds, notPublishableIds }, capability): PublicationCheckCounts => ({
        inProgress: inProgressIds.length,
        invalid: invalidIds.length,
        notPublishable: capability === 'request' ? 0 : notPublishableIds.length,
    }),
);

/**
 * How many of the items to publish fail no check, each counted once. As with the counts above,
 * what cannot be published holds nothing back for who can only request publishing.
 */
export const $publicationReadyCount = computed(
    [$publicationDialog, $publicationCapability],
    ({ publishableIds, excludedDependantIds, inProgressIds, invalidIds, notPublishableIds }, capability): number => {
        const heldIds = [...excludedDependantIds, ...inProgressIds, ...invalidIds];
        if (capability !== 'request') heldIds.push(...notPublishableIds);

        return publishableIds.filter((id) => !hasContentIdInIds(id, heldIds)).length;
    },
);

/**
 * True when the user may go on to the next step. A failed check stands in the way only when
 * they cannot request publishing: a request can be created whatever the checks say.
 */
export const $isPublicationNextAllowed = computed(
    [$publicationDialog, $isPublicationSelectionSynced, $publicationPublishableCount, $publicationCapability],
    (state, isSelectionSynced, publishableCount, capability): boolean => {
        if (hasBlocker(state, isSelectionSynced, publishableCount)) return false;

        const canRequest = capability === 'request' || capability === 'publish-request';

        return canRequest || !hasFailedCheck(state);
    },
);

/** True when "Publish now" is shown: the user can publish. Not before the first answer tells. */
export const $isPublicationPublishNowShown = computed(
    [$publicationDialog, $publicationCapability],
    ({ loaded }, capability): boolean => loaded && (capability === 'publish' || capability === 'publish-request'),
);

/** True when the items can be published right away: nothing stands in the way and every check passes. */
export const $isPublicationPublishNowAllowed = computed(
    [$publicationDialog, $isPublicationSelectionSynced, $publicationPublishableCount],
    (state, isSelectionSynced, publishableCount): boolean =>
        !hasBlocker(state, isSelectionSynced, publishableCount) && !hasFailedCheck(state),
);

// *
// * Internal
// *

type FilterState = Pick<PublicationDialogStore, 'checkFilter' | keyof PublishChecks>;

// Tells whether the filter lists an id, i.e. it fails the filter's check. Any id without a filter.
function createFilterTest(state: FilterState): (id: ContentId) => boolean {
    if (state.checkFilter == null) return () => true;

    const keys = new Set(getFailingIds(state, state.checkFilter).map((id) => id.toString()));

    return (id) => keys.has(id.toString());
}

// Those of the given ids that the filter lists. All of them without a filter.
function keepFiltered(ids: ContentId[], state: FilterState): ContentId[] {
    return state.checkFilter != null ? ids.filter(createFilterTest(state)) : ids;
}

// True when something stands in the way of going on, whatever the user may do: the items are not
// resolved, the selection is not applied, there is nothing to publish, or the dialog is being
// submitted already.
function hasBlocker(
    { loading, failed, submitting }: PublicationDialogStore,
    isSelectionSynced: boolean,
    publishableCount: number,
): boolean {
    if (loading || failed || submitting != null || !isSelectionSynced) return true;

    return publishableCount === 0;
}

// True when something listed is in progress, invalid, or not the user's to publish.
function hasFailedCheck({ inProgressIds, invalidIds, notPublishableIds }: PublicationDialogStore): boolean {
    return inProgressIds.length > 0 || invalidIds.length > 0 || notPublishableIds.length > 0;
}
