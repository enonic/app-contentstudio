// "Checks" entry of the publication dialog's summary: whether the checks of the items pass,
// and how many of the items to publish fail one when they do not. A failed check is seen here
// on a request only: publishing and scheduling do not get this far with one.
// Items in progress make it a warning; invalid ones, or ones the user cannot publish, an error.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { Timeline } from '../../../../shared/ui/timeline';
import {
    $publicationCheckCounts,
    $publicationPublishableCount,
    $publicationReadyCount,
} from '../../model/publicationDialog.store';

const PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME = 'PublicationSummaryChecksEntry';

export const PublicationSummaryChecksEntry = (): ReactElement => {
    const { inProgress, invalid, notPublishable } = useStore($publicationCheckCounts);
    const total = useStore($publicationPublishableCount);
    const ready = useStore($publicationReadyCount);

    const label = useI18n('dialog.publication.summary.checks');
    const passedLabel = useI18n('dialog.publication.summary.checks.passed');
    // Of the items to publish, the ones that are not ready.
    const failedText = useI18n('dialog.publication.summary.checks.failed', total - ready, total);

    const isPassed = inProgress === 0 && invalid === 0 && notPublishable === 0;
    const failedStatus = invalid > 0 || notPublishable > 0 ? 'invalid' : 'in-progress';

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME}>
            <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-5">
                <StatusIcon status={isPassed ? 'ready' : failedStatus} />
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-sm/6">{isPassed ? passedLabel : failedText}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryChecksEntry.displayName = PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME;
