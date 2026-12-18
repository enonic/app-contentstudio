import { ReactElement, RefObject, useEffect, useRef } from 'react';
import { ConfirmationDialog, useConfirmationDialog } from './ConfirmationDialog';
import { Gate } from './Gate';

//
// * DialogPresetGatedConfirmContent
//

type DialogPresetGatedConfirmContentProps = {
    title: string;
    description?: string;
    expected: string | number;
    validate?: (value: string) => boolean;
    onConfirm?: () => void;
    onCancel?: () => void;
    className?: string;
};

const DIALOG_PRESET_GATED_CONFIRM_CONTENT_NAME = 'DialogPresetGatedConfirmContent';

/**
 * Internal component that renders inside ConfirmationDialog.Content to access ConfirmationDialogProvider context.
 * This allows useConfirmationDialog() to work properly, tracking the confirmEnabled state set by Gate.Input validation.
 */
export const DialogPresetGatedConfirmContent = ({
    className,
    ...props
}: DialogPresetGatedConfirmContentProps): ReactElement => {
    const gateInputRef = useRef<HTMLInputElement>(null);

    // Handles both on open and on rendered (e.g. when switching views in the Dialog)
    const handleOpenAutoFocus = (event: Event): void => {
        event.preventDefault();
        gateInputRef.current?.focus({ focusVisible: true });
    };

    return (
        <ConfirmationDialog.Content
            defaultConfirmEnabled={false}
            onOpenAutoFocus={handleOpenAutoFocus}
            data-component={DIALOG_PRESET_GATED_CONFIRM_CONTENT_NAME}
            className={className}
        >
            <DialogPresetGatedConfirmContentParts gateInputRef={gateInputRef} {...props} />
        </ConfirmationDialog.Content>
    );
};

DialogPresetGatedConfirmContent.displayName = DIALOG_PRESET_GATED_CONFIRM_CONTENT_NAME;

type DialogPresetGatedConfirmContentPartsProps = {
    gateInputRef: RefObject<HTMLInputElement>;
} & Omit<DialogPresetGatedConfirmContentProps, 'className'>;

const DialogPresetGatedConfirmContentParts = ({
    title,
    description,
    expected,
    validate,
    onConfirm,
    onCancel,
    gateInputRef,
}: DialogPresetGatedConfirmContentPartsProps): ReactElement => {
    const { confirmEnabled } = useConfirmationDialog();

    const confirmButtonRef = useRef<HTMLButtonElement>(null);

    // Shift focus to confirm the button when Gate becomes valid
    useEffect(() => {
        if (confirmEnabled) {
            confirmButtonRef.current?.focus({ focusVisible: true });
        }
    }, [confirmEnabled]);

    return (
        <>
            <ConfirmationDialog.DefaultHeader title={title} description={description} />
            <ConfirmationDialog.Body>
                <Gate className="mb-2.5">
                    <Gate.Hint value={expected} />
                    <Gate.Input
                        ref={gateInputRef}
                        inputMode={typeof expected === 'number' ? 'numeric' : undefined}
                        expected={expected}
                        validate={validate}
                    />
                </Gate>
            </ConfirmationDialog.Body>
            <ConfirmationDialog.Footer
                onCancel={onCancel}
                onConfirm={onConfirm}
                intent="danger"
                ref={confirmButtonRef}
                closeOnConfirm={false}
            />
        </>
    );
};
