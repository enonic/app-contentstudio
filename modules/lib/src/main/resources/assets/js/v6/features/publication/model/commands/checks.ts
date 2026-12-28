// Commands behind the buttons of the check warnings of the publication dialog.

import type { ContentId } from '../../../../../app/content/ContentId';
import { uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { startMarkAsReadyTask } from '../../../shared/publication/markAsReadyTask';
import {
    $publicationDialog,
    getPublicationExcludableIds,
    getPublicationListedSummaries,
} from '../publicationDialog.store';
import { loadPublicationDialogData } from './load';
import { getPublicationDialogSessionId } from './open';

/** Unticks the in progress items that can be unticked. The others stay listed. */
export function excludePublicationInProgress(): void {
    excludeDependants($publicationDialog.get().inProgressIds);
}

/** Unticks the invalid items that can be unticked. The others stay listed. */
export function excludePublicationInvalid(): void {
    excludeDependants($publicationDialog.get().invalidIds);
}

/** Unticks the items the user cannot publish that can be unticked. The others stay listed. */
export function excludePublicationNotPublishable(): void {
    excludeDependants($publicationDialog.get().notPublishableIds);
}

/**
 * Marks the in progress items as ready in a task on the server, which tells the outcome in a
 * toast, and resolves again once it ends. The dialog shows as loading from the start, so
 * nothing else can be changed meanwhile, and the progress of the task once the server took it.
 */
export async function markPublicationInProgressAsReady(): Promise<void> {
    const state = $publicationDialog.get();
    const { inProgressIds, loading } = state;
    if (loading || inProgressIds.length === 0) return;

    const sessionId = getPublicationDialogSessionId();
    // The dialog was closed or opened again meanwhile: its state is no longer ours to touch.
    const isSameSession = (): boolean => sessionId === getPublicationDialogSessionId();

    $publicationDialog.set({ ...state, loading: true, markingAsReady: true });

    const taskId = await startMarkAsReadyTask(inProgressIds, {
        listed: [...state.items, ...getPublicationListedSummaries(state)],
        onEnd: () => {
            if (!isSameSession()) return;

            $publicationDialog.set({
                ...$publicationDialog.get(),
                markingAsReady: false,
                markAsReadyTaskId: undefined,
            });
            void loadPublicationDialogData();
        },
    });
    if (!isSameSession()) return;

    if (taskId == null) {
        $publicationDialog.set({ ...$publicationDialog.get(), loading: false, markingAsReady: false });
        return;
    }

    $publicationDialog.setKey('markAsReadyTaskId', taskId);
}

// *
// * Internal
// *

// Unticks those of the given items that can be unticked and applies it at once, with no apply
// step, then resolves again. Does nothing when none of them can.
function excludeDependants(ids: ContentId[]): void {
    const state = $publicationDialog.get();
    const excludableIds = getPublicationExcludableIds(ids, state);
    if (excludableIds.length === 0) return;

    $publicationDialog.set({
        ...state,
        excludedDependantIds: uniqueIds([...state.excludedDependantIds, ...excludableIds]),
        appliedExcludedDependantIds: uniqueIds([...state.appliedExcludedDependantIds, ...excludableIds]),
    });
    void loadPublicationDialogData();
}
