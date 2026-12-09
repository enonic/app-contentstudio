// Commands that load the dependencies of the items listed in the publication dialog.
// The server resolves the ids; their summaries are then loaded a window at a time.

import type { ContentId } from '../../../../../app/content/ContentId';
import {
    createDependantWindowLoader,
    DEPENDANT_LOAD_SIZE,
    fetchDependantWindowSlice,
    orderSummariesByIds,
} from '../../../../entities/content/lib/dependantWindow';
import { resolveAppliedPublishDependencies } from '../../../../entities/content/lib/publishDependencies';
import { pruneExcludedDependantIds } from '../../../../shared/lib/cms/content/dependantsSelection';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { createDebounce } from '../../../../shared/lib/timing/createDebounce';
import {
    $publicationDialog,
    getPublicationIncludedItems,
    type PublicationDialogStore,
} from '../publicationDialog.store';

/**
 * Resolves the dependencies of the ticked items with the applied selection and loads their first
 * window. The list shown stays in place until the answer arrives.
 */
export async function loadPublicationDialogData(): Promise<void> {
    // This load answers for whatever a waiting one was asked for.
    loadPublicationDialogDataDebounced.cancel();

    const currentRun = ++runId;
    const state = $publicationDialog.get();
    const { excludedItemIds, appliedExcludedDependantIds } = state;
    const ids = getPublicationIncludedItems(state).map((item) => item.getContentId());

    if (ids.length === 0) return;

    patchDialog({ loading: true, failed: false });

    try {
        // ? Every unticked item is sent as excluded: which of them a ticked one requires is only
        // ? known by the answer.
        const resolved = await resolveAppliedPublishDependencies({
            ids,
            excludeChildrenIds: state.excludeChildrenIds.filter((id) => hasContentIdInIds(id, ids)),
            excludedIds: [...appliedExcludedDependantIds, ...excludedItemIds],
        });
        if (currentRun !== runId) return;
        if (resolved.isErr()) return markLoadFailed();

        // `maxResult` has every dependency; `minResult` is the answer for the applied selection.
        // An unticked item is not an unticked dependency: it is listed among them only when required.
        const { maxResult, minResult } = resolved.value;
        const hiddenIds = findUnreachedIds(
            maxResult.getDependants(),
            minResult.getDependants(),
            appliedExcludedDependantIds,
        );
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
            ...pruneExclusions(dependantIds, requiredDependantIds),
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

// Drops the exclusions of dependencies that are gone from the list or have become required.
// With none left applied there is nothing to hide, so the next one excluded stays listed.
function pruneExclusions(dependantIds: ContentId[], requiredIds: ContentId[]): Exclusions {
    const { excludedDependantIds, appliedExcludedDependantIds, showExcluded } = $publicationDialog.get();
    const appliedIds = pruneExcludedDependantIds(appliedExcludedDependantIds, dependantIds, requiredIds);

    return {
        excludedDependantIds: pruneExcludedDependantIds(excludedDependantIds, dependantIds, requiredIds),
        appliedExcludedDependantIds: appliedIds,
        showExcluded: showExcluded || appliedIds.length === 0,
    };
}
