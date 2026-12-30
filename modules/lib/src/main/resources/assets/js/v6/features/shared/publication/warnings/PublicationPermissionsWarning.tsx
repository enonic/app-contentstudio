// Warning shown when the user has no permission to publish some of the items.
// Exclude unticks those that can be.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

export type PublicationPermissionsWarningProps = {
    /** How many items the user has no permission to publish. */
    count: number;
    /** Whether some of the items can be unticked. */
    excludable: boolean;
    /** Unticks those of them that can be unticked. */
    onExclude: () => void;
};

const PUBLICATION_PERMISSIONS_WARNING_NAME = 'PublicationPermissionsWarning';

export const PublicationPermissionsWarning = ({
    count,
    excludable,
    onExclude,
}: PublicationPermissionsWarningProps): ReactElement => {
    const text = useI18n('dialog.publication.item.noPermission');
    const excludeLabel = useI18n('action.exclude');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_PERMISSIONS_WARNING_NAME} className="bg-surface-primary">
            <StatusIcon className="size-6" status="no-permission" />
            <span className="text-sm font-semibold">
                {text} ({count})
            </span>
            {excludable && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-primary)]"
                    onClick={onExclude}
                >
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationPermissionsWarning.displayName = PUBLICATION_PERMISSIONS_WARNING_NAME;
