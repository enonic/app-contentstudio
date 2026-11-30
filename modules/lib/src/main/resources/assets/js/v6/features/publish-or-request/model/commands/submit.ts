// Commands that submit the publish or request dialog. A publish, scheduled or not, runs as a
// task on the server: the dialog shows its progress and closes when it ends. A publish request
// is created in one call: the dialog waits for it, then closes.

import { parsePrincipalKey } from '@enonic/ui-utils';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { publishContent, type PublishContentParams } from '../../../../entities/content/api/publish.api';
import { createIssue } from '../../../../entities/issue/api/issues.api';
import { cleanupTask, trackTask, type TaskResultState } from '../../../../entities/task';
import { i18n } from '../../../../shared/i18n';
import { buildItems } from '../../../../shared/lib/cms/content/buildItems';
import { notifyError, notifySuccess, notifyWarning } from '../../../../shared/notifications';
import {
    $isPublishOrRequestPublishNowAllowed,
    $publishOrRequestDialog,
    $publishOrRequestPublishableCount,
} from '../publishOrRequestDialog.store';
import {
    $isPublishOrRequestScheduleOpen,
    $isPublishOrRequestSubmitAllowed,
    $publishOrRequestAction,
    $publishOrRequestFields,
} from '../publishOrRequestFields.store';
import { cancelPublishOrRequestDialogLoad, loadPublishOrRequestDialogData } from './load';
import { closePublishOrRequestDialog, getPublishOrRequestDialogSessionId } from './open';

/**
 * Runs what the second step was filled for: publishes the items, now or at the dates entered,
 * or asks the assignees to. Does nothing while the dialog cannot be submitted.
 */
export async function submitPublishOrRequestDialog(): Promise<void> {
    if (!$isPublishOrRequestSubmitAllowed.get()) return;

    const action = $publishOrRequestAction.get();
    if (action === 'request') {
        await requestPublish();
        return;
    }

    const { comment, scheduleFrom, scheduleTo } = $publishOrRequestFields.get();

    await publishItems({
        message: comment.trim() || undefined,
        schedule: action === 'schedule' ? { from: scheduleFrom, to: scheduleTo } : undefined,
    });
}

/**
 * Publishes the items right away, from the first step: without a message or a schedule,
 * whatever the second step holds. Does nothing while the items cannot be published now.
 */
export async function publishPublishOrRequestItemsNow(): Promise<void> {
    if (!$isPublishOrRequestPublishNowAllowed.get()) return;

    await publishItems({});
}

// *
// * Internal
// *

type PublishOptions = {
    message?: string;
    /** Without "from" the items go online now. */
    schedule?: { from?: Date; to?: Date };
};

// Publishes what the applied selection resolves to: the same three lists the dependencies
// were resolved with, so what is published is what was listed.
async function publishItems({ message, schedule }: PublishOptions): Promise<void> {
    const sessionId = getPublishOrRequestDialogSessionId();
    const { items, excludeChildrenIds, appliedExcludedDependantIds } = $publishOrRequestDialog.get();
    const count = $publishOrRequestPublishableCount.get();
    const name = items[0]?.getDisplayName() || items[0]?.getPath()?.toString() || '';
    const isScheduled = schedule != null;

    // A load that waits for more events would change what is on screen behind the progress.
    cancelPublishOrRequestDialogLoad();
    $publishOrRequestDialog.setKey('submitting', isScheduled ? 'schedule' : 'publish');

    const taskId = await startPublish({
        ids: items.map((item) => item.getContentId()),
        excludedIds: appliedExcludedDependantIds,
        excludeChildrenIds,
        message,
        schedule,
    });
    if (sessionId !== getPublishOrRequestDialogSessionId()) return;

    if (taskId == null) {
        failSubmit(sessionId, i18n('dialog.publish.publishing.error'));
        return;
    }

    // ? Tracked before the id is stored: the progress view tracks the same task once it
    // ? shows, and the first one to track is the one whose callback runs.
    trackTask(taskId, {
        onComplete: (state: TaskResultState, text: string) => {
            if (state === 'SUCCESS') {
                notifySuccess(getSuccessText(isScheduled, count, name));
            } else {
                notifyError(text);
            }

            cleanupTask(taskId);
            if (sessionId === getPublishOrRequestDialogSessionId()) closePublishOrRequestDialog();
        },
    });

    $publishOrRequestDialog.setKey('taskId', taskId);
}

// The id of the task that publishes, or nothing when the server refuses or the call breaks.
// The dialog cannot be closed while it is submitting, so a broken call must not stop it there.
async function startPublish(params: PublishContentParams): Promise<string | undefined> {
    try {
        const result = await publishContent(params);

        return result.isOk() ? result.value : undefined;
    } catch (error) {
        console.error(error);

        return undefined;
    }
}

// Creates the publish request with the items and the applied selection. The comment is its
// description, which the server also keeps as the first comment of the request.
async function requestPublish(): Promise<void> {
    const sessionId = getPublishOrRequestDialogSessionId();
    const { items, excludeChildrenIds, appliedExcludedDependantIds } = $publishOrRequestDialog.get();
    const { title, comment, assigneeIds, scheduleFrom, scheduleTo } = $publishOrRequestFields.get();
    const approvers = assigneeIds.map(parsePrincipalKey);
    const publishRequest = PublishRequest.create()
        .addExcludeIds(appliedExcludedDependantIds)
        .addPublishRequestItems(buildItems(items, excludeChildrenIds))
        .build();

    // A load that waits for more events would change what is on screen while the dialog waits.
    cancelPublishOrRequestDialogLoad();
    $publishOrRequestDialog.setKey('submitting', 'request');

    try {
        const result = await createIssue({
            title: title.trim(),
            description: comment.trim(),
            approvers,
            publishRequest,
            type: IssueType.PUBLISH_REQUEST,
            // An empty "online from" stays empty: the request may be published much later.
            schedule: $isPublishOrRequestScheduleOpen.get() ? { from: scheduleFrom, to: scheduleTo } : undefined,
        });

        if (result.isErr()) {
            failSubmit(sessionId, result.error.message);
            return;
        }

        notifySuccess(i18n('notify.publishRequest.created'));
        // The server leaves out the assignees whose roles it does not accept, whatever their
        // access to the items.
        if (approvers.length > result.value.getApprovers().length) {
            notifyWarning(i18n('notify.issue.assignees.norights'));
        }

        if (sessionId === getPublishOrRequestDialogSessionId()) closePublishOrRequestDialog();
    } catch (error) {
        // The dialog cannot be closed while it is submitting, so it must never stay so.
        console.error(error);
        failSubmit(sessionId, error instanceof Error ? error.message : String(error));
    }
}

// Tells what went wrong and brings the dialog back, as it was, to try again.
function failSubmit(sessionId: number, text: string): void {
    notifyError(text);
    if (sessionId !== getPublishOrRequestDialogSessionId()) return;

    $publishOrRequestDialog.setKey('submitting', undefined);
    // The events were ignored meanwhile, so the list may be behind.
    void loadPublishOrRequestDialogData();
}

function getSuccessText(isScheduled: boolean, count: number, name: string): string {
    if (isScheduled) {
        return count > 1
            ? i18n('dialog.publishOrRequest.scheduled.multiple', count)
            : i18n('dialog.publishOrRequest.scheduled.single', name);
    }

    return count > 1 ? i18n('dialog.publish.success.multiple', count) : i18n('dialog.publish.success.single', name);
}
