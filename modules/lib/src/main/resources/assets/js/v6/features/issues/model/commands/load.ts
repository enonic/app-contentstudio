// Commands that resolve the items of the issue and their dependencies, and what the saves
// need of a resolve: queue one, replay a queued one, invalidate the running one.

import { type ContentId } from '../../../../../app/content/ContentId';
import type { Issue } from '../../../../../app/issue/Issue';
import type { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { fetchContentSummaries } from '../../../../entities/content';
import {
    DEPENDANT_LOAD_SIZE,
    createDependantWindowLoader,
    fetchDependantWindowSlice,
    orderSummariesByIds,
} from '../../../../entities/content/lib/dependantWindow';
import { resolveAppliedPublishDependencies } from '../../../../entities/content/lib/publishDependencies';
import {
    findUnreachedIds,
    hasHideableExcludedDependants,
    pruneExcludedDependantIds,
} from '../../../../shared/lib/cms/content/dependantsSelection';
import { isDraftSelectionSynced } from '../../../../shared/lib/cms/content/draftSelection';
import { hasContentIdInIds, isIdsEqual, uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { resolvePublishChecks, type PublishChecks } from '../../../../shared/lib/cms/content/publishChecks';
import { notifyError } from '../../../../shared/notifications';
import { joinMarkAsReadyTask } from '../../../shared/publication/markAsReadyTask';
import {
    $issueDialogDetails,
    $issueDialogDetailsIssue,
    $showIssueDialogDetailsExcludedDependants,
    getIssueContext,
    type IssueDialogDetailsStore,
} from '../issueDialogDetails.store';

export const loadIssueDialogItems = async (issue?: Issue, options: IssueDialogItemsOptions = {}): Promise<void> => {
    const { forceReload = false, allowWhileUpdating = false } = options;
    const state = $issueDialogDetails.get();
    const targetIssue = issue ?? state.issue;

    if (!targetIssue) {
        return;
    }

    if (state.itemsUpdating && !allowWhileUpdating) {
        if (state.issueId === targetIssue.getId()) {
            queuedIssueDialogItemsReloadIssueId = state.issueId;
        }
        return;
    }

    const publishRequest = targetIssue.getPublishRequest();
    const itemIds = publishRequest?.getItemsIds() ?? [];
    const serverExcludeChildrenIds = publishRequest?.getExcludeChildrenIds() ?? [];
    const serverExcludedDependantIds = publishRequest?.getExcludeIds() ?? [];

    if (itemIds.length === 0) {
        $issueDialogDetails.set({
            ...$issueDialogDetails.get(),
            itemsLoading: false,
            itemsError: false,
            items: [],
            excludeChildrenIds: [],
            dependants: [],
            dependantIds: [],
            dependantWindow: 0,
            excludedDependantIds: [],
            requiredDependantIds: [],
            ...NO_CHECKS,
            appliedExcludeChildrenIds: [],
            appliedExcludedDependantIds: [],
            serverExcludeChildrenIds: [],
            serverExcludedDependantIds: [],
        });
        syncShowExcludedDependants();
        return;
    }

    const requestId = ++dependenciesRequestId;
    const currentState = $issueDialogDetails.get();
    const isSameIssue = !!currentState.issue && currentState.issue.getId() === targetIssue.getId();
    const existingItemIds = isSameIssue ? currentState.items.map((item) => item.getContentId()) : [];
    const canReuseItems = isSameIssue && existingItemIds.length > 0 && isIdsEqual(existingItemIds, itemIds);
    const shouldFetchItems = !canReuseItems || forceReload;

    // Compared on issueId rather than `isSameIssue`: the latter needs `currentState.issue`, which
    // is undefined on the list-backed path.
    const hasStagedSelection = currentState.issueId === targetIssue.getId() && !isDraftSelectionSynced(currentState);
    // Compare full server selections. The visible applied list may have lost exclusions while
    // children were off, so it cannot identify whether this reload came from another editor.
    const baselineRequest = options.expectedPublishRequest;
    const baselineExcludeChildrenIds =
        baselineRequest?.getExcludeChildrenIds() ?? currentState.serverExcludeChildrenIds;
    const baselineExcludedDependantIds = baselineRequest?.getExcludeIds() ?? currentState.serverExcludedDependantIds;
    const keepDraft =
        hasStagedSelection &&
        isIdsEqual(baselineExcludeChildrenIds, serverExcludeChildrenIds) &&
        isIdsEqual(baselineExcludedDependantIds, serverExcludedDependantIds);
    // Rebase the user's visible edits onto the full saved selection. An exclusion hidden by a
    // child toggle must return to the draft when that child is included again.
    const rebasedDraftIds = mergePersistedDependantExclusions(
        serverExcludedDependantIds,
        currentState.appliedExcludedDependantIds,
        currentState.excludedDependantIds,
    );

    $issueDialogDetails.set({
        ...currentState,
        itemsLoading: true,
        itemsError: false,
        items: canReuseItems ? currentState.items : [],
        dependants: isSameIssue ? currentState.dependants : [],
        dependantIds: isSameIssue ? currentState.dependantIds : [],
        dependantWindow: isSameIssue ? currentState.dependantWindow : 0,
        requiredDependantIds: isSameIssue ? currentState.requiredDependantIds : [],
        ...(!isSameIssue && NO_CHECKS),
        excludeChildrenIds: keepDraft ? currentState.excludeChildrenIds : serverExcludeChildrenIds,
        excludedDependantIds: keepDraft ? rebasedDraftIds : serverExcludedDependantIds,
        appliedExcludeChildrenIds: serverExcludeChildrenIds,
        appliedExcludedDependantIds: serverExcludedDependantIds,
        serverExcludeChildrenIds,
        serverExcludedDependantIds,
    });
    syncShowExcludedDependants();

    try {
        const items = shouldFetchItems ? await fetchContentSummaries(itemIds) : currentState.items;
        if (requestId !== dependenciesRequestId) {
            return;
        }

        const resolution = await resolveAppliedPublishDependencies({
            ids: itemIds,
            excludeChildrenIds: serverExcludeChildrenIds,
            excludedIds: serverExcludedDependantIds,
        });
        if (requestId !== dependenciesRequestId) {
            return;
        }

        if (resolution.isErr()) {
            console.error(resolution.error);
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                itemsLoading: false,
                itemsError: true,
            });
            notifyError(resolution.error.message);
            return;
        }

        const { maxResult, minResult } = resolution.value;

        // maxResult (no dependant exclusions) keeps excluded rows visible and re-includable.
        // What only an unticked dependency needed is left out: it is neither listed nor published.
        const maxDependantIds = maxResult.getDependants().filter((id) => !hasContentIdInIds(id, itemIds));
        const hiddenIds = findUnreachedIds(maxDependantIds, minResult.getDependants(), serverExcludedDependantIds);
        const allDependantIds = maxDependantIds.filter((id) => !hasContentIdInIds(id, hiddenIds));

        const firstWindow = await fetchDependantWindowSlice(allDependantIds, 0);
        if (requestId !== dependenciesRequestId) {
            return;
        }

        if (firstWindow.failed) {
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                itemsLoading: false,
                itemsError: true,
            });
            return;
        }

        const sortedItems = canReuseItems ? items : sortByIdOrder(items, itemIds);
        const sortedDependants = orderSummariesByIds(firstWindow.summaries, allDependantIds);
        const requiredDependantIds = minResult.getRequired().filter((id) => hasContentIdInIds(id, allDependantIds));

        // Prune from the latest state rather than the captured server values: an Apply that
        // advanced `applied*` while this reload was in flight must not be overwritten here.
        const latestState = $issueDialogDetails.get();
        $issueDialogDetails.set({
            ...latestState,
            items: sortedItems,
            dependants: sortedDependants,
            dependantIds: allDependantIds,
            dependantWindow: Math.min(DEPENDANT_LOAD_SIZE, allDependantIds.length),
            requiredDependantIds,
            ...resolvePublishChecks(minResult),
            publishableIds: minResult.getPublishable(),
            rowChecks: resolvePublishChecks(maxResult),
            excludeChildrenIds: latestState.excludeChildrenIds.filter((id) => hasContentIdInIds(id, itemIds)),
            appliedExcludeChildrenIds: latestState.appliedExcludeChildrenIds.filter((id) =>
                hasContentIdInIds(id, itemIds),
            ),
            excludedDependantIds: pruneExcludedDependantIds(
                latestState.excludedDependantIds,
                allDependantIds,
                requiredDependantIds,
            ),
            appliedExcludedDependantIds: pruneExcludedDependantIds(
                latestState.appliedExcludedDependantIds,
                allDependantIds,
                requiredDependantIds,
            ),
            itemsLoading: false,
            itemsError: false,
        });
        syncShowExcludedDependants();
        followRunningMarkAsReadyTask();
    } catch (error) {
        if (requestId !== dependenciesRequestId) {
            return;
        }
        console.error(error);
        $issueDialogDetails.set({
            ...$issueDialogDetails.get(),
            itemsLoading: false,
            itemsError: true,
        });
        notifyError(error?.message ?? String(error));
    }
};

