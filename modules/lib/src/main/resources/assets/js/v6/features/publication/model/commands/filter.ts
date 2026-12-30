// Command behind the filter of the check warnings of the publication dialog.

import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { DEPENDANT_LOAD_SIZE } from '../../../../entities/content/lib/dependantWindow';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import {
    $publicationDialog,
    getPublicationFilteredIds,
    getPublicationListedSummaries,
} from '../publicationDialog.store';
import { cancelPublicationFilteredLoad, loadMorePublicationDependants } from './load';

/**
 * Lists only the items failing the given check, or every item again when that is the filter
 * already. What is published does not change. Not while the dependencies are being resolved.
 */
export function togglePublicationCheckFilter(check: PublicationCheck): void {
    const state = $publicationDialog.get();
    if (state.loading) return;

    cancelPublicationFilteredLoad();

    if (state.checkFilter === check) {
        $publicationDialog.set({ ...state, checkFilter: undefined, filtered: [], filteredWindow: 0 });
        return;
    }

    // What is loaded already shows at once; the rest of the first window is asked for.
    const ids = getPublicationFilteredIds({ ...state, checkFilter: check });
    const loadedById = new Map(getPublicationListedSummaries(state).map((item) => [item.getId(), item]));
    const filtered: ContentSummary[] = [];

    for (const id of ids) {
        const item = loadedById.get(id.toString());
        if (item == null) break;

        filtered.push(item);
    }

    $publicationDialog.set({ ...state, checkFilter: check, filtered, filteredWindow: filtered.length });

    if (filtered.length < Math.min(ids.length, DEPENDANT_LOAD_SIZE)) void loadMorePublicationDependants();
}
