// Header shared by every step of the publication dialog:
// the publish icon and label, the title of the current step and the close button.

import { cn, Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { Send } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { $publicationDialog, type PublicationDialogStep } from '../model/publicationDialog.store';

const PUBLICATION_DIALOG_HEADER_NAME = 'PublicationDialogHeader';

const STEP_TITLE_KEYS: Record<PublicationDialogStep, string> = {
    items: 'dialog.publication.step.items',
    publishing: 'dialog.publication.step.publishing',
    summary: 'dialog.publication.step.summary',
};

export const PublicationDialogHeader = (): ReactElement => {
    const { step } = useStore($publicationDialog, { keys: ['step'] });

    const label = useI18n('action.publish');
    const title = useI18n(STEP_TITLE_KEYS[step]);

    return (
        <Dialog.Header
            data-component={PUBLICATION_DIALOG_HEADER_NAME}
            className={cn('grid-cols-[minmax(0,1fr)_auto]', step === 'items' && '-mb-5')}
        >
            <p className="col-start-1 row-start-1 flex min-w-0 items-center gap-2 font-semibold">
                <Send className="size-4.5 shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
            </p>
            <Dialog.Title className="col-start-1 row-start-2 min-w-0">{title}</Dialog.Title>
            <Dialog.DefaultClose className="col-start-2 row-span-2 row-start-1 self-start justify-self-end" />
        </Dialog.Header>
    );
};

PublicationDialogHeader.displayName = PUBLICATION_DIALOG_HEADER_NAME;
