// Warning shown when the dependencies could not be resolved.
// Retry runs the same load again, with the applied selection.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { loadPublicationDialogData } from '../../model/commands/load';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_FAILED_WARNING_NAME = 'PublicationFailedWarning';

export const PublicationFailedWarning = (): ReactElement => {
    const text = useI18n('dialog.statusBar.error.failed.text');
    const retryLabel = useI18n('action.retry');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_FAILED_WARNING_NAME} className="bg-surface-error">
            <StatusIcon className="size-6" status="invalid" />
            <span className="text-sm font-semibold">{text}</span>
            <PublicationStatusEntryButton
                className="[--color-ring-offset:var(--color-surface-error)]"
                onClick={() => void loadPublicationDialogData()}
            >
                {retryLabel}
            </PublicationStatusEntryButton>
        </PublicationStatusEntry>
    );
};

PublicationFailedWarning.displayName = PUBLICATION_FAILED_WARNING_NAME;
