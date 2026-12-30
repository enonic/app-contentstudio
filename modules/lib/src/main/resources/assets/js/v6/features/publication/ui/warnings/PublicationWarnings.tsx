// The status area of the publication dialog's first step: the shared entries, told the
// state of the dialog and wired to its commands.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $taskStore } from '../../../../entities/task';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import { PublicationStatusEntries } from '../../../shared/publication/warnings/PublicationStatusEntries';
import {
    excludePublicationInProgress,
    excludePublicationInvalid,
    excludePublicationNotPublishable,
    markPublicationInProgressAsReady,
} from '../../model/commands/checks';
import { togglePublicationCheckFilter } from '../../model/commands/filter';
import { loadPublicationDialogData } from '../../model/commands/load';
import { applyPublicationSelection, cancelPublicationSelection } from '../../model/commands/selection';
import { publishPublicationItemsNow } from '../../model/commands/submit';
import {
    $isPublicationInProgressExcludable,
    $isPublicationInvalidExcludable,
    $isPublicationNotPublishableExcludable,
    $isPublicationPublishNowShown,
    $isPublicationSelectionSynced,
    $publicationCheckCounts,
    $publicationDialog,
    $publicationPublishableCount,
} from '../../model/publicationDialog.store';

const PUBLICATION_WARNINGS_NAME = 'PublicationWarnings';

export const PublicationWarnings = (): ReactElement => {
    const { loading, failed, markingAsReady, markAsReadyTaskId, checkFilter } = useStore($publicationDialog, {
        keys: ['loading', 'failed', 'markingAsReady', 'markAsReadyTaskId', 'checkFilter'],
    });
    // ? Read, not tracked here: the command tracks the task, and goes on doing so when the
    // ? dialog is closed. Nothing until the server has taken the task.
    const { tasks } = useStore($taskStore);
    const markAsReadyTask = markAsReadyTaskId != null ? tasks.get(markAsReadyTaskId) : undefined;
    const markAsReadyProgress = markingAsReady ? (markAsReadyTask?.progress ?? 0) : undefined;
    // A user who can only request publishing is not held back by what they cannot publish:
    // that check counts nothing for them.
    const counts = useStore($publicationCheckCounts);
    const isInProgressExcludable = useStore($isPublicationInProgressExcludable);
    const isInvalidExcludable = useStore($isPublicationInvalidExcludable);
    const isNotPublishableExcludable = useStore($isPublicationNotPublishableExcludable);
    const isSelectionSynced = useStore($isPublicationSelectionSynced);
    const publishableCount = useStore($publicationPublishableCount);
    const isPublishNowShown = useStore($isPublicationPublishNowShown);

    return (
        <PublicationStatusEntries
            loading={loading}
            failed={failed}
            synced={isSelectionSynced}
            counts={counts}
            excludable={{
                inProgress: isInProgressExcludable,
                invalid: isInvalidExcludable,
                notPublishable: isNotPublishableExcludable,
            }}
            publishableCount={publishableCount}
            filter={checkFilter}
            onFilterToggle={togglePublicationCheckFilter}
            onExclude={excludeCheck}
            onMarkAsReady={markAsReady}
            markAsReadyProgress={markAsReadyProgress}
            onApply={applyPublicationSelection}
            onCancel={cancelPublicationSelection}
            onRetry={retry}
            onPublishNow={isPublishNowShown ? publishNow : undefined}
        />
    );
};

PublicationWarnings.displayName = PUBLICATION_WARNINGS_NAME;

// *
// * Internal
// *

// The command that unticks what fails each check.
const EXCLUDE_COMMANDS: Record<PublicationCheck, () => void> = {
    inProgress: excludePublicationInProgress,
    invalid: excludePublicationInvalid,
    notPublishable: excludePublicationNotPublishable,
};

const excludeCheck = (check: PublicationCheck): void => EXCLUDE_COMMANDS[check]();

const markAsReady = (): void => void markPublicationInProgressAsReady();

const retry = (): void => void loadPublicationDialogData();

const publishNow = (): void => void publishPublicationItemsNow();
