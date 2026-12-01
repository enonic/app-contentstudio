// Commands that move the publication dialog between its steps.

import {
    $isPublicationNextAllowed,
    $publicationDialog,
    PUBLICATION_DIALOG_STEPS,
    type PublicationDialogStep,
} from '../publicationDialog.store';

/**
 * Shows the given step. The dialog reports steps as plain strings, so unknown ones are ignored.
 * Moving past the items is refused while something stands in the way.
 */
export function setPublicationDialogStep(step: string): void {
    if (!isPublicationDialogStep(step)) return;
    if (step === 'publishing' && !$isPublicationNextAllowed.get()) return;

    $publicationDialog.setKey('step', step);
}

// *
// * Internal
// *

function isPublicationDialogStep(step: string): step is PublicationDialogStep {
    return PUBLICATION_DIALOG_STEPS.some((known) => known === step);
}
