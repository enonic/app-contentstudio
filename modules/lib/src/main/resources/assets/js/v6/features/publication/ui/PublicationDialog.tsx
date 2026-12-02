// The publication dialog: one dialog with steps that either publishes
// the listed items or creates a publish request for them. See #11792.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { closePublicationDialog } from '../model/commands/open';
import { setPublicationDialogStep } from '../model/commands/steps';
import { $publicationDialog } from '../model/publicationDialog.store';
import { PublicationDialogFooter } from './PublicationDialogFooter';
import { PublicationDialogHeader } from './PublicationDialogHeader';
import { PublicationProgressContent } from './PublicationProgressContent';
import { PublicationItemsStep } from './steps/PublicationItemsStep';
import { PublicationPublishingStep } from './steps/PublicationPublishingStep';
import { PublicationSummaryStep } from './steps/PublicationSummaryStep';

const PUBLICATION_DIALOG_NAME = 'PublicationDialog';

const CONTENT_CLASS_NAME =
    'w-full h-full max-sm:max-h-none sm:h-fit gap-10 md:min-w-180 md:max-w-184 md:max-h-[90vh] lg:max-w-220';

export const PublicationDialog = (): ReactElement => {
    const { open, step, submitting } = useStore($publicationDialog, { keys: ['open', 'step', 'submitting'] });

    // What is being submitted cannot be called back, so the dialog stays until it ends.
    const handleOpenChange = (next: boolean) => {
        if (!next && submitting == null) closePublicationDialog();
    };

    // A request is created in one call, so the steps stay while it is sent.
    const isProgressShown = submitting === 'publish' || submitting === 'schedule';

    return (
        <Dialog.Root
            data-component={PUBLICATION_DIALOG_NAME}
            open={open}
            onOpenChange={handleOpenChange}
            step={step}
            onStepChange={setPublicationDialogStep}
        >
            <Dialog.Portal>
                <Dialog.Overlay />
                {isProgressShown ? (
                    <PublicationProgressContent />
                ) : (
                    <Dialog.Content className={CONTENT_CLASS_NAME}>
                        <PublicationDialogHeader />

                        {/* ? The body clips what overflows it; the padding leaves room for focus rings. */}
                        <Dialog.Body className="p-2 -m-2">
                            <PublicationItemsStep />
                            <PublicationPublishingStep />
                            <PublicationSummaryStep />
                        </Dialog.Body>

                        <Dialog.Footer className="flex flex-col">
                            <PublicationDialogFooter />
                        </Dialog.Footer>
                    </Dialog.Content>
                )}
            </Dialog.Portal>
        </Dialog.Root>
    );
};

PublicationDialog.displayName = PUBLICATION_DIALOG_NAME;
