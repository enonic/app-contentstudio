// Third entry of the publication dialog's summary: when the items go online, as a group of
// stages. A filled dot is a stage reached on submit, a hollow one comes later.
// - A publish: "Published", now.
// - A schedule: "Scheduled", now; "Published" at its date, or now without one; "Expired" at
//   its date, when there is one.
// - A request: "Published", not scheduled. With a schedule, the same stages as above, none
//   reached, with dates that are only suggested: who approves sets the final ones.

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
    const expiredLabel = useI18n('dialog.publication.summary.expired');
    const nowLabel = useI18n('dialog.publication.summary.now');
    const notScheduledLabel = useI18n('dialog.publication.summary.notScheduled');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    const isRequest = action === 'request';
    const note = isRequest ? suggestedLabel : undefined;

    return (
        // ? A group, without padding: the stages belong together.
        <Timeline.Group data-component={PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME}>
            {isScheduled ? (
                <>
                    <StageRow label={scheduledLabel} filled={!isRequest} text={isRequest ? undefined : nowLabel} />
                    <StageRow
                        label={publishedLabel}
                        filled={!isRequest && scheduleFrom == null}
                        text={scheduleFrom != null ? formatDate(scheduleFrom) : nowLabel}
                        note={note}
                    />
                    {scheduleTo != null && <StageRow label={expiredLabel} text={formatDate(scheduleTo)} note={note} />}
                </>
            ) : (
                <StageRow label={publishedLabel} filled={!isRequest} text={isRequest ? notScheduledLabel : nowLabel} />
            )}
        </Timeline.Group>
    );
};

PublicationSummaryPublishingEntry.displayName = PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME;

// *
// * Internal
// *

// ? The status icon of "Editing" sits in a 20px box and draws its circle 22/24 of it wide.
// ? The dots take that exact width, so the icons of the two entries are the same size.
const DOT_SLOT_CLASS_NAME = '*:size-[calc(20px*22/24)]';

type StageRowProps = {
    label: string;
    filled?: boolean;
    text?: string;
    note?: string;
};

// A stage: its name, its dot, and when it is, with what is to know about that.
function StageRow({ label, filled = false, text, note }: StageRowProps): ReactElement {
    return (
        // ? The first of its group asks for the padding an entry has after another.
        <Timeline.Entry className="first:pt-2">
            <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className={DOT_SLOT_CLASS_NAME}>
                <Timeline.Dot filled={filled} />
            </Timeline.Icon>
            {text != null && (
                <Timeline.Text className="text-sm/6">
                    {text}
                    {note != null && <span className="text-subtle"> · {note}</span>}
                </Timeline.Text>
            )}
        </Timeline.Entry>
    );
}

// As the date is typed on the second step.
function formatDate(date: Date): string {
    return formatDateTimeValue(date, getTimeFromDate(date));
}
