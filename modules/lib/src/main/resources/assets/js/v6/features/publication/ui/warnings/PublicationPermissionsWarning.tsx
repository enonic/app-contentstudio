// Warning shown when the user has no permission to publish some of the items.
// Exclude unticks those that can be.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { excludePublicationNotPublishable } from '../../model/commands/checks';
import { $isPublicationNotPublishableExcludable, $publicationDialog } from '../../model/publicationDialog.store';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_PERMISSIONS_WARNING_NAME = 'PublicationPermissionsWarning';

export const PublicationPermissionsWarning = (): ReactElement => {
    const { notPublishableIds } = useStore($publicationDialog, { keys: ['notPublishableIds'] });
    const isExcludable = useStore($isPublicationNotPublishableExcludable);
    const text = useI18n('dialog.statusBar.error.noPermissions.text');
    const excludeLabel = useI18n('action.exclude');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_PERMISSIONS_WARNING_NAME} className="bg-surface-primary">
            <StatusIcon className="size-6" status="no-permission" />
            <span className="text-sm font-semibold">
                {text} ({notPublishableIds.length})
            </span>
            {isExcludable && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-primary)]"
                    onClick={excludePublicationNotPublishable}
                >
                    {excludeLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationPermissionsWarning.displayName = PUBLICATION_PERMISSIONS_WARNING_NAME;
