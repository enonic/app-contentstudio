// Entry shown when nothing stands in the way: the selection is applied, every check passes
// and there is something to publish. Not a warning, but it takes the same place.
// With `onPublishNow` it has the button that publishes right away.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

export type PublicationReadyEntryProps = {
    /** How many items have something to publish: more than one shows on the button. */
    publishableCount: number;
    /** Publishes right away. Without it the entry has no button. */
    onPublishNow?: () => void;
};

const PUBLICATION_READY_ENTRY_NAME = 'PublicationReadyEntry';

export const PublicationReadyEntry = ({ publishableCount, onPublishNow }: PublicationReadyEntryProps): ReactElement => {
    const text = useI18n('dialog.statusBar.error.ready.text');
    const publishNowSingleLabel = useI18n('action.publishNow');
    const publishNowCountLabel = useI18n('action.publishNowCount', publishableCount);

    return (
        <PublicationStatusEntry data-component={PUBLICATION_READY_ENTRY_NAME} className="bg-surface-success">
            <StatusIcon className="size-6" status="ready" />
            <span className="text-sm font-semibold">{text}</span>
            {onPublishNow != null && (
                <PublicationStatusEntryButton
                    className="[--color-ring-offset:var(--color-surface-success)]"
                    onClick={onPublishNow}
                >
                    {publishableCount > 1 ? publishNowCountLabel : publishNowSingleLabel}
                </PublicationStatusEntryButton>
            )}
        </PublicationStatusEntry>
    );
};

PublicationReadyEntry.displayName = PUBLICATION_READY_ENTRY_NAME;
