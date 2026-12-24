// Command that publishes the items of a publish request, and closes the request after it.

import { IssueStatus } from '../../../../../app/issue/IssueStatus';
import { i18n } from '../../../../shared/i18n';
import { notifyError } from '../../../../shared/notifications';
import { startPublishTask, trackPublishTask } from '../../../shared/publication/publishTask';
import { closeIssueDialog } from '../issueDialog.store';
import { $issueDialogDetails } from '../issueDialogDetails.store';
import { updateIssueDialogStatus } from './fields';

/**
 * Publishes what the applied selection of the request resolves to, now or by the given schedule,
 * with the progress showing meanwhile. When it worked the request is closed, and the dialog with it.
 */
export const publishIssueDialogItems = async (schedule?: { from?: Date; to?: Date }): Promise<void> => {
    const state = $issueDialogDetails.get();
    const { issueId, items } = state;
    if (!issueId || state.publishing != null) return;

    const isScheduled = schedule != null;
    $issueDialogDetails.setKey('publishing', isScheduled ? 'schedule' : 'publish');

    const taskId = await startPublishTask({
        ids: items.map((item) => item.getContentId()),
        excludedIds: state.appliedExcludedDependantIds,
        excludeChildrenIds: state.appliedExcludeChildrenIds,
        schedule,
    });

    // The dialog moved on meanwhile: its state is not ours to touch.
    if ($issueDialogDetails.get().issueId !== issueId) return;

    if (taskId == null) {
        notifyError(i18n('dialog.publish.publishing.error'));
        stopIssueDialogPublish();
        return;
    }

    // ? Tracked before the id is stored: the progress view tracks the same task once it has
    // ? the id, and the first one to track is the one whose callback runs.
    trackPublishTask(taskId, {
        scheduled: isScheduled,
        count: state.publishableCount,
        name: items[0]?.getDisplayName() || items[0]?.getPath()?.toString() || '',
        onEnd: (result) => void endIssueDialogPublish(issueId, result === 'SUCCESS'),
    });

    $issueDialogDetails.setKey('publishTaskId', taskId);
};

// *
// * Internal
// *

// After the task: a publish that worked closes the request, and the dialog with it. One that
// failed, or a request that would not close, brings the request back.
const endIssueDialogPublish = async (issueId: string, published: boolean): Promise<void> => {
    if ($issueDialogDetails.get().issueId !== issueId) return;

    if (published && (await updateIssueDialogStatus(IssueStatus.CLOSED))) {
        closeIssueDialog();
        return;
    }

    if ($issueDialogDetails.get().issueId === issueId) stopIssueDialogPublish();
};

const stopIssueDialogPublish = (): void => {
    $issueDialogDetails.set({ ...$issueDialogDetails.get(), publishing: undefined, publishTaskId: undefined });
};
