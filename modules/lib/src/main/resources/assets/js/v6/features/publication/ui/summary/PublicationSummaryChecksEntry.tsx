// "Checks" entry of the publication dialog's summary: how many of the items to publish are
// ready when the checks pass, and how many fail one when they do not. A failed check is seen here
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
    const passedText = useI18n(PASSED_KEYS[total === 1 ? 'single' : 'multiple'], ready, total);
    // Of the items to publish, the ones that are not ready.
    const failedText = useI18n(FAILED_KEYS[total === 1 ? 'single' : 'multiple'], total - ready, total);

    const isPassed = inProgress === 0 && invalid === 0 && notPublishable === 0;
    const failedStatus = invalid > 0 || notPublishable > 0 ? 'invalid' : 'in-progress';

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME}>
            <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-5">
                <StatusIcon status={isPassed ? 'ready' : failedStatus} />
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-sm/6">{isPassed ? passedText : failedText}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryChecksEntry.displayName = PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME;

// *
// * Internal
// *

const PASSED_KEYS = {
    single: 'dialog.publication.summary.checks.passed.single',
    multiple: 'dialog.publication.summary.checks.passed',
};

const FAILED_KEYS = {
    single: 'dialog.publication.summary.checks.failed.single',
    multiple: 'dialog.publication.summary.checks.failed',
};
