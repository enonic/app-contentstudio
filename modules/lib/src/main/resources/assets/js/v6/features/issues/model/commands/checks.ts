// Commands behind the buttons of the check warnings of a publish request.

import {
    filterExcludableIds,
    getFailingIds,
    type PublicationCheck,
} from '../../../../shared/lib/cms/content/publishChecks';
import { startMarkAsReadyTask } from '../../../shared/publication/markAsReadyTask';
import { $issueDialogDetails, getIssueContext } from '../issueDialogDetails.store';
import { flushQueuedIssueDialogItemsReload, queueIssueDialogItemsReload } from './load';
import { getIssueMutationGeneration, isCurrentIssueMutation } from './save';
import { excludeIssueDialogDependants } from './selection';

/** Unticks the dependencies failing the given check that can be unticked, and saves the request. */
export const excludeIssueDialogFailingDependants = (check: PublicationCheck): Promise<void> => {
    const state = $issueDialogDetails.get();
    const excludableIds = filterExcludableIds(
        getFailingIds(state, check),
        state.dependantIds,
        state.requiredDependantIds,
    );
    if (excludableIds.length === 0) return Promise.resolve();

    return excludeIssueDialogDependants(excludableIds);
};

/**
 * Marks the in progress items as ready in a task on the server, which tells the outcome in a
 * toast, and resolves again once it ends. The request shows as being saved meanwhile, so
 * nothing else can be changed and what changes on the server waits for the end of the task,
 * and the progress of the task shows once the server took it.
 */
export const markIssueDialogInProgressAsReady = async (): Promise<void> => {
    const { inProgressIds, itemsLoading, items, dependants } = $issueDialogDetails.get();
    const context = getIssueContext('itemsUpdating');
    if (!context || itemsLoading || inProgressIds.length === 0) return;

    const { issueId } = context;
    const generation = getIssueMutationGeneration();
    const isCurrent = (): boolean => isCurrentIssueMutation(issueId, generation);
    // Ends the wait, unless the view moved to another issue or closed: its state is not ours then.
    const endUpdating = (): boolean => {
        if (!isCurrent()) return false;

        $issueDialogDetails.set({
            ...$issueDialogDetails.get(),
            itemsUpdating: false,
            markingAsReady: false,
            markAsReadyTaskId: undefined,
        });
        return true;
    };

    $issueDialogDetails.set({ ...$issueDialogDetails.get(), itemsUpdating: true, markingAsReady: true });

    const taskId = await startMarkAsReadyTask(inProgressIds, {
        listed: [...items, ...dependants],
        onEnd: () => {
            if (!endUpdating()) return;

            queueIssueDialogItemsReload(issueId);
            void flushQueuedIssueDialogItemsReload(issueId);
        },
    });

    if (taskId == null) {
        if (endUpdating()) void flushQueuedIssueDialogItemsReload(issueId);
        return;
    }

    if (isCurrent()) $issueDialogDetails.setKey('markAsReadyTaskId', taskId);
};
