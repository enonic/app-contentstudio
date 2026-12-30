// Warning shown when some of the items to publish are still in progress, i.e. not marked
// as ready yet. Exclude unticks those that can be; Mark as ready fixes them all, in a task
// whose progress takes the place of the buttons while it runs.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $config } from '../../../../shared/config';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { ProgressBar } from '../../../../shared/ui/primitives/ProgressBar';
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
    /** How far the task that marks them as ready has got, 0 to 100. Nothing while none runs. */
    markAsReadyProgress?: number;
};

const PUBLICATION_IN_PROGRESS_WARNING_NAME = 'PublicationInProgressWarning';

const BUTTON_CLASS_NAME = '[--color-ring-offset:var(--color-surface-warn)]';

export const PublicationInProgressWarning = ({
    count,
    excludable,
    onExclude,
    onMarkAsReady,
    markAsReadyProgress,
}: PublicationInProgressWarningProps): ReactElement => {
    const { allowContentUpdate } = useStore($config, { keys: ['allowContentUpdate'] });
    const text = useI18n('dialog.publication.item.inProgress');
    const excludeLabel = useI18n('action.exclude');
    const markAsReadyLabel = useI18n('action.markAsReady');
    const isMarkingAsReady = markAsReadyProgress != null;

    return (
        <PublicationStatusEntry data-component={PUBLICATION_IN_PROGRESS_WARNING_NAME} className="bg-surface-warn">
            <StatusIcon className="size-6" status="in-progress" />
            <span className="text-sm font-semibold">
                {text} ({count})
            </span>
            {isMarkingAsReady && (
                <ProgressBar
                    className="col-span-full md:col-auto h-3 md:w-48"
                    value={markAsReadyProgress}
                    aria-label={markAsReadyLabel}
                />
            )}
            {!isMarkingAsReady && excludable && (
                <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={onExclude}>
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
            {!isMarkingAsReady && allowContentUpdate && (
                <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={onMarkAsReady}>
                    {markAsReadyLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationInProgressWarning.displayName = PUBLICATION_IN_PROGRESS_WARNING_NAME;
