// Commands behind the buttons of the check warnings of a publish request.

import { type ContentId } from '../../../../../app/content/ContentId';
import { markAsReady } from '../../../../entities/content/api/publish.api';
import { i18n } from '../../../../shared/i18n';
import { uniqueIds } from '../../../../shared/lib/cms/content/ids';
import {
    filterExcludableIds,
    getFailingIds,
    type PublicationCheck,
} from '../../../../shared/lib/cms/content/publishChecks';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
import { $issueDialogDetails, getIssueContext } from '../issueDialogDetails.store';
import { loadIssueDialogItems } from './load';
import { updateIssueDialogExcludedDependants } from './selection';

/** Unticks the dependencies failing the given check that can be unticked, and saves the request. */
export const excludeIssueDialogFailingDependants = (check: PublicationCheck): Promise<void> => {
    const state = $issueDialogDetails.get();
    const excludableIds = filterExcludableIds(
        getFailingIds(state, check),
        state.dependantIds,
        state.requiredDependantIds,
    );
    if (excludableIds.length === 0) return Promise.resolve();

    return updateIssueDialogExcludedDependants(uniqueIds([...state.appliedExcludedDependantIds, ...excludableIds]));
};

/**
 * Marks the in progress items as ready, tells the outcome in a toast and resolves again.
 * The items show as loading from the start, so nothing else can be changed meanwhile.
 */
export const markIssueDialogInProgressAsReady = async (): Promise<void> => {
    const { inProgressIds, itemsLoading } = $issueDialogDetails.get();
    const context = getIssueContext('itemsUpdating');
    if (!context || itemsLoading || inProgressIds.length === 0) return;

    $issueDialogDetails.setKey('itemsLoading', true);

    const result = await markAsReady(inProgressIds);

    // Another issue was opened meanwhile: its state is not ours to touch.
    if ($issueDialogDetails.get().issueId !== context.issueId) return;

    if (result.isErr()) {
        notifyError(i18n('notify.item.markedAsReady.error', inProgressIds.length));
        $issueDialogDetails.setKey('itemsLoading', false);
        return;
    }

    notifyInfo(getMarkedAsReadyMessage(inProgressIds));
    await loadIssueDialogItems(context.issue, { forceReload: true });
};

// *
// * Internal
// *

// Names the item when it is a single one, else tells how many were marked.
const getMarkedAsReadyMessage = (ids: ContentId[]): string => {
    if (ids.length > 1) return i18n('notify.item.markedAsReady.multiple', ids.length);

    const { items, dependants } = $issueDialogDetails.get();
    const item = [...items, ...dependants].find((summary) => summary.getContentId().equals(ids[0]));
    const label = item?.getDisplayName() || item?.getPath()?.toString() || ids[0].toString();

    return i18n('notify.item.markedAsReady', label);
};
