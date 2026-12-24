import { type ResultAsync } from 'neverthrow';
import { type Principal, type PrincipalKey } from '@enonic/ui-types';
import { requestJson } from '@enonic/ui-utils/request';
import type { AppError } from '@enonic/ui-utils';
import { Issue } from '../../../../app/issue/Issue';
import { IssueComment } from '../../../../app/issue/IssueComment';
import { IssueStatus } from '../../../../app/issue/IssueStatus';
import { IssueType } from '../../../shared/lib/cms/issue/IssueType';
import { IssueWithAssignees } from '../../../../app/issue/IssueWithAssignees';
import { type PublishRequest } from '../../../../app/issue/PublishRequest';
import { type IssueCommentJson } from './IssueCommentJson';
import { type IssueJson } from '../../../../app/issue/json/IssueJson';
import { type IssueWithAssigneesJson } from '../../../../app/issue/json/IssueWithAssigneesJson';
import { type ResultMetadataJson } from '../../../shared/api/ResultMetadataJson';
import { parsePrincipal, type PrincipalJson } from '../../../shared/lib/cms/security/principal';
import { getCmsProjectUrl } from '../../../shared/lib/url/cms';

export type ListIssuesParams = {
    from: number;
    size: number;
};

export type ListIssuesResult = {
    issues: IssueWithAssignees[];
    totalHits: number;
};

export type FindIssueAssigneesParams = {
    query?: string;
    size?: number;
};

export type CreateIssueParams = {
    title: string;
    description: string;
    approvers?: PrincipalKey[];
    publishRequest: PublishRequest;
    type?: IssueType;
    schedule?: { from?: Date; to?: Date };
};

export type UpdateIssueParams = {
    id: string;
    title: string;
    description: string;
    status: IssueStatus;
    approvers?: PrincipalKey[];
    publishRequest?: PublishRequest;
    publishFrom?: Date;
    publishTo?: Date;
};

export type CreateIssueCommentParams = {
    issueId: string;
    text: string;
    creator: PrincipalKey;
};

export type UpdateIssueCommentParams = {
    commentId: string;
    text: string;
};

type ListIssuesResponseJson = {
    issues: IssueWithAssigneesJson[];
    metadata: ResultMetadataJson;
};

type FindIssueAssigneesResponseJson = {
    principals: PrincipalJson[];
};

type FindIssuesResponseJson = {
    issues: IssueJson[];
};

type ListIssueCommentsResponseJson = {
    issueComments: IssueCommentJson[];
    metadata: ResultMetadataJson;
};

type DeleteIssueCommentResponseJson = {
    ids: string[];
};

/**
 * List issues with assignees for a page window (project-scoped, non-content endpoint).
 * Used by: features/issues/model/issueDialog.store.
 */
export function listIssues({ from, size }: ListIssuesParams): ResultAsync<ListIssuesResult, AppError> {
    const body = {
        type: null,
        from,
        size,
        assignedToMe: false,
        createdByMe: false,
        resolveAssignees: true,
    };

    return requestJson<ListIssuesResponseJson>(getCmsProjectUrl('issue/list'), { method: 'POST', body }).map(
        (json) => ({
            issues: json.issues.map((issue) => IssueWithAssignees.fromJson(issue)),
            totalHits: json.metadata.totalHits,
        }),
    );
}

/**
 * Search the users that can be assigned to an issue of the project (project-scoped, non-content endpoint).
 * Used by: features/shared/selectors/principal.
 */
export function findIssueAssignees({ query, size }: FindIssueAssigneesParams): ResultAsync<Principal[], AppError> {
    const params = new URLSearchParams();
    if (query) {
        params.append('query', query);
    }
    if (size != null) {
        params.append('size', String(size));
    }

    const url = `${getCmsProjectUrl('issue/assignees')}?${params.toString()}`;

    return requestJson<FindIssueAssigneesResponseJson>(url).map((json) => json.principals.map(parsePrincipal));
}

/**
 * Create an issue (project-scoped, non-content endpoint).
 * Used by: features/issues/model/newIssueDialog.store,
 * features/publication/model/commands/submit.
 */
export function createIssue({
    title,
    description,
    approvers,
    publishRequest,
    type,
    schedule,
}: CreateIssueParams): ResultAsync<Issue, AppError> {
    const body = {
        title,
        description,
        ...(approvers != null && { approvers }),
        publishRequest: publishRequest.toJson(),
        ...(type != null && { type: IssueType[type] }),
        schedule: toScheduleJson(schedule),
    };

    return requestJson<IssueJson>(getCmsProjectUrl('issue/create'), { method: 'POST', body }).map(Issue.fromJson);
}

