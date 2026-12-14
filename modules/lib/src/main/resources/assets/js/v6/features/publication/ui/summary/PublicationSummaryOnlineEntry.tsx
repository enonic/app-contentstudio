// The dates of the schedule, in the publication dialog's summary: a row with a clock for
// each. Shown with a schedule only.
// - "Online from": the date, or "Immediately" when it was left empty.
// - "Expires": only when it was set.
// - A request: the dates are only suggested, as who approves sets the final ones. They sit
//   among its details, as on the second step; those of a publish are a stage after the checks.

import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { Clock } from 'lucide-react';
import { type ReactElement, type ReactNode } from 'react';
import { formatDateTimeValue, getTimeFromDate } from '../../../../shared/lib/date/format';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import {
    $isPublicationScheduleOpen,
    $publicationAction,
    $publicationFields,
} from '../../model/publicationFields.store';

export type PublicationSummaryOnlineEntryProps = {
    /** Where it sits. Each place shows the dates of its own action: a request, or a publish. */
    placement: 'details' | 'stage';
};

const PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME = 'PublicationSummaryOnlineEntry';

export const PublicationSummaryOnlineEntry = ({
    placement,
}: PublicationSummaryOnlineEntryProps): ReactElement | null => {
    const action = useStore($publicationAction);
    const isScheduled = useStore($isPublicationScheduleOpen);
    const { scheduleFrom, scheduleTo } = useStore($publicationFields, { keys: ['scheduleFrom', 'scheduleTo'] });

    const fromLabel = useI18n('field.onlineFrom');
    const expiresLabel = useI18n('field.expires');
    const immediatelyLabel = useI18n('dialog.publication.summary.immediately');
    const suggestedLabel = useI18n('dialog.publication.summary.suggested');

    const isRequest = action === 'request';
    const isDetail = placement === 'details';

    if (isDetail !== isRequest) return null;
    if (!isScheduled || (scheduleFrom == null && scheduleTo == null)) return null;

    const to = formatDate(scheduleTo);
    const suggested = isRequest && <span className="text-subtle"> · {suggestedLabel}</span>;

    return (
        <>
            <DateRow label={fromLabel} detail={isDetail}>
                {formatDate(scheduleFrom) ?? immediatelyLabel}
                {suggested}
            </DateRow>

            {to != null && (
                <DateRow label={expiresLabel} detail={isDetail}>
                    {to}
                    {suggested}
                </DateRow>
            )}
        </>
    );
};

PublicationSummaryOnlineEntry.displayName = PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME;

// *
// * Internal
// *

type DateRowProps = {
    label: string;
    /** Among the details of a request: named and spaced as the rows around it. */
    detail: boolean;
    children?: ReactNode;
};

function DateRow({ label, detail, children }: DateRowProps): ReactElement {
    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_ONLINE_ENTRY_NAME} className={cn(detail && 'py-1')}>
            <Timeline.Label className={cn('text-sm/6', detail ? 'text-subtle' : 'font-semibold')}>
                {label}
            </Timeline.Label>
            <Timeline.Icon className="*:size-4.5">
                <Clock className="rounded-full bg-surface-neutral text-subtle" />
            </Timeline.Icon>
            <Timeline.Text className="text-sm/6">{children}</Timeline.Text>
        </Timeline.Entry>
    );
}

// The date as it is typed on the second step.
function formatDate(date: Date | undefined): string | undefined {
    return date != null ? formatDateTimeValue(date, getTimeFromDate(date)) : undefined;
}
