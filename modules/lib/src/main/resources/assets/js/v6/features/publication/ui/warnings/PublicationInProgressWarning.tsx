// Warning shown when some of the items to publish are still in progress, i.e. not marked
// as ready yet. Exclude unticks those that can be; Mark as ready fixes them all.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $config } from '../../../../shared/config';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { excludePublicationInProgress, markPublicationInProgressAsReady } from '../../model/commands/checks';
import { $isPublicationInProgressExcludable, $publicationDialog } from '../../model/publicationDialog.store';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_IN_PROGRESS_WARNING_NAME = 'PublicationInProgressWarning';

const BUTTON_CLASS_NAME = '[--color-ring-offset:var(--color-surface-warn)]';

export const PublicationInProgressWarning = (): ReactElement => {
    const { inProgressIds } = useStore($publicationDialog, { keys: ['inProgressIds'] });
    const { allowContentUpdate } = useStore($config, { keys: ['allowContentUpdate'] });
    const isExcludable = useStore($isPublicationInProgressExcludable);
    const text = useI18n('dialog.statusBar.error.inProgress.text');
    const excludeLabel = useI18n('action.exclude');
    const markAsReadyLabel = useI18n('action.markAsReady');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_IN_PROGRESS_WARNING_NAME} className="bg-surface-warn">
            <StatusIcon className="size-6" status="in-progress" />
            <span className="text-sm font-semibold">
                {text} ({inProgressIds.length})
            </span>
            {isExcludable && (
                <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={excludePublicationInProgress}>
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
            {allowContentUpdate && (
                <PublicationStatusEntryButton
                    className={BUTTON_CLASS_NAME}
                    onClick={() => void markPublicationInProgressAsReady()}
                >
                    {markAsReadyLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationInProgressWarning.displayName = PUBLICATION_IN_PROGRESS_WARNING_NAME;
