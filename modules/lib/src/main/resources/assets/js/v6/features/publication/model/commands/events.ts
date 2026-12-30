// Commands that bring into the publication dialog what changed on the server while it is
// open. Only the main items are patched here; everything else on screen comes with the reload.
// The reload leaves the unticked main items out, so their checks are asked for here.

import type { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { fetchContentSummaries } from '../../../../entities/content';
import { resolvePublishDependencies } from '../../../../entities/content/api/publish.api';
import { hasContentById, hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { findContentIdsWithCreatedDescendants } from '../../../../shared/lib/cms/content/paths';
import { patchContentItemsByContentId } from '../../../../shared/lib/cms/content/trackedItems';
import { isMarkAsReadyEcho } from '../../../shared/publication/markAsReadyTask';
import {
    $publicationDialog,
    getPublicationIncludedItems,
    getPublicationListedIds,
    type PublicationDialogStore,
} from '../publicationDialog.store';
import { loadPublicationDialogDataDebounced } from './load';
import { closePublicationDialog, getPublicationDialogSessionId } from './open';

/**
 * Takes the new version of the contents that changed. Resolves again when any of them is listed,
 * as a main item, a descendant or a dependency, or lies under a main item that brings its
 * children along: it may be one to publish from now on. The others do not concern the dialog.
 */
export function applyPublicationContentChanges(changed: readonly ContentSummary[]): void {
    const state = $publicationDialog.get();
    const listedIds = getPublicationListedIds(state);
    const isDependencyChanged = changed.some((item) => hasContentIdInIds(item.getContentId(), listedIds));
    const isChildChanged = findContentIdsWithCreatedDescendants(getItemsWithChildren(state), changed).length > 0;
    const isMainItemChanged = patchItems(changed);
    const changedIds = changed.map((item) => item.getContentId());
    // The load at the end of the task that marked them as ready answered for these already.
    const isEcho = isMarkAsReadyEcho(state.markAsReadyTaskId, changedIds);

    if (!isEcho && (isMainItemChanged || isDependencyChanged || isChildChanged)) loadPublicationDialogDataDebounced();
    void refreshUntickedItemChecks(changedIds);
}

/**
 * Takes the new version of the contents that were unpublished and always resolves again: one
 * that is not listed has something to publish again, so it may be a dependency from now on.
 */
export function applyPublicationUnpublishedContents(unpublished: readonly ContentSummary[]): void {
    patchItems(unpublished);
    loadPublicationDialogDataDebounced();
}

/**
 * Resolves again when the permissions of a listed content changed, as that may change whether
 * the user can publish it. There is no new version to take: the items show nothing about it.
 */
export function applyPublicationPermissionChanges(changedIds: readonly ContentId[]): void {
    const state = $publicationDialog.get();
    const listedIds = getPublicationListedIds(state);
    const isListed = (id: ContentId): boolean => hasContentById(id, state.items) || hasContentIdInIds(id, listedIds);

    if (changedIds.some(isListed)) loadPublicationDialogDataDebounced();
    void refreshUntickedItemChecks(changedIds);
}

/**
 * Drops the main items that were deleted or archived, and closes the dialog when no ticked one
 * is left. Resolves again when any of the contents was listed; a dependency goes away with that
 * answer.
 */
export function removePublicationContents(removedIds: readonly ContentId[]): void {
    const state = $publicationDialog.get();
    const isRemoved = (id: ContentId): boolean => hasContentIdInIds(id, removedIds);
    const items = state.items.filter((item) => !isRemoved(item.getContentId()));
    const excludedItemIds = state.excludedItemIds.filter((id) => !isRemoved(id));
    const isMainItemRemoved = items.length < state.items.length;

    if (isMainItemRemoved && getPublicationIncludedItems({ items, excludedItemIds }).length === 0) {
        return closePublicationDialog();
    }

    if (isMainItemRemoved) {
        const excludeChildrenIds = state.excludeChildrenIds.filter((id) => !isRemoved(id));
        $publicationDialog.set({ ...state, items, excludedItemIds, excludeChildrenIds });
    }
    if (isMainItemRemoved || getPublicationListedIds(state).some(isRemoved)) loadPublicationDialogDataDebounced();
}

/**
 * Loads again the main items that had a content created or published somewhere under them, as
 * the children they have to include may differ, then resolves again for a new one to come along.
 */
export async function refreshPublicationItemsWithChangedDescendants(changed: readonly ContentSummary[]): Promise<void> {
    const ids = findContentIdsWithCreatedDescendants($publicationDialog.get().items, changed);
    if (ids.length === 0) return;

    const sessionId = getPublicationDialogSessionId();
    const refreshed = await fetchContentSummaries(ids);

    // The dialog was closed or opened again meanwhile: its state is no longer ours to touch.
    if (sessionId !== getPublicationDialogSessionId()) return;

    patchItems(refreshed);
    // A submit that started meanwhile sends what was on screen: nothing loads behind it.
    if ($publicationDialog.get().submitting == null) loadPublicationDialogDataDebounced();
}

// *
// * Internal
// *

// The ticked main items that bring their children along.
function getItemsWithChildren(state: PublicationDialogStore): ContentSummary[] {
    return getPublicationIncludedItems(state).filter(
        (item) => !hasContentIdInIds(item.getContentId(), state.excludeChildrenIds),
    );
}

// Asks for the checks of the unticked main items among the given ones, alone, and swaps what
// was known of them. Does nothing when none is unticked, or when the server does not answer.
async function refreshUntickedItemChecks(changedIds: readonly ContentId[]): Promise<void> {
    const { excludedItemIds } = $publicationDialog.get();
    const ids = changedIds.filter((id) => hasContentIdInIds(id, excludedItemIds));
    if (ids.length === 0) return;

    const sessionId = getPublicationDialogSessionId();
    const resolved = await resolvePublishDependencies({ ids, excludeChildrenIds: ids });

    // The dialog was closed or opened again meanwhile: its state is no longer ours to touch.
    if (resolved.isErr() || sessionId !== getPublicationDialogSessionId()) return;

    const { rowChecks } = $publicationDialog.get();
    const isAsked = (id: ContentId): boolean => hasContentIdInIds(id, ids);
    const isOther = (id: ContentId): boolean => !isAsked(id);
    const invalidIds = resolved.value.getInvalid().filter(isAsked);
    const inProgressIds = resolved.value
        .getInProgress()
        .filter((id) => isAsked(id) && !hasContentIdInIds(id, invalidIds));

    $publicationDialog.setKey('rowChecks', {
        invalidIds: [...rowChecks.invalidIds.filter(isOther), ...invalidIds],
        inProgressIds: [...rowChecks.inProgressIds.filter(isOther), ...inProgressIds],
        notPublishableIds: [
            ...rowChecks.notPublishableIds.filter(isOther),
            ...resolved.value.getNotPublishable().filter(isAsked),
        ],
    });
}

// Swaps the main items for their new version among the given ones. Tells whether any was swapped.
function patchItems(updates: readonly ContentSummary[]): boolean {
    const { items, changed } = patchContentItemsByContentId($publicationDialog.get().items, updates);

    if (changed) $publicationDialog.setKey('items', items);

    return changed;
}
