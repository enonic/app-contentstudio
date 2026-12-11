// Commands that change which of the items the publication dialog was opened with are published,
// and whether their children come along. Each change resolves the dependencies again.

import type { ContentId } from '../../../../../app/content/ContentId';
import { $config } from '../../../../shared/config/config.store';
import { withIdExcluded } from '../../../../shared/lib/cms/content/draftSelection';
import { hasContentById } from '../../../../shared/lib/cms/content/ids';
import { $publicationDialog, getPublicationListedSummaries } from '../publicationDialog.store';
import { loadPublicationDialogData } from './load';

/**
 * Ticks or unticks one item and resolves the dependencies again. An unticked item stays listed.
 * The last ticked item stays so: the dialog always has something to publish.
 */
export function setPublicationItemIncluded(id: ContentId, included: boolean): void {
    const { items, excludedItemIds } = $publicationDialog.get();
    if (!hasContentById(id, items)) return;

    const next = withIdExcluded(excludedItemIds, id, !included);
    if (next === excludedItemIds || next.length === items.length) return;

    $publicationDialog.setKey('excludedItemIds', next);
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
    if (included && $config.get().excludeDependencies) tickListedChildren(id);
    void loadPublicationDialogData();
}

// *
// * Internal
// *

// A child listed before as a dependency is unticked by default: it is ticked as its siblings.
function tickListedChildren(parentId: ContentId): void {
    const state = $publicationDialog.get();
    const { items, excludedDependantIds, appliedExcludedDependantIds } = state;
    const dependants = getPublicationListedSummaries(state);
    const parentPath = items.find((item) => item.getContentId().equals(parentId))?.getPath();
    if (parentPath == null) return;

    const isNoChild = (id: ContentId): boolean =>
        !dependants.some((item) => item.getContentId().equals(id) && item.getPath().isDescendantOf(parentPath));

    $publicationDialog.set({
        ...state,
        excludedDependantIds: excludedDependantIds.filter(isNoChild),
        appliedExcludedDependantIds: appliedExcludedDependantIds.filter(isNoChild),
    });
}
