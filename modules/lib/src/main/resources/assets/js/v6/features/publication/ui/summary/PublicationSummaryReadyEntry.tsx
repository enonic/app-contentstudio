// "Ready" entry of the publication dialog's summary: how many of the items to publish fail
// no check. Short of all of them, it carries the icon of the "Checks" entry above it.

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

const PUBLICATION_SUMMARY_READY_ENTRY_NAME = 'PublicationSummaryReadyEntry';

export const PublicationSummaryReadyEntry = (): ReactElement => {
    const ready = useStore($publicationReadyCount);
    const total = useStore($publicationPublishableCount);
    const { invalid, notPublishable } = useStore($publicationCheckCounts);

    const label = useI18n('dialog.publication.summary.ready');
    const text = useI18n(
        total === 1 ? 'dialog.publication.summary.ready.single' : 'dialog.publication.summary.ready.multiple',
        ready,
        total,
    );

    const isReady = ready === total;
    const failedStatus = invalid > 0 || notPublishable > 0 ? 'invalid' : 'in-progress';

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_READY_ENTRY_NAME}>
            <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
            <Timeline.Icon className="*:size-5">
                <StatusIcon status={isReady ? 'ready' : failedStatus} />
            </Timeline.Icon>
            <Timeline.Text>
                <p className="text-sm/6">{text}</p>
            </Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryReadyEntry.displayName = PUBLICATION_SUMMARY_READY_ENTRY_NAME;
