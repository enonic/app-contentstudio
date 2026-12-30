// Commands of the comments of the issue: load them, write, change and delete one,
// and the confirmation asked before a delete.

import {
    createIssueComment,
    deleteIssueComment,
    listIssueComments,
    updateIssueComment,
} from '../../../../entities/issue/api/issues.api';
import { i18n } from '../../../../shared/i18n';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { requireCurrentUser } from '../../../../shared/lib/cms/security/auth';
import { notifyError, notifyInfo } from '../../../../shared/notifications';
import { $issueDialog } from '../issueDialog.store';
import { $deleteCommentConfirmation, $issueDialogDetails, resolveIssueType } from '../issueDialogDetails.store';

export const setIssueDialogCommentText = (commentText: string): void => {
    $issueDialogDetails.setKey('commentText', commentText);
};

export const loadIssueDialogComments = async (
    nextIssueId?: string,
    options: LoadIssueDialogCommentsOptions = {},
): Promise<void> => {
    const state = $issueDialogDetails.get();
    const issueId = nextIssueId ?? state.issueId;

    if (!issueId || (state.commentsLoading && !options.forceReload)) {
        return;
    }

    const requestId = ++commentsRequestId;

    $issueDialogDetails.set({
        ...state,
        commentsLoading: true,
        commentsError: false,
    });

    const result = await listIssueComments(issueId);

    if (result.isErr()) {
        console.error(result.error);
        const latestState = $issueDialogDetails.get();

        if (latestState.issueId !== issueId || requestId !== commentsRequestId) {
            return;
        }
        $issueDialogDetails.set({
            ...latestState,
            commentsLoading: false,
            commentsError: true,
        });
        return;
    }

    const latestState = $issueDialogDetails.get();

    if (latestState.issueId !== issueId || requestId !== commentsRequestId) {
        return;
    }

    $issueDialogDetails.set({
        ...latestState,
        comments: result.value,
        commentsIssueId: issueId,
        commentsLoading: false,
        commentsError: false,
    });
};

export const submitIssueDialogComment = async (): Promise<boolean> => {
    const state = $issueDialogDetails.get();
    const issueId = state.issueId;

    if (!issueId) {
        return false;
    }

    const trimmedComment = state.commentText.trim();

    if (!trimmedComment || state.commentSubmitting) {
        return false;
    }

    $issueDialogDetails.setKey('commentSubmitting', true);

    const dialogState = $issueDialog.get();
    const issueType = resolveIssueType(issueId, dialogState.issues, state.issue);

    const result = await createIssueComment({
        issueId,
        text: trimmedComment,
        creator: requireCurrentUser().key,
    });

    if (result.isErr()) {
        console.error(result.error);
        $issueDialogDetails.setKey('commentSubmitting', false);
        const baseMessage = i18n(getCommentErrorMessageKey(issueType));
        const errorMessage = result.error.message;
        const fallbackMessage =
            errorMessage && errorMessage !== baseMessage ? `${baseMessage} ${errorMessage}` : baseMessage;
        notifyError(fallbackMessage);
        return false;
    }

    const comment = result.value;
    const latestState = $issueDialogDetails.get();
    const existingComments = latestState.commentsIssueId === issueId ? latestState.comments : [];

    $issueDialogDetails.set({
        ...latestState,
        comments: [...existingComments, comment],
        commentsIssueId: issueId,
        commentText: '',
        commentSubmitting: false,
    });
    notifyInfo(i18n(getCommentMessageKey(issueType)));
    return true;
};

export const updateIssueDialogComment = async (commentId: string, text: string): Promise<boolean> => {
    const state = $issueDialogDetails.get();
    const issueId = state.issueId;

    if (!issueId || !commentId) {
        return false;
    }

    const trimmedText = text.trim();

    if (!trimmedText) {
        return false;
    }

    const dialogState = $issueDialog.get();
    const issueType = resolveIssueType(issueId, dialogState.issues, state.issue);

    const result = await updateIssueComment({ commentId, text: trimmedText });

    if (result.isErr()) {
        console.error(result.error);
        notifyError(result.error.message);
        return false;
    }

    const updatedComment = result.value;
    const latestState = $issueDialogDetails.get();

    if (latestState.issueId !== issueId) {
        return true;
    }

    $issueDialogDetails.set({
        ...latestState,
        comments: latestState.comments.map((comment) => {
            if (comment.getId() !== commentId) {
                return comment;
            }
            return updatedComment;
        }),
    });
    notifyInfo(i18n(getCommentUpdatedMessageKey(issueType)));
    return true;
};

export const deleteIssueDialogComment = async (commentId: string): Promise<boolean> => {
    const state = $issueDialogDetails.get();
    const issueId = state.issueId;

    if (!issueId || !commentId) {
        return false;
    }

    const dialogState = $issueDialog.get();
    const issueType = resolveIssueType(issueId, dialogState.issues, state.issue);

    const result = await deleteIssueComment(commentId);

    if (result.isErr()) {
        console.error(result.error);
        notifyError(result.error.message);
        return false;
    }

    const deleted = result.value;
    const latestState = $issueDialogDetails.get();

    if (!deleted || latestState.issueId !== issueId) {
        return deleted;
    }

    $issueDialogDetails.set({
        ...latestState,
        comments: latestState.comments.filter((comment) => comment.getId() !== commentId),
    });
    notifyInfo(i18n(getCommentDeletedMessageKey(issueType)));
    return true;
};

export const openDeleteCommentConfirmation = (commentId: string): void => {
    $deleteCommentConfirmation.set({ open: true, commentId });
};

export const closeDeleteCommentConfirmation = (): void => {
    $deleteCommentConfirmation.set({ open: false, commentId: undefined });
};

export const isDeleteCommentConfirmationOpen = (): boolean => {
    return $deleteCommentConfirmation.get().open;
};

/** Makes the load that is running, if any, drop its result. */
export function cancelIssueDialogCommentsLoad(): void {
    commentsRequestId += 1;
}

// *
// * Internal
// *

type LoadIssueDialogCommentsOptions = {
    forceReload?: boolean;
};

let commentsRequestId = 0;

const getCommentMessageKey = (issueType: IssueType): string => {
    const prefix = issueType === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    return `${prefix}commentAdded`;
};

const getCommentErrorMessageKey = (issueType: IssueType): string => {
    const prefix = issueType === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    return `${prefix}commentError`;
};

const getCommentUpdatedMessageKey = (issueType: IssueType): string => {
    const prefix = issueType === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    return `${prefix}commentUpdated`;
};

const getCommentDeletedMessageKey = (issueType: IssueType): string => {
    const prefix = issueType === IssueType.PUBLISH_REQUEST ? 'notify.publishRequest.' : 'notify.issue.';
    return `${prefix}commentDeleted`;
};
