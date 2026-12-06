// What stands in the way of publishing an item, on its row in the first step of the
// publication dialog: an icon and a word, "Ready" when nothing does.
// ? Could be shared later. Only this step uses it, so it stays a part of this dialog.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { type PublicationItemBlocker } from '../../model/publicationDialog.store';

export type PublicationItemStatusProps = {
    blockers: readonly PublicationItemBlocker[];
};

const PUBLICATION_ITEM_STATUS_NAME = 'PublicationItemStatus';

export const PublicationItemStatus = ({ blockers }: PublicationItemStatusProps): ReactElement => {
    const status: Status = blockers[0] ?? 'ready';

    const text = useI18n(PHRASE_KEYS[status]);

    return (
        <span data-component={PUBLICATION_ITEM_STATUS_NAME} className="flex items-center gap-1.5 text-sm">
            {/* Hidden from screen readers: the text says what the icon shows. */}
            <StatusIcon className="shrink-0" status={status} aria-hidden />
            <span className="truncate">{text}</span>
        </span>
    );
};

PublicationItemStatus.displayName = PUBLICATION_ITEM_STATUS_NAME;

// *
// * Internal
// *

type Status = PublicationItemBlocker | 'ready';

const PHRASE_KEYS: Record<Status, string> = {
    ready: 'dialog.publication.item.ready',
    'in-progress': 'dialog.publication.item.inProgress',
    invalid: 'dialog.publication.item.invalid',
    'no-permission': 'dialog.publication.item.noPermission',
};
