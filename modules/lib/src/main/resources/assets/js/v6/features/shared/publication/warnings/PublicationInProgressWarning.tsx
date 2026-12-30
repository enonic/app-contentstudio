// Warning shown when some of the items to publish are still in progress, i.e. not marked
// as ready yet. Exclude unticks those that can be; Mark as ready fixes them all.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $config } from '../../../../shared/config';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

export type PublicationInProgressWarningProps = {
    /** How many items are in progress. */
    count: number;
    /** Whether some of the items can be unticked. */
    excludable: boolean;
    /** Unticks the in progress items that can be unticked. */
    onExclude: () => void;
    /** Marks the in progress items as ready. */
    onMarkAsReady: () => void;
};

const PUBLICATION_IN_PROGRESS_WARNING_NAME = 'PublicationInProgressWarning';

const BUTTON_CLASS_NAME = '[--color-ring-offset:var(--color-surface-warn)]';

export const PublicationInProgressWarning = ({
    count,
    excludable,
    onExclude,
    onMarkAsReady,
}: PublicationInProgressWarningProps): ReactElement => {
    const { allowContentUpdate } = useStore($config, { keys: ['allowContentUpdate'] });
    const text = useI18n('dialog.publication.item.inProgress');
    const excludeLabel = useI18n('action.exclude');
    const markAsReadyLabel = useI18n('action.markAsReady');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_IN_PROGRESS_WARNING_NAME} className="bg-surface-warn">
            <StatusIcon className="size-6" status="in-progress" />
            <span className="text-sm font-semibold">
                {text} ({count})
            </span>
            {excludable && (
                <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={onExclude}>
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
            {allowContentUpdate && (
                <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={onMarkAsReady}>
                    {markAsReadyLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationInProgressWarning.displayName = PUBLICATION_IN_PROGRESS_WARNING_NAME;