export const loadMoreIssueDialogDependants = createDependantWindowLoader(
    $issueDialogDetails,
    () => dependenciesRequestId,
);

/** Resolves the items of the open issue again, though nothing of it changed. */
export function reloadIssueDialogItems(): Promise<void> {
    const issue = $issueDialogDetailsIssue.get();

    return issue ? loadIssueDialogItems(issue, { forceReload: true }) : Promise.resolve();
}

/** Makes the resolve that is running, if any, drop its result. */
export function invalidateIssueDialogItemsLoad(): void {
    dependenciesRequestId += 1;
}

/** Asks for a resolve of the given issue once the save that is running has ended. */
export function queueIssueDialogItemsReload(issueId: string): void {
    queuedIssueDialogItemsReloadIssueId = issueId;
}

// Runs the resolve that was asked for while the given issue was being saved, if there is one.
export const flushQueuedIssueDialogItemsReload = async (issueId: string): Promise<void> => {
    if (queuedIssueDialogItemsReloadIssueId !== issueId) {
        return;
    }
    queuedIssueDialogItemsReloadIssueId = undefined;

    const context = getIssueContext();
    if (context?.issueId === issueId) {
        await loadIssueDialogItems(context.issue, { forceReload: true });
    }
};

/** Drops the running resolve and the queued one: the view moved to another issue, or closed. */
export function cancelIssueDialogItemsLoad(): void {
    dependenciesRequestId += 1;
    queuedIssueDialogItemsReloadIssueId = undefined;
}

