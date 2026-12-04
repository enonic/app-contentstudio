// "Offline" entry of the publication dialog's summary: until when the items are online. Shown
// only when the schedule has an end date. On a request the date is only suggested: who
// approves sets the final one.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { formatDateTimeValue, getTimeFromDate } from '../../../../shared/lib/date/format';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import {
    $isPublicationScheduleOpen,
    $publicationAction,
    $publicationFields,
} from '../../model/publicationFields.store';
import { PublicationSummaryStageEntry } from './PublicationSummaryStageEntry';

const PUBLICATION_SUMMARY_OFFLINE_ENTRY_NAME = 'PublicationSummaryOfflineEntry';

export const PublicationSummaryOfflineEntry = (): ReactElement | null => {
    const action = useStore($publicationAction);
    const isScheduled = useStore($isPublicationScheduleOpen);
    const { scheduleTo } = useStore($publicationFields, { keys: ['scheduleTo'] });

    // As the date is typed on the second step.
    const date = scheduleTo != null ? formatDateTimeValue(scheduleTo, getTimeFromDate(scheduleTo)) : undefined;

    const label = useI18n('dialog.publication.summary.offline');
    const untilText = useI18n('dialog.publication.summary.offline.until', date ?? '');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    if (!isScheduled || date == null) return null;

    return (
        <PublicationSummaryStageEntry data-component={PUBLICATION_SUMMARY_OFFLINE_ENTRY_NAME} label={label}>
            {untilText}
            {action === 'request' && <span className="text-subtle"> · {suggestedLabel}</span>}
        </PublicationSummaryStageEntry>
    );
};

PublicationSummaryOfflineEntry.displayName = PUBLICATION_SUMMARY_OFFLINE_ENTRY_NAME;
