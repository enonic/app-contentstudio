// The title of the publish request, among the details of the publication dialog's summary.
// Shown only when it is sent: on a request, with something typed.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationSummaryDetails } from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_TITLE_ENTRY_NAME = 'PublicationSummaryTitleEntry';

export const PublicationSummaryTitleEntry = (): ReactElement | null => {
    const { title } = useStore($publicationSummaryDetails);

    const label = useI18n('field.title');

    if (title == null) return null;

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_TITLE_ENTRY_NAME} className="py-1">
            <Timeline.Label className="text-sm/6 text-subtle">{label}</Timeline.Label>
            <Timeline.Text className="text-sm/6 break-words">{title}</Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryTitleEntry.displayName = PUBLICATION_SUMMARY_TITLE_ENTRY_NAME;
