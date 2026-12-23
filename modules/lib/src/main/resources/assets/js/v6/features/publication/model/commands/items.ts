// Commands that change which of the items the publication dialog was opened with are published,
// and whether their children come along. Each change resolves the dependencies again.

import type { ContentId } from '../../../../../app/content/ContentId';
import { $config } from '../../../../shared/config/config.store';
import { withIdExcluded } from '../../../../shared/lib/cms/content/draftSelection';
import { hasContentById } from '../../../../shared/lib/cms/content/ids';
import { $publicationDialog } from '../publicationDialog.store';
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
 * A child listed before as a dependency is unticked by default: the load ticks it as its siblings.
 */
export function setPublicationItemChildrenIncluded(id: ContentId, included: boolean): void {
    const state = $publicationDialog.get();
    const { excludeChildrenIds, childrenToTickRootIds } = state;
    const next = withIdExcluded(excludeChildrenIds, id, !included);

    if (next === excludeChildrenIds) return;

    const isTicking = included && $config.get().excludeDependencies;

    $publicationDialog.set({
        ...state,
        excludeChildrenIds: next,
        childrenToTickRootIds: isTicking ? [...childrenToTickRootIds, id] : childrenToTickRootIds,
    });
    void loadPublicationDialogData();
}
