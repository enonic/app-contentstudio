// Commands that move the publication dialog between its steps.

import {
    $isPublicationNextAllowed,
    $publicationDialog,
    PUBLICATION_DIALOG_STEPS,
    type PublicationDialogStep,
} from '../publicationDialog.store';
import { $isPublicationSubmitAllowed } from '../publicationFields.store';

/**
 * Shows the given step. The dialog reports steps as plain strings, so unknown ones are ignored.
 * Moving past the items is refused while something stands in the way, and on to the summary
 * while the dialog cannot be submitted. Going back is refused only while the dialog is being
 * submitted: what was sent is what the steps showed.
 */
export function setPublicationDialogStep(step: string): void {
    if (!isPublicationDialogStep(step)) return;

    const { step: currentStep, submitting } = $publicationDialog.get();
    if (submitting != null) return;

    const isOnItems = currentStep === 'items';
    if (step === 'publishing' && isOnItems && !$isPublicationNextAllowed.get()) return;
    if (step === 'summary' && !$isPublicationSubmitAllowed.get()) return;

    $publicationDialog.setKey('step', step);
}

// *
// * Internal
// *

function isPublicationDialogStep(step: string): step is PublicationDialogStep {
    return PUBLICATION_DIALOG_STEPS.some((known) => known === step);
}
