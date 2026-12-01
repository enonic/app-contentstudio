// Entry shown when nothing stands in the way: the selection is applied, every check passes
// and there is something to publish. Not a warning, but it takes the same place.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry } from './PublicationStatusEntry';

const PUBLICATION_READY_ENTRY_NAME = 'PublicationReadyEntry';

export const PublicationReadyEntry = (): ReactElement => {
    const text = useI18n('dialog.statusBar.error.ready.text');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_READY_ENTRY_NAME} className="bg-surface-success">
            <StatusIcon className="size-6" status="ready" />
            <span className="text-sm font-semibold">{text}</span>
        </PublicationStatusEntry>
    );
};

PublicationReadyEntry.displayName = PUBLICATION_READY_ENTRY_NAME;
