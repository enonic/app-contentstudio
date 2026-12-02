// Third step of the publication dialog: the summary of what is about to be submitted.
// Empty for now.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { type PublicationDialogStep } from '../../model/publicationDialog.store';
import { $isPublicationSubmitAllowed } from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_STEP_NAME = 'PublicationSummaryStep';

const STEP: PublicationDialogStep = 'summary';

export const PublicationSummaryStep = (): ReactElement => {
    const isSubmitAllowed = useStore($isPublicationSubmitAllowed);

    return (
        // Locked, the step cannot be moved to: "Next" and its dot disable themselves.
        <Dialog.StepContent step={STEP} locked={!isSubmitAllowed} />
    );
};

PublicationSummaryStep.displayName = PUBLICATION_SUMMARY_STEP_NAME;
