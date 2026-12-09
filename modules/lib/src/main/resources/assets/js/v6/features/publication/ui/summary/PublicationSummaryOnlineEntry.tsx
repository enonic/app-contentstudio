// "Online" entry of the publication dialog's summary: when the items are online, on one line
// with a clock. Shown with a schedule only.
// - Both dates: from when until when. One date: that one alone.
// - A request: the dates are only suggested, as who approves sets the final ones.

import { useStore } from '@nanostores/preact';
import { Clock } from 'lucide-react';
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
    const { scheduleFrom, scheduleTo } = useStore($publicationFields, { keys: ['scheduleFrom', 'scheduleTo'] });

    const from = formatDate(scheduleFrom);
    const to = formatDate(scheduleTo);

    const label = useI18n('dialog.publication.summary.online');
    const fromUntilText = useI18n('dialog.publication.summary.online.fromUntil', from ?? '', to ?? '');
    const fromText = useI18n('dialog.publication.summary.online.from', from ?? '');
    const untilText = useI18n('dialog.publication.summary.online.until', to ?? '');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    if (!isScheduled || (from == null && to == null)) return null;

    let text = untilText;
    if (from != null) text = to != null ? fromUntilText : fromText;

    return (
        <PublicationSummaryStageEntry
            data-component={PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME}
            label={label}
            icon={<Clock className="rounded-full bg-surface-neutral text-subtle" />}
        >
            {text}
            {action === 'request' && <span className="text-subtle"> · {suggestedLabel}</span>}
        </PublicationSummaryStageEntry>
    );
};

PublicationSummaryOnlineEntry.displayName = PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME;

// *
// * Internal
// *

// The date as it is typed on the second step.
function formatDate(date: Date | undefined): string | undefined {
    return date != null ? formatDateTimeValue(date, getTimeFromDate(date)) : undefined;
}
