// Commands behind the buttons of the check warnings of the publish or request dialog.

import type { ContentId } from '../../../../../app/content/ContentId';
import { markAsReady } from '../../../../entities/content/api/publish.api';
import { i18n } from '../../../../shared/i18n';
import { uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
import { $publishOrRequestDialog, getPublishOrRequestExcludableIds } from '../publishOrRequestDialog.store';
import { loadPublishOrRequestDialogData } from './load';
import { getPublishOrRequestDialogSessionId } from './open';

/** Unticks the in progress items that can be unticked. The others stay listed. */
export function excludePublishOrRequestInProgress(): void {
    excludeDependants($publishOrRequestDialog.get().inProgressIds);
}

/** Unticks the invalid items that can be unticked. The others stay listed. */
export function excludePublishOrRequestInvalid(): void {
    excludeDependants($publishOrRequestDialog.get().invalidIds);
}

/** Unticks the items the user cannot publish that can be unticked. The others stay listed. */
export function excludePublishOrRequestNotPublishable(): void {
    excludeDependants($publishOrRequestDialog.get().notPublishableIds);
}

/**
 * Marks the in progress items as ready, tells the outcome in a toast and resolves again.
 * The dialog shows as loading from the start, so nothing else can be changed meanwhile.
 */
export async function markPublishOrRequestInProgressAsReady(): Promise<void> {
    const { inProgressIds, loading } = $publishOrRequestDialog.get();
    if (loading || inProgressIds.length === 0) return;

    const sessionId = getPublishOrRequestDialogSessionId();
    $publishOrRequestDialog.setKey('loading', true);

    const result = await markAsReady(inProgressIds);

    // The dialog was closed or opened again meanwhile: its state is no longer ours to touch.
    if (sessionId !== getPublishOrRequestDialogSessionId()) return;

    if (result.isErr()) {
        notifyError(i18n('notify.item.markedAsReady.error', inProgressIds.length));
        $publishOrRequestDialog.setKey('loading', false);
        return;
    }

    notifyInfo(getMarkedAsReadyMessage(inProgressIds));
    await loadPublishOrRequestDialogData();
}

// *
// * Internal
// *

// Unticks those of the given items that can be unticked and applies it at once, with no apply
// step, then resolves again. Does nothing when none of them can.
function excludeDependants(ids: ContentId[]): void {
    const state = $publishOrRequestDialog.get();
    const excludableIds = getPublishOrRequestExcludableIds(ids, state);
    if (excludableIds.length === 0) return;

    $publishOrRequestDialog.set({
        ...state,
        excludedDependantIds: uniqueIds([...state.excludedDependantIds, ...excludableIds]),
        appliedExcludedDependantIds: uniqueIds([...state.appliedExcludedDependantIds, ...excludableIds]),
    });
    void loadPublishOrRequestDialogData();
}

// Names the item when it is a single one, else tells how many were marked.
function getMarkedAsReadyMessage(ids: ContentId[]): string {
    if (ids.length > 1) return i18n('notify.item.markedAsReady.multiple', ids.length);

    const { items, dependants } = $publishOrRequestDialog.get();
    const item = [...items, ...dependants].find((summary) => summary.getContentId().equals(ids[0]));
    const label = item?.getDisplayName() || item?.getPath()?.toString() || ids[0].toString();

    return i18n('notify.item.markedAsReady', label);
}
