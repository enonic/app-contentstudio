// The status area of an open publish request: the entries shared with the publication dialog,
// told the state of the request and wired to its commands. Publishing stays in the footer, so
// the ready entry has no button.

import { useStore } from '@nanostores/preact';
import { useMemo, type ReactElement } from 'react';
import type { ContentId } from '../../../../../app/content/ContentId';
import { filterExcludableIds, type PublishChecks } from '../../../../shared/lib/cms/content/publishChecks';
import {
    type PublicationCheck,
    PublicationStatusEntries,
} from '../../../shared/publication/warnings/PublicationStatusEntries';
import {
    $isIssueDialogDetailsSelectionSynced,
    $issueDialogDetails,
    $issueDialogDetailsIssue,
} from '../../model/issueDialogDetails.store';
import { excludeIssueDialogFailingDependants, markIssueDialogInProgressAsReady } from '../../model/commands/checks';
import { loadIssueDialogItems } from '../../model/commands/load';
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
        publishableCount,
        dependantIds,
        requiredDependantIds,
    } = useStore($issueDialogDetails, {
        keys: [
            'itemsLoading',
            'itemsUpdating',
            'itemsError',
            'inProgressIds',
            'invalidIds',
            'notPublishableIds',
            'publishableCount',
            'dependantIds',
            'requiredDependantIds',
        ],
    });
    const isSelectionSynced = useStore($isIssueDialogDetailsSelectionSynced);

    const excludable = useMemo(() => {
        const isExcludable = (ids: ContentId[]): boolean =>
            filterExcludableIds(ids, dependantIds, requiredDependantIds).length > 0;

        return {
            inProgress: isExcludable(inProgressIds),
            invalid: isExcludable(invalidIds),
            notPublishable: isExcludable(notPublishableIds),
        };
    }, [inProgressIds, invalidIds, notPublishableIds, dependantIds, requiredDependantIds]);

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
            excludable={excludable}
            publishableCount={publishableCount}
            onExclude={excludeCheck}
            onMarkAsReady={markAsReady}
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

// Where the issue store keeps the items failing each check.
const CHECK_IDS: Record<PublicationCheck, keyof PublishChecks> = {
    inProgress: 'inProgressIds',
    invalid: 'invalidIds',
    notPublishable: 'notPublishableIds',
};

const excludeCheck = (check: PublicationCheck): void => void excludeIssueDialogFailingDependants(CHECK_IDS[check]);

const markAsReady = (): void => void markIssueDialogInProgressAsReady();

const apply = (): void => void applyDraftIssueDialogDetailsSelection();

// Resolves the items of the open issue again, though nothing of it changed.
const retry = (): void => {
    const issue = $issueDialogDetailsIssue.get();
    if (issue) void loadIssueDialogItems(issue, { forceReload: true });
};
