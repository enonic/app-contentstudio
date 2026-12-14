// Commands behind the buttons of the check warnings of the publication dialog.

import type { ContentId } from '../../../../../app/content/ContentId';
import { markAsReady } from '../../../../entities/content/api/publish.api';
import { i18n } from '../../../../shared/i18n';
import { uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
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
 * Marks the in progress items as ready, tells the outcome in a toast and resolves again.
 * The dialog shows as loading from the start, so nothing else can be changed meanwhile.
 */
export async function markPublicationInProgressAsReady(): Promise<void> {
    const { inProgressIds, loading } = $publicationDialog.get();
    if (loading || inProgressIds.length === 0) return;

    const sessionId = getPublicationDialogSessionId();
    $publicationDialog.setKey('loading', true);

    const result = await markAsReady(inProgressIds);

    // The dialog was closed or opened again meanwhile: its state is no longer ours to touch.
    if (sessionId !== getPublicationDialogSessionId()) return;

    if (result.isErr()) {
        notifyError(i18n('notify.item.markedAsReady.error', inProgressIds.length));
        $publicationDialog.setKey('loading', false);
        return;
    }

    notifyInfo(getMarkedAsReadyMessage(inProgressIds));
    await loadPublicationDialogData();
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

// Names the item when it is a single one, else tells how many were marked.
function getMarkedAsReadyMessage(ids: ContentId[]): string {
    if (ids.length > 1) return i18n('notify.item.markedAsReady.multiple', ids.length);

    const state = $publicationDialog.get();
    const item = [...state.items, ...getPublicationListedSummaries(state)].find((summary) =>
        summary.getContentId().equals(ids[0]),
    );
    const label = item?.getDisplayName() || item?.getPath()?.toString() || ids[0].toString();

    return i18n('notify.item.markedAsReady', label);
}
