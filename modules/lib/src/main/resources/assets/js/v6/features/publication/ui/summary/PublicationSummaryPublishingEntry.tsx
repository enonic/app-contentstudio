// Last entry of the publication dialog's summary: how the items are sent, as a coloured word.
// Shown only when the submit button does not say it all:
// - "Schedule", yellow: the items go online later.
// - "Blocked", red: a check fails. Seen on a request only, which is created all the same.

import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { $publicationCheckCounts } from '../../model/publicationDialog.store';
import { $publicationAction } from '../../model/publicationFields.store';
import { PublicationSummaryStageEntry } from './PublicationSummaryStageEntry';

const PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME = 'PublicationSummaryPublishingEntry';

export const PublicationSummaryPublishingEntry = (): ReactElement | null => {
    const action = useStore($publicationAction);
    const { inProgress, invalid, notPublishable } = useStore($publicationCheckCounts);

    const label = useI18n('dialog.publication.summary.publishing');
    const scheduleLabel = useI18n('dialog.publication.summary.publishing.schedule');
    const blockedLabel = useI18n('dialog.publication.summary.publishing.blocked');

    const isBlocked = inProgress > 0 || invalid > 0 || notPublishable > 0;

    if (!isBlocked && action !== 'schedule') return null;

    return (
        <PublicationSummaryStageEntry data-component={PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME} label={label}>
            {/* ? Negative margin: the row stays as high as the others. */}
            <span
                className={cn(
                    '-my-1 inline-block rounded-md px-3 py-1 font-semibold',
                    isBlocked ? 'bg-surface-error' : 'bg-surface-warn',
                )}
            >
                {isBlocked ? blockedLabel : scheduleLabel}
            </span>
        </PublicationSummaryStageEntry>
    );
};

PublicationSummaryPublishingEntry.displayName = PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME;
