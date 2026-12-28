// Commands that change which of the listed dependencies are included.
// A tick is only staged on screen; the issue is saved with it once it is applied.

import { type ContentId } from '../../../../../app/content/ContentId';
import { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { buildItemsFromIds } from '../../../../shared/lib/cms/content/buildItems';
import { nextDependantExclusions } from '../../../../shared/lib/cms/content/dependantsSelection';
import {
    commitDraftSelection,
    revertDraftSelection,
    withIdExcluded,
} from '../../../../shared/lib/cms/content/draftSelection';
import { hasContentIdInIds, isIdsEqual, uniqueIds } from '../../../../shared/lib/cms/content/ids';
import {
    $isIssueDialogDetailsSelectionSynced,
    $issueDialogDetails,
    $issueDialogDetailsDependantsSelection,
    $showIssueDialogDetailsExcludedDependants,
    getIssueContext,
} from '../issueDialogDetails.store';
import { mergePersistedDependantExclusions, syncShowExcludedDependants } from './load';
import { serializeIssueMutation, updateIssueWithPublishRequest } from './save';

export const setIssueDialogDetailsDependantIncluded = (id: ContentId, included: boolean): void => {
    const state = $issueDialogDetails.get();
    if (hasContentIdInIds(id, state.requiredDependantIds)) {
        return;
    }

    const next = withIdExcluded(state.excludedDependantIds, id, !included);

    if (next !== state.excludedDependantIds) {
        $issueDialogDetails.setKey('excludedDependantIds', next);
    }
};

export const applyDraftIssueDialogDetailsSelection = (): Promise<void> =>
    serializeIssueMutation(undefined, applyDraftIssueDialogDetailsSelectionNow);

export const cancelDraftIssueDialogDetailsSelection = (): void => {
    if ($isIssueDialogDetailsSelectionSynced.get()) {
        return;
    }

    const state = $issueDialogDetails.get();
    $issueDialogDetails.set({ ...state, ...revertDraftSelection(state) });
};

/** Unticks the given dependencies on top of the applied selection, and saves the request. */
export const excludeIssueDialogDependants = (ids: ContentId[]): Promise<void> =>
    serializeIssueMutation(undefined, () => excludeIssueDialogDependantsNow(ids));

export const toggleIssueDialogDetailsShowExcludedDependants = (): void => {
    $showIssueDialogDetailsExcludedDependants.set(!$showIssueDialogDetailsExcludedDependants.get());
};

export const toggleIssueDialogDetailsDependantsSelection = (): void => {
    // Read the computed: it defines the rows on screen, so a batch toggle skips hidden ones.
    const selection = $issueDialogDetailsDependantsSelection.get();
    if (selection.selectableIds.length === 0) {
        return;
    }

    const { excludedDependantIds } = $issueDialogDetails.get();
    $issueDialogDetails.setKey('excludedDependantIds', nextDependantExclusions(selection, excludedDependantIds));
};

// *
// * Internal
// *

const applyDraftIssueDialogDetailsSelectionNow = async (): Promise<void> => {
    if ($isIssueDialogDetailsSelectionSynced.get()) {
        return;
    }

    const context = getIssueContext('itemsUpdating');
    if (!context) {
        return;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;

    const publishRequest = issue.getPublishRequest();
    if (!publishRequest) {
        return;
    }

    const state = $issueDialogDetails.get();
    const { excludeChildrenIds, excludedDependantIds, appliedExcludeChildrenIds, appliedExcludedDependantIds } = state;

    // `includeChildren` is a per-item flag rather than a persisted list, so the draft exclusions
    // are folded back into the request items on the way out. Ids come from the request, not from
    // `state.items`: Apply changes flags, never membership.
    const nextPublishRequest = PublishRequest.create(publishRequest)
        .setPublishRequestItems(buildItemsFromIds(publishRequest.getItemsIds(), excludeChildrenIds))
        .setExcludeIds(
            mergePersistedDependantExclusions(
                publishRequest.getExcludeIds(),
                appliedExcludedDependantIds,
                excludedDependantIds,
            ),
        )
        .build();

    // Applied advances before the PUT so the reload it triggers - and the debounced issue server
    // event behind it - see an unchanged server baseline instead of a third-party conflict.
    $issueDialogDetails.set({
        ...state,
        itemsUpdating: true,
        ...commitDraftSelection(state),
    });
    syncShowExcludedDependants();

    await updateIssueWithPublishRequest({
        issueId,
        issue,
        dialogState,
        issueWithAssignees,
        nextPublishRequest,
        onFailure: () => {
            if ($issueDialogDetails.get().issueId !== issueId) {
                return;
            }
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                appliedExcludeChildrenIds,
                appliedExcludedDependantIds,
            });
        },
    });
};

const excludeIssueDialogDependantsNow = async (ids: ContentId[]): Promise<void> => {
    const context = getIssueContext('itemsUpdating');
    if (!context) {
        return;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;

    const publishRequest = issue.getPublishRequest();
    if (!publishRequest) {
        return;
    }

    const state = $issueDialogDetails.get();
    // Added to the applied ones as they are now: a save this one waited for may have changed them.
    const nextApplied = uniqueIds([...state.appliedExcludedDependantIds, ...ids]);
    // The error-bar exclusions apply immediately, so the banner never appears for them; anything
    // the user has staged separately stays staged.
    const nextDraft = uniqueIds([...state.excludedDependantIds, ...nextApplied]);

    if (
        isIdsEqual(state.appliedExcludedDependantIds, nextApplied) &&
        isIdsEqual(state.excludedDependantIds, nextDraft)
    ) {
        return;
    }

    $issueDialogDetails.set({
        ...state,
        itemsUpdating: true,
        excludedDependantIds: nextDraft,
        appliedExcludedDependantIds: nextApplied,
    });

    const nextPublishRequest = PublishRequest.create(publishRequest)
        .setExcludeIds(
            mergePersistedDependantExclusions(
                publishRequest.getExcludeIds(),
                state.appliedExcludedDependantIds,
                nextApplied,
            ),
        )
        .build();

    await updateIssueWithPublishRequest({
        issueId,
        issue,
        dialogState,
        issueWithAssignees,
        nextPublishRequest,
        onFailure: () => {
            if ($issueDialogDetails.get().issueId !== issueId) {
                return;
            }
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                excludedDependantIds: state.excludedDependantIds,
                appliedExcludedDependantIds: state.appliedExcludedDependantIds,
            });
        },
    });
};
