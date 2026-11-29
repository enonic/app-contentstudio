// Commands that load the dependencies of the items listed in the publication dialog.
// The server resolves the ids; their summaries are then loaded a window at a time.

import type { ResultAsync } from 'neverthrow';
import type { AppError } from '@enonic/ui-utils';
import type { ContentId } from '../../../../../app/content/ContentId';
import { findIdsByParents } from '../../../../entities/content/api/publish.api';
import {
    createDependantWindowLoader,
    DEPENDANT_LOAD_SIZE,
    fetchDependantWindowSlice,
    orderSummariesByIds,
} from '../../../../entities/content/lib/dependantWindow';
import { resolveAppliedPublishDependencies } from '../../../../entities/content/lib/publishDependencies';
import { $config } from '../../../../shared/config/config.store';
import { pruneExcludedDependantIds } from '../../../../shared/lib/cms/content/dependantsSelection';
import { hasContentIdInIds, uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { createDebounce } from '../../../../shared/lib/timing/createDebounce';
import {
    $publicationDialog,
    getPublicationIncludedItems,
    type PublicationDialogStore,
} from '../publicationDialog.store';

/**
 * Resolves the dependencies of the ticked items with the applied selection and loads their first
 * window. The list shown stays in place until the answer arrives. With `excludeDependencies` set,
 * a dependency listed for the first time starts unticked.
 */
export async function loadPublicationDialogData(): Promise<void> {
    // This load answers for whatever a waiting one was asked for.
    loadPublicationDialogDataDebounced.cancel();

    const currentRun = ++runId;
    const state = $publicationDialog.get();
    const { excludedItemIds, appliedExcludedDependantIds, dependantIds: listedIds } = state;
    const ids = getPublicationIncludedItems(state).map((item) => item.getContentId());
    const excludeChildrenIds = state.excludeChildrenIds.filter((id) => hasContentIdInIds(id, ids));

    if (ids.length === 0) return;

    patchDialog({ loading: true, failed: false });

    try {
        // ? Every unticked item is sent as excluded: which of them a ticked one requires is only
        // ? known by the answer.
        const resolved = await resolveAppliedPublishDependencies({
            ids,
            excludeChildrenIds,
            excludedIds: [...appliedExcludedDependantIds, ...excludedItemIds],
            // An unticked item is no new dependency: it is not excluded by default, so it stays hidden.
            resolveMoreExcludedIds: $config.get().excludeDependencies
                ? createDefaultExclusionsResolver(ids, excludeChildrenIds, [...listedIds, ...excludedItemIds])
                : undefined,
        });
        if (currentRun !== runId) return;
        if (resolved.isErr()) return markLoadFailed();

        // `maxResult` has every dependency; `minResult` is the answer for the applied selection,
        // with the dependencies excluded by default (`moreExcludedIds`) added to it.
        // An unticked item is not an unticked dependency: it is listed among them only when required.
        const { maxResult, minResult, moreExcludedIds } = resolved.value;
        const hiddenIds = findUnreachedIds(maxResult.getDependants(), minResult.getDependants(), [
            ...appliedExcludedDependantIds,
            ...moreExcludedIds,
        ]);
        const dependantIds = maxResult.getDependants().filter((id) => !hasContentIdInIds(id, hiddenIds));
        const requiredDependantIds = minResult.getRequired();
        const invalidIds = minResult.getInvalid();

        const { summaries, failed } = await fetchDependantWindowSlice(dependantIds, 0);
        if (currentRun !== runId) return;
        if (failed) return markLoadFailed();

        patchDialog({
            loading: false,
            loaded: true,
            dependants: orderSummariesByIds(summaries, dependantIds),
            dependantIds,
            dependantWindow: Math.min(DEPENDANT_LOAD_SIZE, dependantIds.length),
            requiredDependantIds,
            invalidIds,
            inProgressIds: minResult.getInProgress().filter((id) => !hasContentIdInIds(id, invalidIds)),
            notPublishableIds: minResult.getNotPublishable(),
            publishableIds: maxResult.getPublishable().filter((id) => !hasContentIdInIds(id, hiddenIds)),
            schedulable: minResult.isSchedulable(),
            ...pruneExclusions(dependantIds, requiredDependantIds, moreExcludedIds),
        });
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
    void loadPublicationDialogData();
}, 100);

/** Loads the next window of dependencies. Called when the list is scrolled to its end. */
export const loadMorePublicationDependants = createDependantWindowLoader($publicationDialog, () => runId);

/** Makes the answer of a load that is still running be ignored, and drops one that is waiting. */
export function cancelPublicationDialogLoad(): void {
    loadPublicationDialogDataDebounced.cancel();
    runId += 1;
}

// *
// * Internal
// *

type Exclusions = Pick<PublicationDialogStore, 'excludedDependantIds' | 'appliedExcludedDependantIds' | 'showExcluded'>;

type ExclusionsResolver = (dependantIds: ContentId[]) => ResultAsync<ContentId[], AppError>;

// Number of the latest load. An answer that belongs to an older number is dropped.
let runId = 0;

function patchDialog(patch: Partial<PublicationDialogStore>): void {
    $publicationDialog.set({ ...$publicationDialog.get(), ...patch });
}

function markLoadFailed(): void {
    patchDialog({ loading: false, failed: true });
}

// Dependencies the server no longer reaches and the user did not untick: they were only needed
// by something that is unticked now, so they are neither listed nor published.
function findUnreachedIds(allIds: ContentId[], reachedIds: ContentId[], excludedIds: ContentId[]): ContentId[] {
    return allIds.filter((id) => !hasContentIdInIds(id, reachedIds) && !hasContentIdInIds(id, excludedIds));
}

// The dependencies to exclude by default: the ones not listed before, so what the user ticked or
// unticked stays. The children of the items that bring theirs along are left ticked.
function createDefaultExclusionsResolver(
    ids: ContentId[],
    excludeChildrenIds: ContentId[],
    listedIds: ContentId[],
): ExclusionsResolver {
    // Asked for right away, so it runs while the dependencies are resolved.
    const childrenIds = findIdsByParents(ids.filter((id) => !hasContentIdInIds(id, excludeChildrenIds)));

    return (dependantIds) =>
        childrenIds.map((children) =>
            dependantIds.filter((id) => !hasContentIdInIds(id, listedIds) && !hasContentIdInIds(id, children)),
        );
}

// Adds the exclusions made by default to the selection on screen and to the applied one, then
// drops the exclusions of dependencies that are gone from the list or have become required.
// With none left applied there is nothing to hide, so the next one excluded stays listed.
function pruneExclusions(
    dependantIds: ContentId[],
    requiredIds: ContentId[],
    moreExcludedIds: ContentId[],
): Exclusions {
    const { excludedDependantIds, appliedExcludedDependantIds, showExcluded } = $publicationDialog.get();
    const prune = (excludedIds: ContentId[]): ContentId[] =>
        pruneExcludedDependantIds(uniqueIds([...excludedIds, ...moreExcludedIds]), dependantIds, requiredIds);
    const appliedIds = prune(appliedExcludedDependantIds);

    return {
        excludedDependantIds: prune(excludedDependantIds),
        appliedExcludedDependantIds: appliedIds,
        showExcluded: showExcluded || appliedIds.length === 0,
    };
}
