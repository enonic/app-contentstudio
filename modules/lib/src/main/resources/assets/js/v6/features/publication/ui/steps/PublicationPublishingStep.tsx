// Second step of the publication dialog: assignees, schedule, title and comment.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import {
    $isPublicationNextAllowed,
    $publicationDialog,
    type PublicationDialogStep,
} from '../../model/publicationDialog.store';
import { $publicationFieldStates } from '../../model/publicationFields.store';
import { PublicationAssignField } from '../fields/PublicationAssignField';
import { PublicationCommentField } from '../fields/PublicationCommentField';
import { PublicationScheduleField } from '../fields/PublicationScheduleField';
import { PublicationTitleField } from '../fields/PublicationTitleField';

const PUBLICATION_PUBLISHING_STEP_NAME = 'PublicationPublishingStep';

const STEP: PublicationDialogStep = 'publishing';

export const PublicationPublishingStep = (): ReactElement => {
    const { step } = useStore($publicationDialog, { keys: ['step'] });
    const isNextAllowed = useStore($isPublicationNextAllowed);
    const { assign, schedule, title, comment } = useStore($publicationFieldStates);

    return (
        // Locked, the step cannot be moved to: "Next" and its dot disable themselves.
        // Only from the items: going back to it, from the summary, is always possible.
        <Dialog.StepContent step={STEP} locked={!isNextAllowed && step === 'items'}>
            <div className="flex flex-col gap-7.5">
                {assign.visible && <PublicationAssignField />}
                {schedule.visible && <PublicationScheduleField />}
                {title.visible && <PublicationTitleField />}
                {comment.visible && <PublicationCommentField />}
            </div>
        </Dialog.StepContent>
    );
};

PublicationPublishingStep.displayName = PUBLICATION_PUBLISHING_STEP_NAME;
