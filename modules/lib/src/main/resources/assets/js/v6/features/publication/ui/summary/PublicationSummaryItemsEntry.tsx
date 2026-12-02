// First entry of the publication dialog's summary: how many items are about to be published.

import { useStore } from '@nanostores/preact';
import { Send } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationPublishableCount } from '../../model/publicationDialog.store';

const PUBLICATION_SUMMARY_ITEMS_ENTRY_NAME = 'PublicationSummaryItemsEntry';

export const PublicationSummaryItemsEntry = (): ReactElement => {
    const count = useStore($publicationPublishableCount);

    const label = useI18n('dialog.publication.summary.publication');
    const singleLabel = useI18n('dialog.publication.summary.items.single');
    const multipleLabel = useI18n('dialog.publication.summary.items.multiple', count);

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_ITEMS_ENTRY_NAME} className="pb-4 sm:items-center">
            <Timeline.Label className="text-sm/6 text-subtle">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-10">
                <span className="flex items-center justify-center rounded-full bg-btn-tertiary text-alt">
                    <Send className="size-4.5" />
                </span>
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-2xl/7 font-semibold">{count === 1 ? singleLabel : multipleLabel}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryItemsEntry.displayName = PUBLICATION_SUMMARY_ITEMS_ENTRY_NAME;
