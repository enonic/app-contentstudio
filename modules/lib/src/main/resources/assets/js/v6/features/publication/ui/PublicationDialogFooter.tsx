// Footer of the publication dialog: the navigation between the steps, the button that
// publishes right away on the first step, and the button that submits on the last one.
// Laid out for desktop only.

import { Button, cn, Stepper } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { LoaderCircle } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { publishPublicationItemsNow, submitPublicationDialog } from '../model/commands/submit';
import {
    $isPublicationPublishNowAllowed,
    $isPublicationPublishNowShown,
    $publicationDialog,
    $publicationPublishableCount,
} from '../model/publicationDialog.store';
import {
    $isPublicationSubmitAllowed,
    $publicationAction,
    type PublicationAction,
} from '../model/publicationFields.store';

const PUBLICATION_DIALOG_FOOTER_NAME = 'PublicationDialogFooter';

export const PublicationDialogFooter = (): ReactElement => {
    const { step } = useStore($publicationDialog, { keys: ['step'] });
    const isPublishNowShown = useStore($isPublicationPublishNowShown);
    const publishableCount = useStore($publicationPublishableCount);
    const isPublishNowAllowed = useStore($isPublicationPublishNowAllowed);

    const previousLabel = useI18n('action.previous');
    const nextLabel = useI18n('action.next');
    const publishNowSingleLabel = useI18n('action.publishNow');
    const publishNowCountLabel = useI18n('action.publishNowCount', publishableCount);

    const isFirstStep = step === 'items';
    const isLastStep = step === 'summary';
    const publishNowLabel = publishableCount > 1 ? publishNowCountLabel : publishNowSingleLabel;

    return (
        <div
            data-component={PUBLICATION_DIALOG_FOOTER_NAME}
            className="grid w-full grid-cols-[1fr_auto_1fr] items-center"
        >
            {/* ? Kept in the layout on the first step, so the dots stay centred. */}
            <Stepper.Previous asChild>
                <Button
                    size="lg"
                    variant="outline"
                    className={cn('justify-self-start', isFirstStep && 'invisible')}
                    label={previousLabel}
                />
            </Stepper.Previous>

            <Stepper.Dots />

            <div className="flex items-center gap-2.5 justify-self-end">
                {isFirstStep && isPublishNowShown && (
                    <Button
                        size="lg"
                        variant="outline"
                        disabled={!isPublishNowAllowed}
                        onClick={publishPublicationItemsNow}
                        label={publishNowLabel}
                    />
                )}

                {isLastStep ? (
                    <SubmitButton />
                ) : (
                    // ? Disables itself while the next step is locked.
                    <Stepper.Next asChild>
                        <Button size="lg" variant="solid" label={nextLabel} />
                    </Stepper.Next>
                )}
            </div>
        </div>
    );
};

PublicationDialogFooter.displayName = PUBLICATION_DIALOG_FOOTER_NAME;

// *
// * Internal
// *

// The button of the last step: named after what the dialog does, with the count when above one.
// A request is sent with the steps still on screen, so the button tells it is on its way.
function SubmitButton(): ReactElement {
    const { submitting } = useStore($publicationDialog, { keys: ['submitting'] });
    const action = useStore($publicationAction);
    const publishableCount = useStore($publicationPublishableCount);
    const isSubmitAllowed = useStore($isPublicationSubmitAllowed);

    const publishLabel = useI18n('action.publishNow');
    const publishCountLabel = useI18n('action.publishNowCount', publishableCount);
    const scheduleLabel = useI18n('dialog.publication.action.schedule');
    const scheduleCountLabel = useI18n('dialog.publication.action.scheduleCount', publishableCount);
    const requestLabel = useI18n('action.requestPublish');
    const requestCountLabel = useI18n('dialog.publication.action.requestCount', publishableCount);

    const labels: Record<PublicationAction, string> =
        publishableCount > 1
            ? { publish: publishCountLabel, schedule: scheduleCountLabel, request: requestCountLabel }
            : { publish: publishLabel, schedule: scheduleLabel, request: requestLabel };

    const isSending = submitting === 'request';

    return (
        <Button
            size="lg"
            variant="solid"
            disabled={!isSubmitAllowed}
            onClick={submitPublicationDialog}
            label={labels[action]}
            startIcon={isSending ? LoaderCircle : undefined}
            startIconClassName={isSending ? 'animate-spin' : undefined}
        />
    );
}
