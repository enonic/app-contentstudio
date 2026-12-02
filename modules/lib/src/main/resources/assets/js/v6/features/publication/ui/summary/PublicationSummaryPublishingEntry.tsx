// Third entry of the publication dialog's summary: when the items go online.
// - A publish: "Published", now.
// - A schedule: "Scheduled", then a row for when they go online and one for when they go offline.
//   Without "online from" they go online now; without "online to" they stay, and have no row.
// - A request: "Published", set on approval; with a schedule, its dates are only suggested.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { formatDateTimeValue, getTimeFromDate } from '../../../../shared/lib/date/format';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import {
    $isPublicationScheduleOpen,
    $publicationAction,
    $publicationFields,
} from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME = 'PublicationSummaryPublishingEntry';

export const PublicationSummaryPublishingEntry = (): ReactElement => {
    const action = useStore($publicationAction);
    const isScheduled = useStore($isPublicationScheduleOpen);
    const { scheduleFrom, scheduleTo } = useStore($publicationFields, { keys: ['scheduleFrom', 'scheduleTo'] });

    const publishedLabel = useI18n('dialog.publication.summary.published');
    const scheduledLabel = useI18n('dialog.publication.summary.scheduled');
    const nowLabel = useI18n('dialog.publication.summary.now');
    const onApprovalLabel = useI18n('dialog.publication.summary.onApproval');
    const fromLabel = useI18n('dialog.publication.summary.from');
    const toLabel = useI18n('dialog.publication.summary.to');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    const isRequest = action === 'request';

    if (!isScheduled) {
        return (
            <Timeline.Entry data-component={PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME}>
                <Timeline.Label className="text-sm/6 font-semibold">{publishedLabel}</Timeline.Label>
                <Timeline.Icon className={DOT_SLOT_CLASS_NAME}>
                    {isRequest ? <Timeline.Dot /> : <ReachedDot />}
                </Timeline.Icon>
                <Timeline.Text className="text-sm/6">{isRequest ? onApprovalLabel : nowLabel}</Timeline.Text>
            </Timeline.Entry>
        );
    }

    // Who approves the request sets the final dates.
    const note = isRequest ? suggestedLabel : undefined;

    return (
        <>
            <Timeline.Entry data-component={PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME}>
                <Timeline.Label className="text-sm/6 font-semibold">{scheduledLabel}</Timeline.Label>
                <Timeline.Icon className={DOT_SLOT_CLASS_NAME}>
                    <ReachedDot />
                </Timeline.Icon>
            </Timeline.Entry>

            {scheduleFrom != null ? (
                <ScheduleRow label={fromLabel} text={formatDate(scheduleFrom)} note={note} />
            ) : (
                <ScheduleRow label={fromLabel} text={nowLabel} />
            )}
            {scheduleTo != null && <ScheduleRow label={toLabel} text={formatDate(scheduleTo)} note={note} />}
        </>
    );
};

PublicationSummaryPublishingEntry.displayName = PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME;

// *
// * Internal
// *

// ? The status icon of "Editing" sits in a 20px box and draws its circle 22/24 of it wide.
// ? The dots take that exact width, so the icons of the two entries are the same size.
const DOT_SLOT_CLASS_NAME = '*:size-[calc(20px*22/24)]';

type ScheduleRowProps = {
    label: string;
    text: string;
    note?: string;
};

// The icon of a stage that is settled, now or by its dates: filled. Hollow while it waits
// for an approval to be set.
function ReachedDot(): ReactElement {
    return <span className="rounded-full bg-btn-tertiary" />;
}

// An end of the schedule: when it is, with what is to know about it.
function ScheduleRow({ label, text, note }: ScheduleRowProps): ReactElement {
    return (
        <Timeline.Entry className="py-1">
            <Timeline.Label className="text-sm/6 text-subtle">{label}</Timeline.Label>
            <Timeline.Text className="text-sm/6">
                {text}
                {note != null && <span className="text-subtle"> · {note}</span>}
            </Timeline.Text>
        </Timeline.Entry>
    );
}

// As the date is typed on the second step.
function formatDate(date: Date): string {
    return formatDateTimeValue(date, getTimeFromDate(date));
}
