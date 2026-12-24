// Commands that save the fields of the issue: its status, title, assignees and schedule.

import { parsePrincipalKey } from '@enonic/ui-utils';
import { IssueStatus } from '../../../../../app/issue/IssueStatus';
import { updateIssue } from '../../../../entities/issue/api/issues.api';
import { resolvePrincipalsByKeys } from '../../../../entities/principal/api/principals.api';
import { i18n } from '../../../../shared/i18n';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { fromLegacyPrincipalKey, toLegacyPrincipal } from '../../../../shared/lib/cms/security/legacy';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
import { loadIssueDialogList } from '../issueDialog.store';
import { $issueDialogDetails, getIssueContext } from '../issueDialogDetails.store';
import { applyUpdatedIssue, getIssueMutationGeneration, isCurrentIssueMutation, serializeIssueMutation } from './save';

export const updateIssueDialogStatus = (nextStatus: IssueStatus): Promise<boolean> =>
    serializeIssueMutation(false, () => updateIssueDialogStatusNow(nextStatus));

export const updateIssueDialogTitle = (nextTitle: string): Promise<void> =>
    serializeIssueMutation(undefined, () => updateIssueDialogTitleNow(nextTitle));

export const updateIssueDialogAssignees = (nextAssigneeIds: readonly string[]): Promise<void> =>
    serializeIssueMutation(undefined, () => updateIssueDialogAssigneesNow(nextAssigneeIds));

export const updateIssueDialogSchedule = (publishFrom: Date | undefined, publishTo: Date | undefined): Promise<void> =>
    serializeIssueMutation(undefined, () => updateIssueDialogScheduleNow(publishFrom, publishTo));

// *
// * Internal
// *

