// The task that marks content as ready, for a dialog that starts one and waits for it, or comes
// to wait for one that runs: starting it, and following it to its end, where a toast tells how
// it went.

import type { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { markAsReady } from '../../../entities/content/api/publish.api';
import { cleanupTask, trackTask, type TaskResultState } from '../../../entities/task';
import { i18n } from '../../../shared/i18n';
import { notifyError, notifyInfo, notifyWarning } from '../../../shared/notifications';

export type MarkAsReadyTaskParams = {
    /** The items on screen: a single item marked is told by its name. */
    listed: readonly ContentSummary[];
    /** Called once the task has ended, however it did, after the toast. */
    onEnd: () => void;
};

/**
 * Starts the task that marks the items as ready and follows it to its end: tells the outcome in
 * a toast, forgets the task, then calls `onEnd`. Answers the id of the task, or nothing, after
 * a toast, when the server refuses it: `onEnd` is not called then.
 */
export async function startMarkAsReadyTask(
    ids: ContentId[],
    { listed, onEnd }: MarkAsReadyTaskParams,
): Promise<string | undefined> {
    const successText = getSuccessText(ids, listed);
    const result = await markAsReady(ids);

    if (result.isErr()) {
        notifyError(i18n('notify.item.markedAsReady.error', ids.length));
        return undefined;
    }

    const taskId = result.value;
    const task = { keys: new Set(ids.map(String)), onEnds: [onEnd] };
    runningTasks.set(taskId, task);

    trackTask(taskId, {
        onComplete: (state: TaskResultState, text: string) => {
            notifyOutcome(state, text, successText, ids.length);
            cleanupTask(taskId);
            runningTasks.delete(taskId);
            endedTaskKeys.set(taskId, task.keys);
            setTimeout(() => endedTaskKeys.delete(taskId), ECHO_MS);
            task.onEnds.forEach((end) => end());
        },
    });

    return taskId;
}

/**
 * Waits for a running task that marks any of the items: `onEnd` is called at its end, after the
 * toast. Answers the id of the task, or nothing when none does.
 */
export function joinMarkAsReadyTask(ids: readonly ContentId[], onEnd: () => void): string | undefined {
    for (const [taskId, { keys, onEnds }] of runningTasks) {
        if (!ids.some((id) => keys.has(id.toString()))) continue;

        onEnds.push(onEnd);
        return taskId;
    }

    return undefined;
}

/** Whether a change of these items is only what the given task, ended a moment ago, did to them. */
export function isMarkAsReadyEcho(taskId: string | undefined, changedIds: readonly ContentId[]): boolean {
    const keys = taskId != null ? endedTaskKeys.get(taskId) : undefined;

    return keys != null && changedIds.every((id) => keys.has(id.toString()));
}

// *
// * Internal
// *

// The events of the items a task marked come about a second after its end.
const ECHO_MS = 3000;

// The tasks that run: the ids of their items, and who waits for their end.
const runningTasks = new Map<string, { keys: Set<string>; onEnds: (() => void)[] }>();

// The ids of the items of the tasks that ended within `ECHO_MS`, by task.
const endedTaskKeys = new Map<string, Set<string>>();

// The task tells how many items were marked and how many failed when not all of them were.
function notifyOutcome(state: TaskResultState, text: string, successText: string, count: number): void {
    if (state === 'SUCCESS') {
        notifyInfo(successText);
    } else if (state === 'WARNING') {
        notifyWarning(text);
    } else {
        notifyError(text || i18n('notify.item.markedAsReady.error', count));
    }
}

// Names the item when it is a single one, else tells how many were marked.
function getSuccessText(ids: ContentId[], listed: readonly ContentSummary[]): string {
    if (ids.length > 1) return i18n('notify.item.markedAsReady.multiple', ids.length);

    const item = listed.find((summary) => summary.getContentId().equals(ids[0]));
    const label = item?.getDisplayName() || item?.getPath()?.toString() || ids[0].toString();

    return i18n('notify.item.markedAsReady', label);
}
