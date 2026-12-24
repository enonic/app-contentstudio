// Last entry of the publication dialog's summary: how the items are sent, as a coloured word.
// - "Ready to Publish", green: the items go online now.
// - "Schedule", yellow: the items go online later.
// - "Will be requested", red: a request is created, with or without a schedule.
// - "Blocked", red: a check fails. Seen on a request only, which is created all the same.

import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { $publicationCheckCounts } from '../../model/publicationDialog.store';
import { $publicationAction, type PublicationAction } from '../../model/publicationFields.store';
import { PublicationSummaryStageEntry } from './PublicationSummaryStageEntry';

const PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME = 'PublicationSummaryPublishingEntry';

export const PublicationSummaryPublishingEntry = (): ReactElement => {
    const action = useStore($publicationAction);
    const { inProgress, invalid, notPublishable } = useStore($publicationCheckCounts);

    const label = useI18n('dialog.publication.summary.publishing');
    const readyLabel = useI18n('dialog.publication.summary.publishing.ready');
    const scheduleLabel = useI18n('dialog.publication.summary.publishing.schedule');
    const requestedLabel = useI18n('dialog.publication.summary.publishing.requested');
    const blockedLabel = useI18n('dialog.publication.summary.publishing.blocked');

    const words: Record<PublicationAction, string> = {
        publish: readyLabel,
        schedule: scheduleLabel,
        request: requestedLabel,
    };

    const isBlocked = inProgress > 0 || invalid > 0 || notPublishable > 0;

    return (
        <PublicationSummaryStageEntry data-component={PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME} label={label}>
            {/* ? Negative margin: the row stays as high as the others. */}
            <span
                className={cn(
                    '-my-1 inline-block rounded-md px-3 py-1 font-semibold',
                    isBlocked ? 'bg-surface-error' : BACKGROUNDS[action],
                )}
            >
                {isBlocked ? blockedLabel : words[action]}
            </span>
        </PublicationSummaryStageEntry>
    );
};

PublicationSummaryPublishingEntry.displayName = PUBLICATION_SUMMARY_PUBLISHING_ENTRY_NAME;

// *
// * Internal
// *

const BACKGROUNDS: Record<PublicationAction, string> = {
    publish: 'bg-surface-success',
    schedule: 'bg-surface-warn',
    request: 'bg-surface-error',
};
