// Commands that open and close the publication dialog.

import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import { $publicationFields, INITIAL_PUBLICATION_FIELDS_STATE } from '../publicationFields.store';
import { cancelPublicationDialogLoad, loadPublicationDialogData } from './load';

/**
 * Opens the dialog for the given items on its first step, with empty fields, and loads their
 * dependencies. With `includeChildren` ("Publish tree"), the descendants of every item come
 * along, listed under their item.
 * Does nothing without items, or while the dialog is open.
 */
export function openPublicationDialog(items: readonly ContentSummary[], includeChildren = false): void {
    if (items.length === 0 || $publicationDialog.get().open) return;

    sessionId += 1;

    $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        open: true,
        tree: includeChildren,
        items: [...items],
        excludeChildrenIds: includeChildren ? [] : items.map((item) => item.getContentId()),
    });

    void loadPublicationDialogData();
}

/** Closes the dialog, resets its state and its fields, and drops a load that is still running. */
export function closePublicationDialog(): void {
    sessionId += 1;
    cancelPublicationDialogLoad();

    $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE });
    $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
}

/**
 * Number of the current run of the dialog. It changes when the dialog is opened or closed, so
 * a command that awaits can tell whether the dialog it started on is still the one on screen.
 */
export function getPublicationDialogSessionId(): number {
    return sessionId;
}

// *
// * Internal
// *

let sessionId = 0;
