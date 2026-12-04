// Warning shown when some of the items to publish are invalid.
// Exclude unticks those that can be; the others have to be fixed to be published.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { excludePublicationInvalid } from '../../model/commands/checks';
import { $isPublicationInvalidExcludable, $publicationDialog } from '../../model/publicationDialog.store';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_INVALID_WARNING_NAME = 'PublicationInvalidWarning';

export const PublicationInvalidWarning = (): ReactElement => {
    const { invalidIds } = useStore($publicationDialog, { keys: ['invalidIds'] });
    const isExcludable = useStore($isPublicationInvalidExcludable);
    const text = useI18n('dialog.statusBar.error.invalid.text');
    const excludeLabel = useI18n('action.exclude');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_INVALID_WARNING_NAME} className="bg-surface-error">
            <StatusIcon className="size-6" status="invalid" />
            <span className="text-sm font-semibold">
                {text} ({invalidIds.length})
            </span>
            {isExcludable && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-error)]"
                    onClick={excludePublicationInvalid}
                >
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationInvalidWarning.displayName = PUBLICATION_INVALID_WARNING_NAME;
