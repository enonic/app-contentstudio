// Commands that show an issue in the details view: reset the view for it, load it, switch its tab.

import type { Issue } from '../../../../../app/issue/Issue';
import { fetchIssue } from '../../../../entities/issue/api/issues.api';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import type { IssueDialogDetailsTab } from '../../ui/issue/issueDialog.types';
import { $issueDialog } from '../issueDialog.store';
import {
    $deleteCommentConfirmation,
    $issueDialogDetails,
    $showIssueDialogDetailsExcludedDependants,
    INITIAL_ISSUE_DIALOG_DETAILS_STATE,
    resolveIssueType,
} from '../issueDialogDetails.store';
import { cancelIssueDialogCommentsLoad } from './comments';
import { cancelIssueDialogItemsLoad } from './load';
import { cancelIssueMutations } from './save';

// Shared with the service wiring, which resets details on issue dialog view changes.
export const resetIssueDialogDetails = (issueId?: string): void => {
    const baseState = structuredClone(INITIAL_ISSUE_DIALOG_DETAILS_STATE);
    cancelIssueMutations();
    cancelIssueDialogItemsLoad();
    cancelIssueDialogCommentsLoad();
    $issueDialogDetails.set({
        ...baseState,
        issueId,
        detailsTab: resolveDefaultDetailsTab(issueId),
    });
    $showIssueDialogDetailsExcludedDependants.set(true);
    $deleteCommentConfirmation.set({ open: false, commentId: undefined });
};

export const loadIssueDialogIssue = async (nextIssueId?: string): Promise<void> => {
    const state = $issueDialogDetails.get();
    const issueId = nextIssueId ?? state.issueId;

    if (!issueId || state.issueLoading) {
        return;
    }

    if (state.issue && state.issue.getId() === issueId) {
        return;
    }

    $issueDialogDetails.set({
        ...state,
        issueLoading: true,
        issueError: false,
    });

    try {
        const issueResult = await fetchIssue(issueId);

        if (issueResult.isErr()) {
            handleIssueLoadError(issueResult.error, issueId);
            return;
        }

        const issue = issueResult.value;
        const latestState = $issueDialogDetails.get();

        if (latestState.issueId !== issueId) {
            return;
        }

        const defaultTab = resolveDefaultDetailsTab(issueId, issue);
        const nextTab =
            latestState.detailsTab === INITIAL_ISSUE_DIALOG_DETAILS_STATE.detailsTab
                ? defaultTab
                : latestState.detailsTab;

        $issueDialogDetails.set({
            ...latestState,
            issue,
            issueLoading: false,
            issueError: false,
            detailsTab: nextTab,
        });
    } catch (error) {
        // Throws escaping the Result contract (e.g. Issue.fromJson on a
        // malformed payload) must not leave the details panel loading forever.
        handleIssueLoadError(error, issueId);
    }
};

export const setIssueDialogDetailsTab = (detailsTab: IssueDialogDetailsTab): void => {
    $issueDialogDetails.setKey('detailsTab', detailsTab);
};

// *
// * Internal
// *

const handleIssueLoadError = (error: unknown, issueId: string): void => {
    console.error(error);
    const latestState = $issueDialogDetails.get();

    if (latestState.issueId !== issueId) {
        return;
    }

    $issueDialogDetails.set({
        ...latestState,
        issueLoading: false,
        issueError: true,
    });
};

const resolveDefaultDetailsTab = (issueId?: string, issue?: Issue): IssueDialogDetailsTab => {
    if (!issueId) {
        return INITIAL_ISSUE_DIALOG_DETAILS_STATE.detailsTab;
    }

    const dialogState = $issueDialog.get();
    const issueType = resolveIssueType(issueId, dialogState.issues, issue);
    return issueType === IssueType.PUBLISH_REQUEST ? 'items' : 'comments';
};