/**
 * Fetch a single issue by id (project-scoped, non-content endpoint).
 * Used by: features/issues/model/commands/issue, features/issues/model/issueDialogDetails.service.
 */
export function fetchIssue(issueId: string, projectName?: string): ResultAsync<Issue, AppError> {
    const url = `${getCmsProjectUrl('issue/id', projectName)}?id=${encodeURIComponent(issueId)}`;
    return requestJson<IssueJson>(url).map(Issue.fromJson);
}

const FIND_ISSUES_SIZE = 10;

/**
 * Find issues that contain the content, most recently modified first (project-scoped, non-content endpoint).
 * Used by: pages/wizard/model/wizardPublishRequest.service.
 */
export function findIssuesByContent(contentId: string, status: IssueStatus): ResultAsync<Issue[], AppError> {
    const body = {
        status: IssueStatus[status],
        from: 0,
        size: FIND_ISSUES_SIZE,
        contentIds: [contentId],
    };

    return requestJson<FindIssuesResponseJson>(getCmsProjectUrl('issue/findIssues'), { method: 'POST', body }).map(
        (json) =>
            json.issues
                .map(Issue.fromJson)
                .sort((a, b) => b.getModifiedTime().getTime() - a.getModifiedTime().getTime()),
    );
}

/**
 * Update an issue (project-scoped, non-content endpoint).
 * Used by: features/issues/model/commands/fields, features/issues/model/commands/save.
 */
export function updateIssue({
    id,
    title,
    description,
    status,
    approvers,
    publishRequest,
    publishFrom,
    publishTo,
}: UpdateIssueParams): ResultAsync<Issue, AppError> {
    const body = {
        id,
        title,
        description,
        status: IssueStatus[status],
        publishSchedule: {
            from: publishFrom?.toISOString() ?? null,
            to: publishTo?.toISOString() ?? null,
        },
        isPublish: false,
        autoSave: false,
        ...(approvers != null && { approvers }),
        ...(publishRequest != null && { publishRequest: publishRequest.toJson() }),
    };

    return requestJson<IssueJson>(getCmsProjectUrl('issue/update'), { method: 'POST', body }).map(Issue.fromJson);
}

/**
 * List all comments of an issue, sorted by created time ascending.
 * Used by: features/issues/model/commands/comments.
 */
export function listIssueComments(issueId: string): ResultAsync<IssueComment[], AppError> {
    const body = { issue: issueId, from: 0, size: 150 };

    return requestJson<ListIssueCommentsResponseJson>(getCmsProjectUrl('issue/comment/list'), {
        method: 'POST',
        body,
    }).map((json) =>
        json.issueComments
            .map(IssueComment.fromJson)
            .sort((a, b) => a.getCreatedTime().getTime() - b.getCreatedTime().getTime()),
    );
}

/**
 * Create a comment on an issue (project-scoped, non-content endpoint).
 * Used by: features/issues/model/commands/comments.
 */
export function createIssueComment({
    issueId,
    text,
    creator,
}: CreateIssueCommentParams): ResultAsync<IssueComment, AppError> {
    const body = { issue: issueId, text, creator };

    return requestJson<IssueCommentJson>(getCmsProjectUrl('issue/comment'), { method: 'POST', body }).map(
        IssueComment.fromJson,
    );
}

/**
 * Update an existing issue comment (project-scoped, non-content endpoint).
 * Used by: features/issues/model/commands/comments.
 */
export function updateIssueComment({ commentId, text }: UpdateIssueCommentParams): ResultAsync<IssueComment, AppError> {
    const body = { comment: commentId, text };

    return requestJson<IssueCommentJson>(getCmsProjectUrl('issue/comment/update'), { method: 'POST', body }).map(
        IssueComment.fromJson,
    );
}

/**
 * Delete an issue comment; resolves to whether anything was deleted.
 * Used by: features/issues/model/commands/comments.
 */
export function deleteIssueComment(commentId: string): ResultAsync<boolean, AppError> {
    const body = { comment: commentId };

    return requestJson<DeleteIssueCommentResponseJson>(getCmsProjectUrl('issue/comment/delete'), {
        method: 'POST',
        body,
    }).map((json) => json.ids.length > 0);
}

// *
// * Internal
// *

type ScheduleJson = {
    from: string | null;
    to: string | null;
};

// No schedule without a date. A date left out stays empty: nothing is filled in for it.
function toScheduleJson(schedule: CreateIssueParams['schedule']): ScheduleJson | null {
    if (schedule?.from == null && schedule?.to == null) return null;

    return {
        from: schedule.from?.toISOString() ?? null,
        to: schedule.to?.toISOString() ?? null,
    };
}
