// Warning shown when some of the items to publish are invalid.
// Exclude unticks those that can be; the others have to be fixed to be published.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

export type PublicationInvalidWarningProps = {
    /** How many items are invalid. */
    count: number;
    /** Whether some of the items can be unticked. */
    excludable: boolean;
    /** Unticks the invalid items that can be unticked. */
    onExclude: () => void;
};

const PUBLICATION_INVALID_WARNING_NAME = 'PublicationInvalidWarning';

export const PublicationInvalidWarning = ({
    count,
    excludable,
    onExclude,
}: PublicationInvalidWarningProps): ReactElement => {
    const text = useI18n('dialog.publication.item.invalid');
    const excludeLabel = useI18n('action.exclude');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_INVALID_WARNING_NAME} className="bg-surface-error">
            <StatusIcon className="size-6" status="invalid" />
            <span className="text-sm font-semibold">
                {text} ({count})
            </span>
            {excludable && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-error)]"
                    onClick={onExclude}
                >
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationInvalidWarning.displayName = PUBLICATION_INVALID_WARNING_NAME;
