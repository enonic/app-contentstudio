// Warning shown when some of the items to publish are still in progress, i.e. not marked
// as ready yet. Exclude unticks those that can be; Mark as ready fixes them all.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $config } from '../../../../shared/config';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { excludePublishOrRequestInProgress, markPublishOrRequestInProgressAsReady } from '../../model/commands/checks';
import {
    $isPublishOrRequestInProgressExcludable,
    $publishOrRequestDialog,
} from '../../model/publishOrRequestDialog.store';
import { PublishOrRequestStatusEntry, PublishOrRequestStatusEntryButton } from './PublishOrRequestStatusEntry';

const PUBLISH_OR_REQUEST_IN_PROGRESS_WARNING_NAME = 'PublishOrRequestInProgressWarning';

const BUTTON_CLASS_NAME = '[--color-ring-offset:var(--color-surface-warn)]';

export const PublishOrRequestInProgressWarning = (): ReactElement => {
    const { inProgressIds } = useStore($publishOrRequestDialog, { keys: ['inProgressIds'] });
    const { allowContentUpdate } = useStore($config, { keys: ['allowContentUpdate'] });
    const isExcludable = useStore($isPublishOrRequestInProgressExcludable);
    const text = useI18n('dialog.statusBar.error.inProgress.text');
    const excludeLabel = useI18n('action.exclude');
    const markAsReadyLabel = useI18n('action.markAsReady');

    return (
        <PublishOrRequestStatusEntry
            data-component={PUBLISH_OR_REQUEST_IN_PROGRESS_WARNING_NAME}
            className="bg-surface-warn"
        >
            <StatusIcon className="size-6" status="in-progress" />
            <span className="text-sm font-semibold">
                {text} ({inProgressIds.length})
            </span>
            {isExcludable && (
                <PublishOrRequestStatusEntryButton
                    className={BUTTON_CLASS_NAME}
                    onClick={excludePublishOrRequestInProgress}
                >
                    {excludeLabel}
                </PublishOrRequestStatusEntryButton>
            )}
            {allowContentUpdate && (
                <PublishOrRequestStatusEntryButton
                    className={BUTTON_CLASS_NAME}
                    onClick={() => void markPublishOrRequestInProgressAsReady()}
                >
                    {markAsReadyLabel}
                </PublishOrRequestStatusEntryButton>
            )}
        </PublishOrRequestStatusEntry>
    );
};

PublishOrRequestInProgressWarning.displayName = PUBLISH_OR_REQUEST_IN_PROGRESS_WARNING_NAME;
