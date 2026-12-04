// Commands that change the items the publication dialog was opened with,
// and whether their children come along. Each change resolves the dependencies again.

import type { ContentId } from '../../../../../app/content/ContentId';
import { withIdExcluded } from '../../../../shared/lib/cms/content/draftSelection';
import { $publicationDialog } from '../publicationDialog.store';
import { loadPublicationDialogData } from './load';

/**
 * Removes one item from the dialog and resolves the dependencies again.
 * The last item stays: the dialog always has something to publish.
 */
export function removePublicationItem(id: ContentId): void {
    const state = $publicationDialog.get();
    const rest = state.items.filter((item) => !item.getContentId().equals(id));

    if (rest.length === 0 || rest.length === state.items.length) return;

    $publicationDialog.set({
        ...state,
        items: rest,
        excludeChildrenIds: state.excludeChildrenIds.filter((excludedId) => !excludedId.equals(id)),
    });
    void loadPublicationDialogData();
}

/**
 * Includes or leaves out the children of one item and resolves the dependencies again.
 * Unlike the dependency selection, this is applied at once.
 */
export function setPublicationItemChildrenIncluded(id: ContentId, included: boolean): void {
    const { excludeChildrenIds } = $publicationDialog.get();
    const next = withIdExcluded(excludeChildrenIds, id, !included);

    if (next === excludeChildrenIds) return;

    $publicationDialog.setKey('excludeChildrenIds', next);
    void loadPublicationDialogData();
}
