// Third step of the publication dialog: the summary of what is about to be submitted.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { Timeline } from '../../../../shared/ui/timeline';
import { type PublicationDialogStep } from '../../model/publicationDialog.store';
import { $isPublicationSubmitAllowed } from '../../model/publicationFields.store';
import { PublicationSummaryChecksEntry } from '../summary/PublicationSummaryChecksEntry';
import { PublicationSummaryInfoEntry } from '../summary/PublicationSummaryInfoEntry';
import { PublicationSummaryOfflineEntry } from '../summary/PublicationSummaryOfflineEntry';
import { PublicationSummaryOnlineEntry } from '../summary/PublicationSummaryOnlineEntry';
import { PublicationSummaryPublicationEntry } from '../summary/PublicationSummaryPublicationEntry';
import { PublicationSummaryPublishingEntry } from '../summary/PublicationSummaryPublishingEntry';
import { PublicationSummaryReadyEntry } from '../summary/PublicationSummaryReadyEntry';

const PUBLICATION_SUMMARY_STEP_NAME = 'PublicationSummaryStep';

const STEP: PublicationDialogStep = 'summary';

export const PublicationSummaryStep = (): ReactElement => {
    const isSubmitAllowed = useStore($isPublicationSubmitAllowed);

    return (
        // Locked, the step cannot be moved to: "Next" and its dot disable themselves.
        <Dialog.StepContent step={STEP} locked={!isSubmitAllowed}>
            <Timeline>
                <PublicationSummaryPublicationEntry />
                <PublicationSummaryInfoEntry />
                <PublicationSummaryChecksEntry />
                <PublicationSummaryReadyEntry />
                <PublicationSummaryOnlineEntry />
                <PublicationSummaryOfflineEntry />
                <PublicationSummaryPublishingEntry />
            </Timeline>
        </Dialog.StepContent>
    );
};

PublicationSummaryStep.displayName = PUBLICATION_SUMMARY_STEP_NAME;
