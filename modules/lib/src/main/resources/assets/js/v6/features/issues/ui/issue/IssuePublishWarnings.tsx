// The status area of an open publish request: the entries shared with the publication dialog,
// told the state of the request and wired to its commands. Publishing stays in the footer, so
// the ready entry has no button.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $taskStore } from '../../../../entities/task';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import { PublicationStatusEntries } from '../../../shared/publication/warnings/PublicationStatusEntries';
import {
    $isIssueDialogDetailsSelectionSynced,
    $issueDialogDetails,
    $issueDialogDetailsExcludableCounts,
} from '../../model/issueDialogDetails.store';
import { excludeIssueDialogFailingDependants, markIssueDialogInProgressAsReady } from '../../model/commands/checks';
import { toggleIssueDialogCheckFilter } from '../../model/commands/filter';
import { reloadIssueDialogItems } from '../../model/commands/load';
import {
    applyDraftIssueDialogDetailsSelection,
    cancelDraftIssueDialogDetailsSelection,
} from '../../model/commands/selection';

const ISSUE_PUBLISH_WARNINGS_NAME = 'IssuePublishWarnings';

export const IssuePublishWarnings = (): ReactElement => {
    const {
        itemsLoading,
        itemsUpdating,
        itemsError,
        inProgressIds,
        invalidIds,
        notPublishableIds,
        publishableIds,
        checkFilter,
        markingAsReady,
        markAsReadyTaskId,
    } = useStore($issueDialogDetails, {
        keys: [
            'itemsLoading',
            'itemsUpdating',
            'itemsError',
            'inProgressIds',
            'invalidIds',
            'notPublishableIds',
            'publishableIds',
            'checkFilter',
            'markingAsReady',
            'markAsReadyTaskId',
        ],
    });
    // ? Read, not tracked here: the command tracks the task, and goes on doing so when the
    // ? view moves away. Nothing until the server has taken the task.
    const { tasks } = useStore($taskStore);
    const markAsReadyTask = markAsReadyTaskId != null ? tasks.get(markAsReadyTaskId) : undefined;
    const markAsReadyProgress = markingAsReady ? (markAsReadyTask?.progress ?? 0) : undefined;
    const excludableCounts = useStore($issueDialogDetailsExcludableCounts);
    const isSelectionSynced = useStore($isIssueDialogDetailsSelectionSynced);

    return (
        <PublicationStatusEntries
            // Saving the request ends in a resolve: it shows as one from the start.
            loading={itemsLoading || itemsUpdating}
            failed={itemsError}
            synced={isSelectionSynced}
            counts={{
                inProgress: inProgressIds.length,
                invalid: invalidIds.length,
                notPublishable: notPublishableIds.length,
            }}
            excludableCounts={excludableCounts}
            publishableCount={publishableIds.length}
            filter={checkFilter}
            onFilterToggle={toggleIssueDialogCheckFilter}
            onExclude={excludeCheck}
            onMarkAsReady={markAsReady}
            markAsReadyProgress={markAsReadyProgress}
            onApply={apply}
            onCancel={cancelDraftIssueDialogDetailsSelection}
            onRetry={retry}
        />
    );
};

IssuePublishWarnings.displayName = ISSUE_PUBLISH_WARNINGS_NAME;

// *
// * Internal
// *

const excludeCheck = (check: PublicationCheck): void => void excludeIssueDialogFailingDependants(check);

const markAsReady = (): void => void markIssueDialogInProgressAsReady();

const apply = (): void => void applyDraftIssueDialogDetailsSelection();

const retry = (): void => void reloadIssueDialogItems();
