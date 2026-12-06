// What stands in the way of publishing an item, on its row in the first step of the
// publication dialog: an icon and a word, "Ready" when nothing does. With several blockers,
// an icon for each and how many they are; the tooltip names them.
// ? Could be shared later. Only this step uses it, so it stays a part of this dialog.

import { Tooltip } from '@enonic/ui';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { type PublicationItemBlocker } from '../../model/publicationDialog.store';

export type PublicationItemStatusProps = {
    /** In the order they are shown. */
    blockers: readonly PublicationItemBlocker[];
};

const PUBLICATION_ITEM_STATUS_NAME = 'PublicationItemStatus';

export const PublicationItemStatus = ({ blockers }: PublicationItemStatusProps): ReactElement => {
    const names: Record<Status, string> = {
        ready: useI18n('dialog.publication.item.ready'),
        invalid: useI18n('dialog.publication.item.invalid'),
        'in-progress': useI18n('dialog.publication.item.inProgress'),
        'no-permission': useI18n('dialog.publication.item.noPermission'),
    };
    const countText = useI18n('dialog.publication.item.blockers', blockers.length);

    const statuses: readonly Status[] = blockers.length > 0 ? blockers : ['ready'];
    const namesText = statuses.map((status) => names[status]).join(', ');
    const isSeveral = statuses.length > 1;

    const content = (
        <span data-component={PUBLICATION_ITEM_STATUS_NAME} className="flex items-center gap-1.5 text-sm">
            <span className="flex shrink-0 items-center gap-0.5">
                {statuses.map((status) => (
                    <StatusIcon key={status} status={status} aria-hidden />
                ))}
            </span>
            <span className="truncate">{isSeveral ? countText : namesText}</span>

            {isSeveral && <span className="sr-only">{namesText}</span>}
        </span>
    );

    if (!isSeveral) return content;

    return (
        <Tooltip side="top" delay={300} value={namesText} asChild>
            {content}
        </Tooltip>
    );
};

PublicationItemStatus.displayName = PUBLICATION_ITEM_STATUS_NAME;

// *
// * Internal
// *

type Status = PublicationItemBlocker | 'ready';
