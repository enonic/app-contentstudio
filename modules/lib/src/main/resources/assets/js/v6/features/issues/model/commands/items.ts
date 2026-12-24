// Commands that change the items of the issue, and whether their children come along.
// Each change saves the issue and resolves its dependencies again.

import { type ContentId } from '../../../../../app/content/ContentId';
import { PublishRequest } from '../../../../../app/issue/PublishRequest';
import { PublishRequestItem } from '../../../../../app/issue/PublishRequestItem';
import { buildItemsFromIds } from '../../../../shared/lib/cms/content/buildItems';
import { withIdExcluded } from '../../../../shared/lib/cms/content/draftSelection';
import { isIdsEqual, uniqueIds } from '../../../../shared/lib/cms/content/ids';
import { $issueDialogDetails, getIssueContext } from '../issueDialogDetails.store';
import { invalidateIssueDialogItemsLoad, queueIssueDialogItemsReload } from './load';
import { serializeIssueMutation, updateIssueWithPublishRequest } from './save';

export const updateIssueDialogItems = (nextItemIds: ContentId[]): Promise<void> =>
    serializeIssueMutation(undefined, () => updateIssueDialogItemsNow(nextItemIds));

export const setIssueDialogDetailsItemIncludeChildren = (id: ContentId, includeChildren: boolean): Promise<void> =>
    serializeIssueMutation(undefined, () => setIssueDialogDetailsItemIncludeChildrenNow(id, includeChildren));

// *
// * Internal
// *

const updateIssueDialogItemsNow = async (nextItemIds: ContentId[]): Promise<void> => {
    const context = getIssueContext('itemsUpdating');
    if (!context) {
        return;
    }
    const { issueId, dialogState, issueWithAssignees, issue } = context;

    const nextUniqueIds = uniqueIds(nextItemIds);
    const publishRequest = issue.getPublishRequest();
    const currentItemIds = publishRequest?.getItemsIds() ?? [];
    if (isIdsEqual(currentItemIds, nextUniqueIds)) {
        return;
    }

    const nextIdStrings = new Set(nextUniqueIds.map((id) => id.toString()));
    const state = $issueDialogDetails.get();

    $issueDialogDetails.set({
        ...state,
        itemsUpdating: true,
        excludeChildrenIds: state.excludeChildrenIds.filter((id) => nextIdStrings.has(id.toString())),
        appliedExcludeChildrenIds: state.appliedExcludeChildrenIds.filter((id) => nextIdStrings.has(id.toString())),
    });

    // Sourced from the server request, not the draft: adding or removing an item must not
    // silently commit a staged children toggle on the others.
    const includeChildrenById = new Map(
        (publishRequest?.getItems() ?? []).map((item) => [item.getId().toString(), item.isIncludeChildren()]),
    );
    const nextItems = nextUniqueIds.map((id) =>
        PublishRequestItem.create()
            .setId(id)
            .setIncludeChildren(includeChildrenById.get(id.toString()) ?? true)
            .build(),
    );
    const nextPublishRequest = PublishRequest.create(publishRequest ?? undefined)
        .setPublishRequestItems(nextItems)
        .build();

    await updateIssueWithPublishRequest({
        issueId,
        issue,
        dialogState,
        issueWithAssignees,
        nextPublishRequest,
        forceReloadItems: true,
        onFailure: () => {
            if ($issueDialogDetails.get().issueId !== issueId) {
                return;
            }
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                excludeChildrenIds: state.excludeChildrenIds,
                appliedExcludeChildrenIds: state.appliedExcludeChildrenIds,
            });
        },
    });
};

const setIssueDialogDetailsItemIncludeChildrenNow = async (id: ContentId, includeChildren: boolean): Promise<void> => {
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
    const serverChildren = publishRequest.getExcludeChildrenIds();
    const nextChildren = withIdExcluded(serverChildren, id, !includeChildren);
    if (nextChildren === serverChildren) {
        return;
    }

    // Invalidate any older resolve before the save begins, so it cannot clear loading or
    // replace the dependant tree for the selection that was just changed.
    invalidateIssueDialogItemsLoad();
    $issueDialogDetails.set({
        ...state,
        excludeChildrenIds: nextChildren,
        appliedExcludeChildrenIds: nextChildren,
        itemsUpdating: true,
        itemsLoading: true,
        itemsError: false,
    });

    // Keep server exclusions hidden by the current dependency tree.
    const nextPublishRequest = PublishRequest.create(publishRequest)
        .setPublishRequestItems(buildItemsFromIds(publishRequest.getItemsIds(), nextChildren))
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
            // This toggle invalidated a resolve already in flight. Replay it after rollback,
            // even when no new reload arrived during the save.
            if (state.itemsLoading || state.itemsError) {
                queueIssueDialogItemsReload(issueId);
            }
            $issueDialogDetails.set({
                ...$issueDialogDetails.get(),
                excludeChildrenIds: state.excludeChildrenIds,
                appliedExcludeChildrenIds: state.appliedExcludeChildrenIds,
                itemsLoading: state.itemsLoading,
                itemsError: state.itemsError,
            });
        },
    });
};
