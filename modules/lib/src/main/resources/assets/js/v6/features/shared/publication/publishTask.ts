// The task that publishes content, for a dialog that starts one and waits for it: starting it,
// and following it to its end, where a toast tells how it went.

import { publishContent, type PublishContentParams } from '../../../entities/content/api/publish.api';
import { cleanupTask, trackTask, type TaskResultState } from '../../../entities/task';
import { i18n } from '../../../shared/i18n';
import { notifyError, notifySuccess } from '../../../shared/notifications';

export type TrackPublishTaskParams = {
    /** The items go online at a date, not now: the toast says scheduled. */
    scheduled: boolean;
    /** How many items have something to publish. */
    count: number;
    /** The name told when a single item is published. */
    name: string;
    /** Called once the task has ended, however it did, after the toast. */
    onEnd: (state: TaskResultState) => void;
};

/**
 * Starts the task that publishes. Answers its id, or nothing when the server refuses or the
 * call breaks: a dialog that cannot be closed meanwhile must not be left waiting.
 */
export async function startPublishTask(params: PublishContentParams): Promise<string | undefined> {
    try {
        const result = await publishContent(params);

        return result.isOk() ? result.value : undefined;
    } catch (error) {
        console.error(error);

        return undefined;
    }
}

/**
 * Follows the task to its end: tells the outcome in a toast, forgets the task, then calls `onEnd`.
 * To be called before a view tracks the same task: the first to track is the one whose callback runs.
 */
export function trackPublishTask(taskId: string, { scheduled, count, name, onEnd }: TrackPublishTaskParams): void {
    trackTask(taskId, {
        onComplete: (state: TaskResultState, text: string) => {
            if (state === 'SUCCESS') {
                notifySuccess(getSuccessText(scheduled, count, name));
            } else {
                notifyError(text);
            }

            cleanupTask(taskId);
            onEnd(state);
        },
    });
}

// *
// * Internal
// *

function getSuccessText(scheduled: boolean, count: number, name: string): string {
    if (scheduled) {
        return count > 1
            ? i18n('dialog.publication.scheduled.multiple', count)
            : i18n('dialog.publication.scheduled.single', name);
    }

    return count > 1 ? i18n('dialog.publish.success.multiple', count) : i18n('dialog.publish.success.single', name);
}
