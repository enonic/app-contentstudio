import { type ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import { IssueServerEventsHandler } from '../../../../app/issue/event/IssueServerEventsHandler';
import { IssueStatus } from '../../../../app/issue/IssueStatus';
import { findIssuesByContent } from '../../../entities/issue/api/issues.api';
import { openIssueDialogDetails } from '../../../features/issues/model/issueDialog.store';
import { IssueType } from '../../../shared/lib/cms/issue/IssueType';
import { handleError } from '../../../shared/notifications';

type CheckedListener = (hasPublishRequest: boolean) => void;

let watchedItem: ContentSummaryAndCompareStatus | undefined;

let publishRequestId: string | undefined;

let checkedListener: CheckedListener | undefined;

let isChecking = false;

let isListeningToIssues = false;

let watchId = 0;

function check(): void {
    if (isChecking || watchedItem == null) return;

    const id = watchId;
    isChecking = true;

    void findIssuesByContent(watchedItem.getContentId().toString(), IssueStatus.OPEN)
        .match((issues) => {
            if (id !== watchId) return;

            const oldestFirst = [...issues].reverse();
            publishRequestId = oldestFirst.find((issue) => issue.getType() === IssueType.PUBLISH_REQUEST)?.getId();
            checkedListener?.(publishRequestId != null);
        }, handleError)
        .catch(handleError)
        .finally(() => {
            if (id === watchId) isChecking = false;
        });
}

function listenToIssues(): void {
    if (isListeningToIssues) return;

    isListeningToIssues = true;
    IssueServerEventsHandler.getInstance().onIssueCreated(check);
    IssueServerEventsHandler.getInstance().onIssueUpdated(check);
}

/**
 * Looks up the oldest open publish request with the content, again whenever an issue is created or updated.
 * An equal item does not start a lookup, and neither does a call made while a lookup is running.
 */
export function watchWizardPublishRequest(item: ContentSummaryAndCompareStatus): void {
    listenToIssues();

    if (watchedItem != null && item.equals(watchedItem)) return;

    watchedItem = item;
    check();
}

/** The listener is called after every successful lookup, also when the result is the same as before. */
export function onWizardPublishRequestChecked(listener: CheckedListener): void {
    checkedListener = listener;
}

export function openWizardPublishRequest(): void {
    if (publishRequestId == null) return;

    openIssueDialogDetails(publishRequestId);
}

export function unwatchWizardPublishRequest(): void {
    IssueServerEventsHandler.getInstance().unIssueCreated(check);
    IssueServerEventsHandler.getInstance().unIssueUpdated(check);
    isListeningToIssues = false;
    watchedItem = undefined;
    publishRequestId = undefined;
    checkedListener = undefined;
    isChecking = false;
    watchId += 1;
}
