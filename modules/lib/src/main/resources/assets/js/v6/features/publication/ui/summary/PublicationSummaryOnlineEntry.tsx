// "Online" entry of the publication dialog's summary: from when the items are online. Shown
// with a schedule only.
// - A schedule: its start date, or the date of now without one.
// - A request: its start date, only suggested, as who approves sets the final one. Without
//   one the items go online when they are published.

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

const PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME = 'PublicationSummaryOnlineEntry';

export const PublicationSummaryOnlineEntry = (): ReactElement | null => {
    const action = useStore($publicationAction);
    const isScheduled = useStore($isPublicationScheduleOpen);
    const { scheduleFrom } = useStore($publicationFields, { keys: ['scheduleFrom'] });

    const isRequest = action === 'request';
    const from = scheduleFrom ?? (isRequest ? undefined : new Date());
    // As the date is typed on the second step.
    const date = from != null ? formatDateTimeValue(from, getTimeFromDate(from)) : undefined;

    const label = useI18n('dialog.publication.summary.online');
    const fromText = useI18n('dialog.publication.summary.online.from', date ?? '');
    const whenPublishedText = useI18n('dialog.publication.summary.online.whenPublished');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    if (!isScheduled) return null;

    return (
        <PublicationSummaryStageEntry data-component={PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME} label={label}>
            {date != null ? fromText : whenPublishedText}
            {isRequest && date != null && <span className="text-subtle"> · {suggestedLabel}</span>}
        </PublicationSummaryStageEntry>
    );
};

PublicationSummaryOnlineEntry.displayName = PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME;
