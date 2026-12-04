// "Checks" entry of the publication dialog's summary: whether the checks of the items pass,
// and what fails when they do not. A failed check is seen here on a request only: publishing
// and scheduling do not get this far with one.
// Items in progress make it a warning; invalid ones, or ones the user cannot publish, an error.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationCheckCounts } from '../../model/publicationDialog.store';

const PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME = 'PublicationSummaryChecksEntry';

export const PublicationSummaryChecksEntry = (): ReactElement => {
    const { inProgress, invalid, notPublishable } = useStore($publicationCheckCounts);

    const label = useI18n('dialog.publication.summary.checks');
    const passedLabel = useI18n('dialog.publication.summary.checks.passed');
    const inProgressText = useI18n(
        inProgress === 1
            ? 'dialog.publication.summary.checks.inProgress.single'
            : 'dialog.publication.summary.checks.inProgress.multiple',
        inProgress,
    );
    const invalidText = useI18n(
        invalid === 1
            ? 'dialog.publication.summary.checks.invalid.single'
            : 'dialog.publication.summary.checks.invalid.multiple',
        invalid,
    );
    const notPublishableText = useI18n(
        notPublishable === 1
            ? 'dialog.publication.summary.checks.noPermissions.single'
            : 'dialog.publication.summary.checks.noPermissions.multiple',
        notPublishable,
    );

    // In the order they are told.
    const failedTexts = [
        inProgress > 0 && inProgressText,
        invalid > 0 && invalidText,
        notPublishable > 0 && notPublishableText,
    ].filter(Boolean);

    const isPassed = failedTexts.length === 0;
    const failedStatus = invalid > 0 || notPublishable > 0 ? 'invalid' : 'in-progress';

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME}>
            <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-5">
                <StatusIcon status={isPassed ? 'ready' : failedStatus} />
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-sm/6">{isPassed ? passedLabel : failedTexts.join(', ')}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryChecksEntry.displayName = PUBLICATION_SUMMARY_CHECKS_ENTRY_NAME;
