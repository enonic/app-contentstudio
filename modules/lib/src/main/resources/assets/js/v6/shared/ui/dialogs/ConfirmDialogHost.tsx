import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { $confirmDialog, resolveConfirmDialog } from '../../dialogs/confirmDialog.store';
import { ConfirmationDialog } from './ConfirmationDialog';

const CONFIRM_DIALOG_HOST_NAME = 'ConfirmDialogHost';

const handleOpenChange = (open: boolean): void => {
    if (!open) resolveConfirmDialog(false);
};

const handleConfirm = (): void => resolveConfirmDialog(true);

const handleCancel = (): void => resolveConfirmDialog(false);

/** Shows the request of `openConfirmDialog`. Rendered once by the application root. */
export const ConfirmDialogHost = (): ReactElement => {
    const { open, title, description } = useStore($confirmDialog);

    return (
        <ConfirmationDialog.Root open={open} onOpenChange={handleOpenChange}>
            <ConfirmationDialog.Portal>
                <ConfirmationDialog.Overlay />
                <ConfirmationDialog.Content data-component={CONFIRM_DIALOG_HOST_NAME}>
                    <ConfirmationDialog.DefaultHeader title={title} />
                    <ConfirmationDialog.Body>{description}</ConfirmationDialog.Body>
                    {/* ! The store closes the dialog on confirm: a close by the button would report a dismissal too. */}
                    <ConfirmationDialog.Footer
                        onConfirm={handleConfirm}
                        onCancel={handleCancel}
                        closeOnConfirm={false}
                    />
                </ConfirmationDialog.Content>
            </ConfirmationDialog.Portal>
        </ConfirmationDialog.Root>
    );
};

ConfirmDialogHost.displayName = CONFIRM_DIALOG_HOST_NAME;