const updateIssueDialogStatusNow = async (nextStatus: IssueStatus): Promise<boolean> => {
    const context = getIssueContext('statusUpdating');
    if (!context) {
        return false;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;
    const generation = getIssueMutationGeneration();

    if (issue.getIssueStatus() === nextStatus) {
        return true;
    }

    $issueDialogDetails.setKey('statusUpdating', true);

    const result = await updateIssue({
        id: issueId,
        title: issue.getTitle(),
        description: issue.getDescription(),
        status: nextStatus,
        publishFrom: issue.getPublishFrom(),
        publishTo: issue.getPublishTo(),
    });

    if (!isCurrentIssueMutation(issueId, generation)) {
        return false;
    }

    if (result.isErr()) {
        console.error(result.error);
        $issueDialogDetails.setKey('statusUpdating', false);
        notifyError(result.error.message);
        return false;
    }

    const updatedIssue = result.value;

    applyUpdatedIssue(updatedIssue, dialogState, issueWithAssignees, { statusUpdating: false });

    void loadIssueDialogList();
    notifyInfo(i18n(getStatusMessageKey(updatedIssue.getType(), nextStatus)));
    return true;
};

const updateIssueDialogTitleNow = async (nextTitle: string): Promise<void> => {
    const context = getIssueContext('titleUpdating');
    if (!context) {
        return;
    }

    const { issueId, dialogState, issueWithAssignees, issue } = context;
    const generation = getIssueMutationGeneration();
    const trimmedTitle = nextTitle.trim();

    if (!trimmedTitle || issue.getTitle() === trimmedTitle) {
        return;
    }

    $issueDialogDetails.setKey('titleUpdating', true);

    const result = await updateIssue({
        id: issueId,
        title: trimmedTitle,
        description: issue.getDescription(),
        status: issue.getIssueStatus(),
        approvers: issue.getApprovers().map(fromLegacyPrincipalKey),
        publishFrom: issue.getPublishFrom(),
        publishTo: issue.getPublishTo(),
    });

    if (!isCurrentIssueMutation(issueId, generation)) {
        return;
    }

    if (result.isErr()) {
        console.error(result.error);
        $issueDialogDetails.setKey('titleUpdating', false);
        notifyError(result.error.message);
        return;
    }

    const updatedIssue = result.value;

    applyUpdatedIssue(updatedIssue, dialogState, issueWithAssignees, { titleUpdating: false });

    const prefix = updatedIssue.getType() === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    notifyInfo(i18n(`${prefix}updated`));
    void loadIssueDialogList();
};

const updateIssueDialogAssigneesNow = async (nextAssigneeIds: readonly string[]): Promise<void> => {
    const context = getIssueContext('assigneesUpdating');
    if (!context) {
        return;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;
    const generation = getIssueMutationGeneration();

    const currentAssigneeIds = issue.getApprovers().map((approver) => approver.toString());
    const nextIds = [...nextAssigneeIds].sort();
    const currentIds = [...currentAssigneeIds].sort();

    if (nextIds.length === currentIds.length && nextIds.every((id, index) => id === currentIds[index])) {
        return;
    }

    $issueDialogDetails.setKey('assigneesUpdating', true);

    const approvers = nextAssigneeIds.map(parsePrincipalKey);
    const updateResult = await updateIssue({
        id: issueId,
        title: issue.getTitle(),
        description: issue.getDescription(),
        status: issue.getIssueStatus(),
        approvers,
        publishFrom: issue.getPublishFrom(),
        publishTo: issue.getPublishTo(),
    });

    if (!isCurrentIssueMutation(issueId, generation)) {
        return;
    }

    if (updateResult.isErr()) {
        console.error(updateResult.error);
        $issueDialogDetails.setKey('assigneesUpdating', false);
        notifyError(updateResult.error.message);
        return;
    }

    const updatedIssue = updateResult.value;

    let assignees = issueWithAssignees?.getAssignees() ?? [];
    if (approvers.length > 0) {
        const result = await resolvePrincipalsByKeys(approvers);
        if (!isCurrentIssueMutation(issueId, generation)) {
            return;
        }
        result.match(
            (principals) => {
                assignees = principals.map(toLegacyPrincipal);
            },
            (error) => {
                console.error(error);
            },
        );
    } else {
        assignees = [];
    }

    applyUpdatedIssue(updatedIssue, dialogState, issueWithAssignees, { assigneesUpdating: false }, assignees);

    const prefix = updatedIssue.getType() === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    notifyInfo(i18n(`${prefix}updated`));
    void loadIssueDialogList();
};

const updateIssueDialogScheduleNow = async (
    publishFrom: Date | undefined,
    publishTo: Date | undefined,
): Promise<void> => {
    const context = getIssueContext('scheduleUpdating');
    if (!context) {
        return;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;
    const generation = getIssueMutationGeneration();

    $issueDialogDetails.setKey('scheduleUpdating', true);

    const result = await updateIssue({
        id: issueId,
        title: issue.getTitle(),
        description: issue.getDescription(),
        status: issue.getIssueStatus(),
        approvers: issue.getApprovers().map(fromLegacyPrincipalKey),
        publishRequest: issue.getPublishRequest() ?? undefined,
        publishFrom,
        publishTo,
    });

    if (!isCurrentIssueMutation(issueId, generation)) {
        return;
    }

    if (result.isErr()) {
        console.error(result.error);
        $issueDialogDetails.setKey('scheduleUpdating', false);
        notifyError(result.error.message);
        return;
    }

    const updatedIssue = result.value;
    applyUpdatedIssue(updatedIssue, dialogState, issueWithAssignees, { scheduleUpdating: false });

    void loadIssueDialogList();
    const prefix = updatedIssue.getType() === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    notifyInfo(i18n(`${prefix}updated`));
};

const getStatusMessageKey = (issueType: IssueType, status: IssueStatus): string => {
    const prefix = issueType === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    const suffix = status === IssueStatus.CLOSED ? 'closed' : 'open';
    return `${prefix}${suffix}`;
};
