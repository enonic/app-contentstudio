// Commands that submit the publication dialog. A publish, scheduled or not, runs as a
// task on the server: the dialog shows its progress and closes when it ends. A publish request
// is created in one call: the dialog waits for it, then closes.

import { parsePrincipalKey } from '@enonic/ui-utils';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { publishContent, type PublishContentParams } from '../../../../entities/content/api/publish.api';
import { createIssue } from '../../../../entities/issue/api/issues.api';
import { cleanupTask, trackTask, type TaskResultState } from '../../../../entities/task';
import { i18n } from '../../../../shared/i18n';
import { buildItems } from '../../../../shared/lib/cms/content/buildItems';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { notifyError, notifySuccess, notifyWarning } from '../../../../shared/notifications';
import {
    $isPublicationPublishNowAllowed,
    $publicationDialog,
    $publicationPublishableCount,
    getPublicationExcludedIds,
    getPublicationIncludedItems,
    getPublicationListedSummaries,
    type PublicationDialogStore,
} from '../publicationDialog.store';
import {
    $isPublicationScheduleOpen,
    $isPublicationSubmitAllowed,
    $publicationAction,
    $publicationFields,
} from '../publicationFields.store';
import { refreshPublicationScheduleCheck } from './fields';
import { cancelPublicationDialogLoad, loadPublicationDialogData } from './load';
import { closePublicationDialog, getPublicationDialogSessionId } from './open';
import { setPublicationDialogStep } from './steps';

/**
 * Runs what the second step was filled for: publishes the items, now or at the dates entered,
 * or asks the assignees to. Does nothing while the dialog cannot be submitted, and goes back
 * to the second step when a date of the schedule has passed since it was entered.
 */
export async function submitPublicationDialog(): Promise<void> {
    if (!$isPublicationSubmitAllowed.get()) return;

    refreshPublicationScheduleCheck();
    if (!$isPublicationSubmitAllowed.get()) {
        setPublicationDialogStep('publishing');
        return;
    }

    const action = $publicationAction.get();
    if (action === 'request') {
        await requestPublish();
        return;
    }

    const { comment, scheduleFrom, scheduleTo } = $publicationFields.get();

    await publishItems({
        message: toPublishMessage(comment),
        schedule: action === 'schedule' ? { from: scheduleFrom, to: scheduleTo } : undefined,
    });
}

/**
 * Publishes the items right away, from the first step: without a message or a schedule,
 * whatever the second step holds. Does nothing while the items cannot be published now.
 */
export async function publishPublicationItemsNow(): Promise<void> {
    if (!$isPublicationPublishNowAllowed.get()) return;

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

// Publishes what the applied selection resolves to: the ticked items and what the dependencies
// were resolved without, so what is published is what was listed.
async function publishItems({ message, schedule }: PublishOptions): Promise<void> {
    const sessionId = getPublicationDialogSessionId();
    const state = $publicationDialog.get();
    const items = getPublicationIncludedItems(state);
    const ids = items.map((item) => item.getContentId());
    const count = $publicationPublishableCount.get();
    const name = getPublishedName(state, items);
    const isScheduled = schedule != null;

    // A load that waits for more events would change what is on screen behind the progress.
    cancelPublicationDialogLoad();
    $publicationDialog.setKey('submitting', isScheduled ? 'schedule' : 'publish');

    const taskId = await startPublish({
        ids,
        excludedIds: getPublicationExcludedIds(state),
        excludeChildrenIds: state.excludeChildrenIds.filter((id) => hasContentIdInIds(id, ids)),
        message,
        schedule,
    });
    if (sessionId !== getPublicationDialogSessionId()) return;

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
            if (sessionId === getPublicationDialogSessionId()) closePublicationDialog();
        },
    });

    $publicationDialog.setKey('taskId', taskId);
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

// Creates the publish request with the ticked items and the applied selection. The comment is
// its description, which the server also keeps as the first comment of the request.
async function requestPublish(): Promise<void> {
    const sessionId = getPublicationDialogSessionId();
    const state = $publicationDialog.get();
    const { title, comment, assigneeIds, scheduleFrom, scheduleTo } = $publicationFields.get();
    const approvers = assigneeIds.map(parsePrincipalKey);
    const publishRequest = PublishRequest.create()
        .addExcludeIds(getPublicationExcludedIds(state))
        .addPublishRequestItems(buildItems(getPublicationIncludedItems(state), state.excludeChildrenIds))
        .build();

    // A load that waits for more events would change what is on screen while the dialog waits.
    cancelPublicationDialogLoad();
    $publicationDialog.setKey('submitting', 'request');

    try {
        const result = await createIssue({
            title: title.trim(),
            description: comment.trim(),
            approvers,
            publishRequest,
            type: IssueType.PUBLISH_REQUEST,
            // An empty "online from" stays empty: the request may be published much later.
            schedule: $isPublicationScheduleOpen.get() ? { from: scheduleFrom, to: scheduleTo } : undefined,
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

        if (sessionId === getPublicationDialogSessionId()) closePublicationDialog();
    } catch (error) {
        // The dialog cannot be closed while it is submitting, so it must never stay so.
        console.error(error);
        failSubmit(sessionId, error instanceof Error ? error.message : String(error));
    }
}

// The message as its input shows it, on one line: a comment typed for a request can hold
// line breaks. Nothing when blank.
function toPublishMessage(comment: string): string | undefined {
    return comment.trim().replace(/\s+/g, ' ') || undefined;
}

// Tells what went wrong and brings the dialog back, as it was, to try again.
function failSubmit(sessionId: number, text: string): void {
    notifyError(text);
    if (sessionId !== getPublicationDialogSessionId()) return;

    $publicationDialog.setKey('submitting', undefined);
    // The events were ignored meanwhile, so the list may be behind.
    void loadPublicationDialogData();
}

// The name for the message about a single item: the one with something to publish, which
// need not be the first ticked one.
function getPublishedName(state: PublicationDialogStore, items: ContentSummary[]): string {
    const { publishableIds, excludedDependantIds } = state;
    const [id] = publishableIds.filter((publishableId) => !hasContentIdInIds(publishableId, excludedDependantIds));
    const listed = [...items, ...getPublicationListedSummaries(state)];
    const published = id && listed.find((item) => item.getContentId().equals(id));
    const item = published || items[0];

    return item?.getDisplayName() || item?.getPath()?.toString() || '';
}

function getSuccessText(isScheduled: boolean, count: number, name: string): string {
    if (isScheduled) {
        return count > 1
            ? i18n('dialog.publication.scheduled.multiple', count)
            : i18n('dialog.publication.scheduled.single', name);
    }

    return count > 1 ? i18n('dialog.publish.success.multiple', count) : i18n('dialog.publish.success.single', name);
}