// The saved exclusions with the user's change applied: what was added to the applied ones, and
// the saved ones that were not removed. Saved exclusions the list does not show are kept.
export const mergePersistedDependantExclusions = (
    persistedIds: ContentId[],
    appliedIds: ContentId[],
    draftIds: ContentId[],
): ContentId[] => {
    const added = draftIds.filter((id) => !hasContentIdInIds(id, appliedIds));
    const removed = appliedIds.filter((id) => !hasContentIdInIds(id, draftIds));

    return uniqueIds([...added, ...persistedIds.filter((id) => !hasContentIdInIds(id, removed))]);
};

/**
 * Snap back to "show excluded" once nothing is excluded, so the toggle never lingers hidden.
 * Written here, not subscribed in the service: a listener would pin `$issueDialogDetails` mounted.
 */
export const syncShowExcludedDependants = (): void => {
    const { dependantIds, appliedExcludedDependantIds } = $issueDialogDetails.get();

    if (!hasHideableExcludedDependants(dependantIds, appliedExcludedDependantIds)) {
        $showIssueDialogDetailsExcludedDependants.set(true);
    }
};

// *
// * Internal
// *

type IssueDialogItemsOptions = {
    forceReload?: boolean;
    allowWhileUpdating?: boolean;
    expectedPublishRequest?: PublishRequest;
};

type ContentIdProvider = {
    getContentId(): ContentId;
};

// No failing check and nothing to publish: an issue not resolved yet, or one with no items.
const NO_CHECKS: PublishChecks & Pick<IssueDialogDetailsStore, 'publishableIds' | 'rowChecks'> = {
    invalidIds: [],
    inProgressIds: [],
    notPublishableIds: [],
    publishableIds: [],
    rowChecks: { invalidIds: [], inProgressIds: [], notPublishableIds: [] },
};

let dependenciesRequestId = 0;
let queuedIssueDialogItemsReloadIssueId: string | undefined;

// A task started before the view came back to the issue may still mark these items: the request
// waits for it as for one it started.
function followRunningMarkAsReadyTask(): void {
    const { inProgressIds, itemsUpdating } = $issueDialogDetails.get();
    if (itemsUpdating) return;

    const taskId = joinMarkAsReadyTask(inProgressIds, () => {
        const state = $issueDialogDetails.get();
        // The view left meanwhile, or ended already for a visit that waited for the same task.
        if (!state.issueId || !state.markingAsReady || state.markAsReadyTaskId !== taskId) return;

        $issueDialogDetails.set({ ...state, itemsUpdating: false, markingAsReady: false });
        queueIssueDialogItemsReload(state.issueId);
        void flushQueuedIssueDialogItemsReload(state.issueId);
    });
    if (taskId == null) return;

    $issueDialogDetails.set({
        ...$issueDialogDetails.get(),
        itemsUpdating: true,
        markingAsReady: true,
        markAsReadyTaskId: taskId,
    });
}

function sortByIdOrder<T extends ContentIdProvider>(items: T[], order: ContentId[]): T[] {
    if (items.length === 0 || order.length === 0) {
        return items;
    }

    const orderMap = new Map(order.map((id, index) => [id.toString(), index]));
    return items
        .map((item, index) => ({
            item,
            index,
            orderIndex: orderMap.get(item.getContentId().toString()),
        }))
        .sort((a, b) => {
            const aOrder = a.orderIndex;
            const bOrder = b.orderIndex;
            if (aOrder == null && bOrder == null) {
                return a.index - b.index;
            }
            if (aOrder == null) {
                return 1;
            }
            if (bOrder == null) {
                return -1;
            }
            return aOrder - bOrder;
        })
        .map((entry) => entry.item);
}
