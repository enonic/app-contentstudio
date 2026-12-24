// First entry of the publication dialog's summary: what is about to be submitted. A request
// is told by its title; a publish and a schedule have none, and are a new publication.

import { useStore } from '@nanostores/preact';
import { Send } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationSummaryDetails } from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_PUBLICATION_ENTRY_NAME = 'PublicationSummaryPublicationEntry';

export const PublicationSummaryPublicationEntry = (): ReactElement => {
    const { title } = useStore($publicationSummaryDetails);

    const untitledLabel = useI18n('dialog.publication.summary.publication');

    return (
        // ? Without a label: the text says what the entry is.
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_PUBLICATION_ENTRY_NAME} className="pb-4 sm:items-center">
            <Timeline.Icon className="*:size-10">
                <span className="flex items-center justify-center rounded-full bg-btn-tertiary text-alt">
                    <Send className="size-4.5" />
                </span>
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-2xl/7 font-semibold break-words">{title ?? untitledLabel}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryPublicationEntry.displayName = PUBLICATION_SUMMARY_PUBLICATION_ENTRY_NAME;
