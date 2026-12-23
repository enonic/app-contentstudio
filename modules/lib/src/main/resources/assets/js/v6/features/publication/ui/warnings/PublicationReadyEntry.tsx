// Entry shown when nothing stands in the way: the selection is applied, every check passes
// and there is something to publish. Not a warning, but it takes the same place.
// Who can publish gets the button that does it right away, skipping the other steps.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { publishPublicationItemsNow } from '../../model/commands/submit';
import { $isPublicationPublishNowShown, $publicationPublishableCount } from '../../model/publicationDialog.store';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_READY_ENTRY_NAME = 'PublicationReadyEntry';

export const PublicationReadyEntry = (): ReactElement => {
    const isPublishNowShown = useStore($isPublicationPublishNowShown);
    const publishableCount = useStore($publicationPublishableCount);

    const text = useI18n('dialog.statusBar.error.ready.text');
    const publishNowSingleLabel = useI18n('action.publishNow');
    const publishNowCountLabel = useI18n('action.publishNowCount', publishableCount);

    return (
        <PublicationStatusEntry data-component={PUBLICATION_READY_ENTRY_NAME} className="bg-surface-success">
            <StatusIcon className="size-6" status="ready" />
            <span className="text-sm font-semibold">{text}</span>
            {isPublishNowShown && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-success)]"
                    onClick={() => void publishPublicationItemsNow()}
                >
                    {publishableCount > 1 ? publishNowCountLabel : publishNowSingleLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationReadyEntry.displayName = PUBLICATION_READY_ENTRY_NAME;
