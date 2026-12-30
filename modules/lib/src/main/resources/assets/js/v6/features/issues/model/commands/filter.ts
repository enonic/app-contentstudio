// Command behind the filter of the check warnings of a publish request.

import { DEPENDANT_LOAD_SIZE, takeLoadedWindow } from '../../../../entities/content/lib/dependantWindow';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import { $issueDialogDetails, NO_CHECK_FILTER, getIssueDialogDetailsFilteredIds } from '../issueDialogDetails.store';
import { cancelIssueDialogFilteredLoad, loadMoreIssueDialogDependants } from './load';

/**
 * Lists only the items failing the given check, or every item again when that is the filter
 * already. The request does not change. Not while its items are being resolved.
 */
export function toggleIssueDialogCheckFilter(check: PublicationCheck): void {
    const state = $issueDialogDetails.get();
    if (state.itemsLoading) return;

    cancelIssueDialogFilteredLoad();

    if (state.checkFilter === check) {
        $issueDialogDetails.set({ ...state, ...NO_CHECK_FILTER });
        return;
    }

    // What is loaded already shows at once; the rest of the first window is asked for.
    const ids = getIssueDialogDetailsFilteredIds({ ...state, checkFilter: check });
    const filtered = takeLoadedWindow(ids, state.dependants);

    $issueDialogDetails.set({ ...state, checkFilter: check, filtered, filteredWindow: filtered.length });

    if (filtered.length < Math.min(ids.length, DEPENDANT_LOAD_SIZE)) void loadMoreIssueDialogDependants();
}
