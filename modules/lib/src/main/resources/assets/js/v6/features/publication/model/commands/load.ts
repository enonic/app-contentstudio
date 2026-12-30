// Commands that load the descendants and the dependencies of the items listed in the
// publication dialog. The server resolves the ids; their summaries are then loaded a window
// at a time.

import { okAsync, type ResultAsync } from 'neverthrow';
import type { AppError } from '@enonic/ui-utils';
import type { ContentId } from '../../../../../app/content/ContentId';
import type { ResolvePublishDependenciesResult } from '../../../../../app/resource/ResolvePublishDependenciesResult';
import { findIdsByParents } from '../../../../entities/content/api/publish.api';
import {
    createDependantWindowLoader,
    DEPENDANT_LOAD_SIZE,
    fetchDependantWindowSlice,
    orderSummariesByIds,
} from '../../../../entities/content/lib/dependantWindow';
import { resolveAppliedPublishDependencies } from '../../../../entities/content/lib/publishDependencies';
import { $config } from '../../../../shared/config/config.store';
import { findUnreachedIds, pruneExcludedDependantIds } from '../../../../shared/lib/cms/content/dependantsSelection';
import { groupDescendantsByRoot } from '../../../../shared/lib/cms/content/descendantGroups';
import { hasContentIdInIds, uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { resolvePublishChecks } from '../../../../shared/lib/cms/content/publishChecks';
import { createDebounce } from '../../../../shared/lib/timing/createDebounce';
import { joinMarkAsReadyTask } from '../../../shared/publication/markAsReadyTask';
import {
    $publicationCheckCounts,
    $publicationDialog,
    getPublicationFilteredIds,
    getPublicationIncludedItems,
    getPublicationListedIds,
    getPublicationRowlessItemIds,
    type PublicationChecks,
    type PublicationDialogStore,
} from '../publicationDialog.store';

/**
 * Resolves the dependencies of the ticked items with the applied selection and loads their first
 * window. The list shown stays in place until the answer arrives.
 * - With `excludeDependencies` set, a dependency met for the first time starts unticked.
 * - With "Publish tree", the descendants of the ticked items are listed under their item, and
 *   only the rest among the dependencies.
 * - A filter stays, with its first window loaded, until nothing fails its check.
 */
export async function loadPublicationDialogData(): Promise<void> {
    // This load answers for whatever a waiting one was asked for.
    loadPublicationDialogDataDebounced.cancel();

    const currentRun = ++runId;
    const state = $publicationDialog.get();
    const { tree, excludedItemIds, hiddenDependantIds } = state;
    const listedIds = getPublicationListedIds(state);
    const ids = getPublicationIncludedItems(state).map((item) => item.getContentId());
    const excludeChildrenIds = state.excludeChildrenIds.filter((id) => hasContentIdInIds(id, ids));
    const isExcludedByDefault = $config.get().excludeDependencies;

    if (ids.length === 0) return;

    patchDialog({ loading: true, failed: false });

    try {
        // Asked for right away, so it runs while the dependencies are resolved. Only the ticked
        // items that bring their children along are asked about.
        const descendantsRequest =
            tree || isExcludedByDefault
                ? findIdsByParents(ids.filter((id) => !hasContentIdInIds(id, excludeChildrenIds)))
                : okAsync<DescendantsByRoot, AppError>(new Map());

        // The children just included are unticked no more. Known before the dependencies are
        // resolved, so the server is asked with what is left.
        if (state.childrenToTickRootIds.length > 0) {
            const childrenByRoot = await descendantsRequest;
            if (currentRun !== runId) return;
            if (childrenByRoot.isErr()) return markLoadFailed();

            tickPendingChildren(childrenByRoot.value);
        }

        const { appliedExcludedDependantIds } = $publicationDialog.get();

        // ? Every unticked item is sent as excluded: which of them a ticked one requires is only
        // ? known by the answer.
        const resolved = await resolveAppliedPublishDependencies({
            ids,
            excludeChildrenIds,
            excludedIds: [...appliedExcludedDependantIds, ...excludedItemIds],
            // An unticked item is no new dependency: it is not excluded by default, so it stays hidden.
            // Nor is one that was hidden: it comes back as it was, ticked.
            resolveMoreExcludedIds: isExcludedByDefault
                ? createDefaultExclusionsResolver(descendantsRequest, [
                      ...listedIds,
                      ...excludedItemIds,
                      ...hiddenDependantIds,
                  ])
                : undefined,
        });
        if (currentRun !== runId) return;
        if (resolved.isErr()) return markLoadFailed();

        const descendantsByRoot = await descendantsRequest;
        if (currentRun !== runId) return;
        if (descendantsByRoot.isErr()) return markLoadFailed();

        // `maxResult` has every dependency; `minResult` is the answer for the applied selection,
        // with the dependencies excluded by default (`moreExcludedIds`) added to it.
        // An unticked item is not an unticked dependency: it is listed among them only when required.
        const { maxResult, minResult, moreExcludedIds } = resolved.value;
        const hiddenIds = findUnreachedIds(maxResult.getDependants(), minResult.getDependants(), [
            ...appliedExcludedDependantIds,
            ...moreExcludedIds,
        ]);
        const allListedIds = maxResult.getDependants().filter((id) => !hasContentIdInIds(id, hiddenIds));
        const requiredDependantIds = minResult.getRequired();

        // An item with no row and nothing to publish fails no check: there is nothing to act on.
        const publishableIds = maxResult.getPublishable();
        const uncheckedIds = getPublicationRowlessItemIds(state).filter((id) => !hasContentIdInIds(id, publishableIds));
        const isChecked = (id: ContentId): boolean => !hasContentIdInIds(id, uncheckedIds);
        const minChecks = resolvePublishChecks(minResult);
        const checks: PublicationChecks = {
            invalidIds: minChecks.invalidIds.filter(isChecked),
            inProgressIds: minChecks.inProgressIds.filter(isChecked),
            notPublishableIds: minChecks.notPublishableIds.filter(isChecked),
        };

        // With "Publish tree" the descendants of the items are what is published, as the items
        // are: they are listed under their item. Otherwise they stay among the dependencies.
        // An unticked item that is required has its own row already: it stays a dependency.
        const descendantIdsByRoot = tree
            ? groupDescendantsByRoot(
                  ids,
                  descendantsByRoot.value,
                  allListedIds.filter((id) => !hasContentIdInIds(id, excludedItemIds)),
              )
            : new Map<string, ContentId[]>();
        const descendantIds = [...descendantIdsByRoot.values()].flat();
        const descendantKeys = new Set(descendantIds.map((id) => id.toString()));
        const dependantIds = allListedIds.filter((id) => !descendantKeys.has(id.toString()));
        const { checkFilter } = $publicationDialog.get();
        const filteredIds = getPublicationFilteredIds({ checkFilter, descendantIds, dependantIds, ...checks });

        const [dependants, descendants, filtered] = await Promise.all([
            fetchDependantWindowSlice(dependantIds, 0),
            fetchDependantWindowSlice(descendantIds, 0),
            fetchDependantWindowSlice(filteredIds, 0),
        ]);
        if (currentRun !== runId) return;
        if (dependants.failed || descendants.failed || filtered.failed) return markLoadFailed();

        patchDialog({
            loading: false,
            loaded: true,
            dependants: orderSummariesByIds(dependants.summaries, dependantIds),
            dependantIds,
            dependantWindow: Math.min(DEPENDANT_LOAD_SIZE, dependantIds.length),
            descendants: orderSummariesByIds(descendants.summaries, descendantIds),
            descendantIds,
            descendantIdsByRoot,
            descendantWindow: Math.min(DEPENDANT_LOAD_SIZE, descendantIds.length),
            hiddenDependantIds: hiddenIds,
            requiredDependantIds,
            ...checks,
            rowChecks: resolveRowChecks(maxResult, excludedItemIds),
            publishableIds: publishableIds.filter((id) => !hasContentIdInIds(id, hiddenIds)),
            schedulable: minResult.isSchedulable(),
            filtered: orderSummariesByIds(filtered.summaries, filteredIds),
            filteredWindow: Math.min(DEPENDANT_LOAD_SIZE, filteredIds.length),
            ...pruneExclusions(allListedIds, dependantIds, requiredDependantIds, moreExcludedIds),
        });
        dropSpentCheckFilter();
        followRunningMarkAsReadyTask();
    } catch (error) {
        console.error(error);
        if (currentRun === runId) markLoadFailed();
    }
}

/**
 * Runs the load once the calls stop for 100ms. For server events, which come in bursts;
 * the commands behind a click run the load directly.
 */
export const loadPublicationDialogDataDebounced = createDebounce(() => {
    // The task that marks as ready changes many items: the load at its end answers for them all.
    if ($publicationDialog.get().markingAsReady) return;

    void loadPublicationDialogData();
}, 100);

/**
 * Loads the next window of dependencies. Called when the list is scrolled to its end.
 * With a filter: the next window of what it lists.
 */
export function loadMorePublicationDependants(): Promise<void> {
    return isFiltered() ? loadMoreFiltered() : loadMoreDependants();
}

/**
 * Loads the next window of descendants. Called when the main list is scrolled to its end.
 * With a filter: the next window of what it lists.
 */
export function loadMorePublicationDescendants(): Promise<void> {
    return isFiltered() ? loadMoreFiltered() : loadMoreDescendants();
}

/** Makes the answer of a load that is still running be ignored, and drops one that is waiting. */
export function cancelPublicationDialogLoad(): void {
    loadPublicationDialogDataDebounced.cancel();
    runId += 1;
}

/**
 * Makes the answer of a filtered window that is still loading be ignored: the filter changed.
 * The next window does not wait for it.
 */
export function cancelPublicationFilteredLoad(): void {
    filterRunId += 1;
    loadMoreFiltered = createFilteredWindowLoader();
}

// *
// * Internal
// *

type Exclusions = Pick<PublicationDialogStore, 'excludedDependantIds' | 'appliedExcludedDependantIds' | 'showExcluded'>;

type ExclusionsResolver = (dependantIds: ContentId[]) => ResultAsync<ContentId[], AppError>;

// Every descendant of an item, by the id of that item.
type DescendantsByRoot = Map<string, ContentId[]>;

// Number of the latest load. An answer that belongs to an older number is dropped.
let runId = 0;

// Number of the latest change of filter. Added to the one above, it dates a filtered window.
let filterRunId = 0;

const loadMoreDependants = createDependantWindowLoader($publicationDialog, () => runId);

const loadMoreDescendants = createDependantWindowLoader(
    {
        get: () => {
            const { descendants, descendantIds, descendantWindow } = $publicationDialog.get();

            return { dependants: descendants, dependantIds: descendantIds, dependantWindow: descendantWindow };
        },
        set: ({ dependants, dependantWindow }) =>
            patchDialog({ descendants: dependants, descendantWindow: dependantWindow }),
    },
    () => runId,
);

let loadMoreFiltered = createFilteredWindowLoader();

function createFilteredWindowLoader(): () => Promise<void> {
    return createDependantWindowLoader(
        {
            get: () => {
                const state = $publicationDialog.get();
                const { filtered, filteredWindow } = state;

                return {
                    dependants: filtered,
                    dependantIds: getPublicationFilteredIds(state),
                    dependantWindow: filteredWindow,
                };
            },
            set: ({ dependants, dependantWindow }) =>
                patchDialog({ filtered: dependants, filteredWindow: dependantWindow }),
        },
        () => runId + filterRunId,
    );
}

const isFiltered = (): boolean => $publicationDialog.get().checkFilter != null;

function patchDialog(patch: Partial<PublicationDialogStore>): void {
    $publicationDialog.set({ ...$publicationDialog.get(), ...patch });
}

function markLoadFailed(): void {
    patchDialog({ loading: false, failed: true });
}

// The warning of the filter goes with the last item it counts, and the filter with it.
function dropSpentCheckFilter(): void {
    const { checkFilter } = $publicationDialog.get();
    if (checkFilter == null || $publicationCheckCounts.get()[checkFilter] > 0) return;

    patchDialog({ checkFilter: undefined, filtered: [], filteredWindow: 0 });
}

// A task started from an earlier run of the dialog may still mark these items: the dialog waits
// for it as for one it started.
function followRunningMarkAsReadyTask(): void {
    const { inProgressIds, markingAsReady } = $publicationDialog.get();
    if (markingAsReady) return;

    const taskId = joinMarkAsReadyTask(inProgressIds, () => {
        const { markingAsReady, markAsReadyTaskId } = $publicationDialog.get();
        // Closed meanwhile, or ended already for a run that waited for the same task.
        if (!markingAsReady || markAsReadyTaskId !== taskId) return;

        patchDialog({ markingAsReady: false });
        void loadPublicationDialogData();
    });

    if (taskId != null) patchDialog({ loading: true, markingAsReady: true, markAsReadyTaskId: taskId });
}

// Ticks the children of the items waiting for it, on screen and in the applied selection.
// An item that no longer brings its children along is not among the roots: nothing is ticked.
function tickPendingChildren(descendantsByRoot: DescendantsByRoot): void {
    const { childrenToTickRootIds, excludedDependantIds, appliedExcludedDependantIds } = $publicationDialog.get();
    const childIds = childrenToTickRootIds.flatMap((id) => descendantsByRoot.get(id.toString()) ?? []);
    const isNoChild = (id: ContentId): boolean => !hasContentIdInIds(id, childIds);

    patchDialog({
        childrenToTickRootIds: [],
        excludedDependantIds: excludedDependantIds.filter(isNoChild),
        appliedExcludedDependantIds: appliedExcludedDependantIds.filter(isNoChild),
    });
}

// The checks of every row. The answer without exclusions tells of the ticked items and of every
// dependency; an unticked item it does not reach keeps what was last known of it.
function resolveRowChecks(
    maxResult: ResolvePublishDependenciesResult,
    excludedItemIds: ContentId[],
): PublicationChecks {
    const { rowChecks } = $publicationDialog.get();
    const dependantIds = maxResult.getDependants();
    const checks = resolvePublishChecks(maxResult);
    const isKept = (id: ContentId): boolean =>
        hasContentIdInIds(id, excludedItemIds) && !hasContentIdInIds(id, dependantIds);

    return {
        invalidIds: [...checks.invalidIds, ...rowChecks.invalidIds.filter(isKept)],
        inProgressIds: [...checks.inProgressIds, ...rowChecks.inProgressIds.filter(isKept)],
        notPublishableIds: [...checks.notPublishableIds, ...rowChecks.notPublishableIds.filter(isKept)],
    };
}

// The dependencies to exclude by default: the ones not met before, so what the user ticked or
// unticked stays. The children of the items that bring theirs along are left ticked.
function createDefaultExclusionsResolver(
    descendantsRequest: ResultAsync<DescendantsByRoot, AppError>,
    knownIds: ContentId[],
): ExclusionsResolver {
    return (dependantIds) =>
        descendantsRequest.map((descendantsByRoot) => {
            const childKeys = new Set([...descendantsByRoot.values()].flat().map((id) => id.toString()));

            return dependantIds.filter((id) => !hasContentIdInIds(id, knownIds) && !childKeys.has(id.toString()));
        });
}

// Adds the exclusions made by default to the selection on screen and to the applied one, then
// drops the exclusions of dependencies that are gone from the list or have become required.
// With no dependency left applied there is nothing to hide, so the next one excluded stays
// listed. An excluded descendant is never hidden, so it does not count.
function pruneExclusions(
    listedIds: ContentId[],
    dependantIds: ContentId[],
    requiredIds: ContentId[],
    moreExcludedIds: ContentId[],
): Exclusions {
    const { excludedDependantIds, appliedExcludedDependantIds, showExcluded } = $publicationDialog.get();
    const prune = (excludedIds: ContentId[]): ContentId[] =>
        pruneExcludedDependantIds(uniqueIds([...excludedIds, ...moreExcludedIds]), listedIds, requiredIds);
    const appliedIds = prune(appliedExcludedDependantIds);
    const hasHideable = appliedIds.some((id) => hasContentIdInIds(id, dependantIds));

    return {
        excludedDependantIds: prune(excludedDependantIds),
        appliedExcludedDependantIds: appliedIds,
        showExcluded: showExcluded || !hasHideable,
    };
}
