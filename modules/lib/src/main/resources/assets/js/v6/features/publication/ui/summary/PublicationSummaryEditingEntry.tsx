// Second entry of the publication dialog's summary: whether the checks of the items pass,
// and what fails when they do not. A failed check is seen here on a request only: publishing
// and scheduling do not get this far with one.
// Items in progress make it a warning; invalid ones, or ones the user cannot publish, an error.

import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { Timeline } from '../../../../shared/ui/timeline';
import {
    $publicationCheckCounts,
    $publicationPublishableCount,
    type PublicationCheckCounts,
} from '../../model/publicationDialog.store';

const PUBLICATION_SUMMARY_EDITING_ENTRY_NAME = 'PublicationSummaryEditingEntry';

export const PublicationSummaryEditingEntry = (): ReactElement => {
    const counts = useStore($publicationCheckCounts);
    const total = useStore($publicationPublishableCount);

    const label = useI18n('dialog.publication.summary.editing');
    const passedLabel = useI18n('dialog.publication.summary.checks.passed');
    const blockedLabel = useI18n('dialog.publication.summary.checks.blocked');
    const texts: CheckTexts = {
        inProgress: {
            count: useI18n('dialog.publication.summary.checks.inProgress', counts.inProgress),
            countOfTotal: useI18n('dialog.publication.summary.checks.inProgress.of', counts.inProgress, total),
        },
        invalid: {
            count: useI18n('dialog.publication.summary.checks.invalid', counts.invalid),
            countOfTotal: useI18n('dialog.publication.summary.checks.invalid.of', counts.invalid, total),
        },
        notPublishable: {
            count: useI18n('dialog.publication.summary.checks.noPermissions', counts.notPublishable),
            countOfTotal: useI18n('dialog.publication.summary.checks.noPermissions.of', counts.notPublishable, total),
        },
    };

    const isPassed = CHECKS.every((check) => counts[check] === 0);
    const isError = counts.invalid > 0 || counts.notPublishable > 0;

    return (
        // ? The warning is a box, higher than a line, so the label and the icon are centred on it.
        <Timeline.Entry
            data-component={PUBLICATION_SUMMARY_EDITING_ENTRY_NAME}
            className={cn(!isPassed && 'sm:items-center')}
        >
            <Timeline.Label className="text-base/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-5">
                <StatusIcon status={isPassed ? 'ready' : isError ? 'invalid' : 'in-progress'} />
            </Timeline.Icon>
            <Timeline.Text>
                {isPassed ? (
                    <p className="text-base/6">{passedLabel}</p>
                ) : (
                    <p
                        className={cn(
                            'w-fit rounded-md px-3 py-1.5 text-base/6',
                            isError ? 'bg-surface-error' : 'bg-surface-warn',
                        )}
                    >
                        <strong className="font-semibold">{blockedLabel}</strong>{' '}
                        {getChecksDetail(counts, total, texts)}
                    </p>
                )}
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryEditingEntry.displayName = PUBLICATION_SUMMARY_EDITING_ENTRY_NAME;

// *
// * Internal
// *

type Check = keyof PublicationCheckCounts;

// What a check says of its items: "1 in progress", and "1 of 7 items in progress".
type CheckTexts = Record<Check, { count: string; countOfTotal: string }>;

// In the order they are told.
const CHECKS: readonly Check[] = ['inProgress', 'invalid', 'notPublishable'];

// One failing check is told against the total, when there is more than one item. Several
// are listed with their own count, as the total would be said again for each.
function getChecksDetail(counts: PublicationCheckCounts, total: number, texts: CheckTexts): string {
    const failing = CHECKS.filter((check) => counts[check] > 0);

    if (failing.length === 1 && total > 1) return `${texts[failing[0]].countOfTotal}.`;

    return `${failing.map((check) => texts[check].count).join(', ')}.`;
}
