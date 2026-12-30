// State of the details view of the issue dialog, what is derived from it and what reads it.
// It is written by the commands in `commands/`.

import { atom, computed, map } from 'nanostores';
import { type ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { IssueStatus } from '../../../../app/issue/IssueStatus';
import { IssueType } from '../../../shared/lib/cms/issue/IssueType';
import {
    calcDependantsSelection,
    filterShownDependantIds,
    hasHideableExcludedDependants,
} from '../../../shared/lib/cms/content/dependantsSelection';
import { isDraftSelectionSynced } from '../../../shared/lib/cms/content/draftSelection';
import {
    filterExcludableIds,
    getFailingIds,
    type PublicationCheck,
    type PublishChecks,
} from '../../../shared/lib/cms/content/publishChecks';
import { $issueDialog } from './issueDialog.store';

import type { Issue } from '../../../../app/issue/Issue';
import type { IssueComment } from '../../../../app/issue/IssueComment';
import type { IssueWithAssignees } from '../../../../app/issue/IssueWithAssignees';
import type { IssueDialogDetailsTab } from '../ui/issue/issueDialog.types';

//
// * Store state
//

export type IssueDialogDetailsStore = {
    // The issue the view shows. Set before the issue itself is loaded
    issueId?: string;
    // The loaded issue. Until then the one in the list is used
    issue?: Issue;
    issueLoading: boolean;
    issueError: boolean;

    // The tab that is open
    detailsTab: IssueDialogDetailsTab;

    // Comments, and the issue they belong to
    commentsLoading: boolean;
    commentsError: boolean;
    commentsIssueId?: string;
    comments: IssueComment[];
    // The text in the new comment field, and whether it is being sent
    commentText: string;
    commentSubmitting: boolean;

    // That field of the issue is being saved
    titleUpdating: boolean;
    statusUpdating: boolean;
    assigneesUpdating: boolean;
    scheduleUpdating: boolean;

    // The items or the selection are being saved
    itemsUpdating: boolean;
    // The items and their dependencies are being resolved, and whether the last resolve failed
    itemsLoading: boolean;
    itemsError: boolean;

    // The items of the issue
    items: ContentSummary[];
    // Dependencies: the rows loaded so far, the ids of all of them, and how many are loaded
    dependants: ContentSummary[];
    dependantIds: ContentId[];
    dependantWindow: number;
    // Dependencies that cannot be unticked
    requiredDependantIds: ContentId[];

    // The selection as ticked on screen: items without their children, unticked dependencies
    excludeChildrenIds: ContentId[];
    excludedDependantIds: ContentId[];
    // The last selection committed to the server; the baseline a reload compares against.
    appliedExcludeChildrenIds: ContentId[];
    appliedExcludedDependantIds: ContentId[];
    // Keep the full server selection separately: the visible applied exclusions are pruned to
    // the resolved tree, but hidden saved exclusions must survive a child toggle.
    serverExcludeChildrenIds: ContentId[];
    serverExcludedDependantIds: ContentId[];

    // What the server last told of the applied selection: the items failing each check, and the
    // ones with something to publish.
    invalidIds: ContentId[];
    inProgressIds: ContentId[];
    notPublishableIds: ContentId[];
    publishableIds: ContentId[];
    // The checks of every row, ticked or not: what its status column tells.
    rowChecks: PublishChecks;

    // The publish running from the request: whether it schedules, and its task once that started.
    publishing: 'publish' | 'schedule' | undefined;
    publishTaskId: string | undefined;

    // The in progress items are being marked as ready, in a task on the server, known by its id
    // once the server has taken it. The request shows as being saved meanwhile. The id stays after.
    markingAsReady: boolean;
    markAsReadyTaskId: string | undefined;
};

type DeleteCommentConfirmation = {
    open: boolean;
    commentId: string | undefined;
};

export const INITIAL_ISSUE_DIALOG_DETAILS_STATE: IssueDialogDetailsStore = {
    issueId: undefined,
    issue: undefined,
    issueLoading: false,
    issueError: false,
    detailsTab: 'comments',
    commentsLoading: false,
    commentsError: false,
    commentsIssueId: undefined,
    comments: [],
    commentText: '',
    commentSubmitting: false,
    titleUpdating: false,
    statusUpdating: false,
    assigneesUpdating: false,
    scheduleUpdating: false,
    itemsUpdating: false,
    itemsLoading: false,
    itemsError: false,
    items: [],
    excludeChildrenIds: [],
    dependants: [],
    dependantIds: [],
    dependantWindow: 0,
    excludedDependantIds: [],
    requiredDependantIds: [],
    invalidIds: [],
    inProgressIds: [],
    notPublishableIds: [],
    publishableIds: [],
    rowChecks: { invalidIds: [], inProgressIds: [], notPublishableIds: [] },
    appliedExcludeChildrenIds: [],
    appliedExcludedDependantIds: [],
    serverExcludeChildrenIds: [],
    serverExcludedDependantIds: [],
    publishing: undefined,
    publishTaskId: undefined,
    markingAsReady: false,
    markAsReadyTaskId: undefined,
};

export const $issueDialogDetails = map<IssueDialogDetailsStore>(structuredClone(INITIAL_ISSUE_DIALOG_DETAILS_STATE));

// Whether applied dependant exclusions are shown in the list ("Show/Hide excluded" toggle).
export const $showIssueDialogDetailsExcludedDependants = atom<boolean>(true);

export const $deleteCommentConfirmation = map<DeleteCommentConfirmation>({
    open: false,
    commentId: undefined,
});

//
// * Derived
//

export const $issueDialogDetailsIssue = computed(
    [$issueDialog, $issueDialogDetails],
    ({ issueId, issues }, { issue }) => {
        if (issue) {
            return issue;
        }
        return issues.find((item) => item.getIssue().getId() === issueId)?.getIssue();
    },
);

export const $isIssueDialogDetailsPublishRequest = computed($issueDialogDetailsIssue, (issue) => {
    return issue?.getType() === IssueType.PUBLISH_REQUEST;
});

export const $isIssueDialogDetailsClosed = computed($issueDialogDetailsIssue, (issue) => {
    return issue?.getIssueStatus() === IssueStatus.CLOSED;
});

export const $canIssueDialogDetailsPublish = computed(
    [$isIssueDialogDetailsPublishRequest, $isIssueDialogDetailsClosed],
    (isPublishRequest, isClosed) => isPublishRequest && !isClosed,
);

// The items tab is editable for standard issues too, which have no publish warnings: only the
// apply bar. The warnings are gated on the computed above.
export const $canIssueDialogDetailsEditSelection = computed(
    [$issueDialogDetailsIssue, $isIssueDialogDetailsClosed],
    (issue, isClosed) => !!issue && !isClosed,
);

export const $isIssueDialogDetailsSelectionSynced = computed($issueDialogDetails, isDraftSelectionSynced);

export const $issueDialogDetailsHasMoreDependants = computed(
    $issueDialogDetails,
    ({ dependantIds, dependantWindow }) => dependantWindow < dependantIds.length,
);

export const $issueDialogDetailsHasExcludedDependants = computed(
    $issueDialogDetails,
    ({ dependantIds, appliedExcludedDependantIds }) =>
        hasHideableExcludedDependants(dependantIds, appliedExcludedDependantIds),
);

// From the full id set, not the loaded window, and filtered by the "show excluded" toggle.
export const $issueDialogDetailsDependantsSelection = computed(
    [$issueDialogDetails, $showIssueDialogDetailsExcludedDependants],
    ({ dependantIds, requiredDependantIds, excludedDependantIds, appliedExcludedDependantIds }, showExcluded) =>
        calcDependantsSelection(
            filterShownDependantIds(dependantIds, appliedExcludedDependantIds, showExcluded),
            requiredDependantIds,
            excludedDependantIds,
        ),
);

/** True when "Exclude" can untick some of the in progress items. The others stay listed. */
export const $isIssueDialogDetailsInProgressExcludable = computed($issueDialogDetails, (state): boolean =>
    hasExcludableDependants(state, 'inProgress'),
);

/** True when "Exclude" can untick some of the invalid items. The others stay listed. */
export const $isIssueDialogDetailsInvalidExcludable = computed($issueDialogDetails, (state): boolean =>
    hasExcludableDependants(state, 'invalid'),
);

/** True when "Exclude" can untick some of the items the user cannot publish. The others stay listed. */
export const $isIssueDialogDetailsNotPublishableExcludable = computed($issueDialogDetails, (state): boolean =>
    hasExcludableDependants(state, 'notPublishable'),
);

//
// * Readers
//

export type IssueDialogState = ReturnType<typeof $issueDialog.get>;

// The open issue with what a save of it needs. Null when there is none, or when the given
// part of it is already being saved.
export const getIssueContext = (updatingKey?: IssueDetailsUpdatingKey): IssueContext | null => {
    const state = $issueDialogDetails.get();
    const issueId = state.issueId;

    if (!issueId || (updatingKey && state[updatingKey])) {
        return null;
    }

    const dialogState = $issueDialog.get();
    const issueWithAssignees = dialogState.issues.find((item) => item.getIssue().getId() === issueId);
    const issue = state.issue ?? issueWithAssignees?.getIssue();

    if (!issue) {
        return null;
    }

    return {
        issueId,
        dialogState,
        issueWithAssignees,
        issue,
    };
};

// The type of the given issue, from the loaded one or from the list. Standard when unknown.
export const resolveIssueType = (issueId: string, issues: IssueWithAssignees[], issue?: Issue): IssueType => {
    if (issue && issue.getId() === issueId) {
        return issue.getType();
    }

    return (
        issues
            .find((item) => item.getIssue().getId() === issueId)
            ?.getIssue()
            .getType() ?? IssueType.STANDARD
    );
};

//
// * Internal
//

type IssueDetailsUpdatingKey =
    | 'statusUpdating'
    | 'assigneesUpdating'
    | 'itemsUpdating'
    | 'titleUpdating'
    | 'scheduleUpdating';

type IssueContext = {
    issueId: string;
    dialogState: IssueDialogState;
    issueWithAssignees?: IssueWithAssignees;
    issue: Issue;
};

// Whether some of the items failing the given check are dependencies that can be unticked.
function hasExcludableDependants(state: IssueDialogDetailsStore, check: PublicationCheck): boolean {
    return filterExcludableIds(getFailingIds(state, check), state.dependantIds, state.requiredDependantIds).length > 0;
}
