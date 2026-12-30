// What every save of the issue goes through: one save at a time per issue, a response that is
// dropped once the view has moved on, and the updated issue written to the list and the details.

import type { Issue } from '../../../../../app/issue/Issue';
import { IssueStatus } from '../../../../../app/issue/IssueStatus';
import { IssueWithAssignees } from '../../../../../app/issue/IssueWithAssignees';
import type { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { updateIssue } from '../../../../entities/issue/api/issues.api';
import { i18n } from '../../../../shared/i18n';
import { revertDraftSelection } from '../../../../shared/lib/cms/content/draftSelection';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { fromLegacyPrincipalKey } from '../../../../shared/lib/cms/security/legacy';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
import { $issueDialog, loadIssueDialogList } from '../issueDialog.store';
import {
    $issueDialogDetails,
    NO_CHECK_FILTER,
    type IssueDialogDetailsStore,
    type IssueDialogState,
} from '../issueDialogDetails.store';
import { flushQueuedIssueDialogItemsReload, loadIssueDialogItems } from './load';

export type IssueAssignees = ReturnType<IssueWithAssignees['getAssignees']>;

// Issue updates send title, status, schedule, and often publish request together. Run each
// mutation after the previous one has applied its response, so it reads current issue fields.
export const serializeIssueMutation = <T>(skipped: T, mutation: () => Promise<T>): Promise<T> => {
    const issueId = $issueDialogDetails.get().issueId;
    if (!issueId) {
        return Promise.resolve(skipped);
    }
    const generation = issueMutationGeneration;

    const previous = pendingIssueMutations.get(issueId);
    let release: () => void;
    const current = new Promise<void>((resolve) => {
        release = resolve;
    });
    pendingIssueMutations.set(issueId, current);

    const run = async (): Promise<T> => {
        if (previous) {
            await previous;
        }
        try {
            if (generation !== issueMutationGeneration || $issueDialogDetails.get().issueId !== issueId) {
                return skipped;
            }
            return await mutation();
        } finally {
            release();
            if (pendingIssueMutations.get(issueId) === current) {
                pendingIssueMutations.delete(issueId);
            }
        }
    };

    return run();
};

/** The generation a save starts in. It changes when the view moves to another issue, or closes. */
export function getIssueMutationGeneration(): number {
    return issueMutationGeneration;
}

// Whether a save started in the given generation of the given issue may still write its result.
export const isCurrentIssueMutation = (issueId: string, generation: number): boolean =>
    generation === issueMutationGeneration && $issueDialogDetails.get().issueId === issueId;

/** Makes every save that is running or waiting drop its result. */
export function cancelIssueMutations(): void {
    issueMutationGeneration += 1;
}

// Shared with the service wiring, which applies server-event reload results.
export const applyUpdatedIssue = (
    updatedIssue: Issue,
    dialogState: IssueDialogState,
    issueWithAssignees: IssueWithAssignees | undefined,
    detailsUpdates: Partial<IssueDialogDetailsStore>,
    assigneesOverride?: IssueAssignees,
): void => {
    if (issueWithAssignees) {
        const assignees = assigneesOverride ?? issueWithAssignees.getAssignees();
        const updatedIssues = dialogState.issues.map((item) => {
            if (item.getIssue().getId() !== updatedIssue.getId()) {
                return item;
            }
            return new IssueWithAssignees(updatedIssue, assignees);
        });

        $issueDialog.set({
            ...dialogState,
            issues: updatedIssues,
        });
    }

    const latestState = $issueDialogDetails.get();
    // A staged draft has no Apply button once the issue closes, and a filter no warning to end
    // it from; drop them rather than strand them.
    const isClosing = updatedIssue.getIssueStatus() === IssueStatus.CLOSED;

    $issueDialogDetails.set({
        ...latestState,
        issue: updatedIssue,
        ...(isClosing && { ...revertDraftSelection(latestState), ...NO_CHECK_FILTER }),
        ...detailsUpdates,
    });
};

// Saves the issue with the given publish request, then resolves its items again.
// Returns whether it was saved; `onFailure` rolls back what was set ahead of the save.
export const updateIssueWithPublishRequest = async ({
    issueId,
    issue,
    dialogState,
    issueWithAssignees,
    nextPublishRequest,
    forceReloadItems = false,
    onFailure,
}: {
    issueId: string;
    issue: Issue;
    dialogState: IssueDialogState;
    issueWithAssignees?: IssueWithAssignees;
    nextPublishRequest: PublishRequest;
    forceReloadItems?: boolean;
    onFailure?: () => void;
}): Promise<boolean> => {
    const generation = issueMutationGeneration;
    const result = await updateIssue({
        id: issueId,
        title: issue.getTitle(),
        description: issue.getDescription(),
        status: issue.getIssueStatus(),
        approvers: issue.getApprovers().map(fromLegacyPrincipalKey),
        publishRequest: nextPublishRequest,
        publishFrom: issue.getPublishFrom(),
        publishTo: issue.getPublishTo(),
    });

    if (!isCurrentIssueMutation(issueId, generation)) {
        return false;
    }

    if (result.isErr()) {
        console.error(result.error);
        onFailure?.();
        $issueDialogDetails.setKey('itemsUpdating', false);
        notifyError(result.error.message);
        await flushQueuedIssueDialogItemsReload(issueId);
        return false;
    }

    const updatedIssue = result.value;

    applyUpdatedIssue(updatedIssue, dialogState, issueWithAssignees, {});
    await loadIssueDialogItems(updatedIssue, {
        forceReload: forceReloadItems,
        allowWhileUpdating: true,
        expectedPublishRequest: nextPublishRequest,
    });
    if (!isCurrentIssueMutation(issueId, generation)) {
        return false;
    }
    $issueDialogDetails.setKey('itemsUpdating', false);
    await flushQueuedIssueDialogItemsReload(issueId);

    const prefix = updatedIssue.getType() === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    notifyInfo(i18n(`${prefix}updated`));
    void loadIssueDialogList();

    return true;
};

// *
// * Internal
// *

const pendingIssueMutations = new Map<string, Promise<void>>();
let issueMutationGeneration = 0;
