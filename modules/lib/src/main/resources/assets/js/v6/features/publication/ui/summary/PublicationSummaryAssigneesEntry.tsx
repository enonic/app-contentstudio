// The assignees of the publish request, among the details of the publication dialog's
// summary: their names, in one line of text. Shown only on a request.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationSummaryDetails } from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_ASSIGNEES_ENTRY_NAME = 'PublicationSummaryAssigneesEntry';

export const PublicationSummaryAssigneesEntry = (): ReactElement | null => {
    const { assigneeNames } = useStore($publicationSummaryDetails);

    const label = useI18n('dialog.publication.summary.assigned');

    if (assigneeNames.length === 0) return null;

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_ASSIGNEES_ENTRY_NAME} className="py-1">
            <Timeline.Label className="text-sm/6 text-subtle">{label}</Timeline.Label>
            <Timeline.Text className="text-sm/6 break-words">{assigneeNames.join(', ')}</Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryAssigneesEntry.displayName = PUBLICATION_SUMMARY_ASSIGNEES_ENTRY_NAME;
