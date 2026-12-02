// Third step of the publication dialog: the summary of what is about to be submitted.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { Timeline } from '../../../../shared/ui/timeline';
import { type PublicationDialogStep } from '../../model/publicationDialog.store';
import { $isPublicationSubmitAllowed, $publicationSummaryDetails } from '../../model/publicationFields.store';
import { PublicationSummaryAssigneesEntry } from '../summary/PublicationSummaryAssigneesEntry';
import { PublicationSummaryCommentEntry } from '../summary/PublicationSummaryCommentEntry';
import { PublicationSummaryEditingEntry } from '../summary/PublicationSummaryEditingEntry';
import { PublicationSummaryItemsEntry } from '../summary/PublicationSummaryItemsEntry';
import { PublicationSummaryPublishingEntry } from '../summary/PublicationSummaryPublishingEntry';
import { PublicationSummaryTitleEntry } from '../summary/PublicationSummaryTitleEntry';

const PUBLICATION_SUMMARY_STEP_NAME = 'PublicationSummaryStep';

const STEP: PublicationDialogStep = 'summary';

export const PublicationSummaryStep = (): ReactElement => {
    const isSubmitAllowed = useStore($isPublicationSubmitAllowed);
    const { title, comment, assigneeNames } = useStore($publicationSummaryDetails);

    const hasDetails = title != null || comment != null || assigneeNames.length > 0;

    return (
        // Locked, the step cannot be moved to: "Next" and its dot disable themselves.
        <Dialog.StepContent step={STEP} locked={!isSubmitAllowed}>
            <Timeline>
                <PublicationSummaryItemsEntry />
                <PublicationSummaryEditingEntry />
                <PublicationSummaryPublishingEntry />
                {hasDetails && (
                    <Timeline.Group className="pt-6">
                        <PublicationSummaryTitleEntry />
                        <PublicationSummaryCommentEntry />
                        <PublicationSummaryAssigneesEntry />
                    </Timeline.Group>
                )}
            </Timeline>
        </Dialog.StepContent>
    );
};

PublicationSummaryStep.displayName = PUBLICATION_SUMMARY_STEP_NAME;
