import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The real dialog does not render in jsdom. The stub keeps what the component relies on:
// a button closes the dialog through `onOpenChange` unless its `closeOn*` flag is off.
vi.mock('./ConfirmationDialog', () => {
    let close: () => void = () => undefined;

    type RootProps = { open: boolean; onOpenChange: (open: boolean) => void; children?: ReactNode };
    type FooterProps = {
        onConfirm: () => void;
        onCancel: () => void;
        closeOnConfirm?: boolean;
        closeOnCancel?: boolean;
    };

    return {
        ConfirmationDialog: {
            Root: ({ open, onOpenChange, children }: RootProps) => {
                close = () => onOpenChange(false);
                return open ? (
                    <div role="dialog">
                        <button type="button" onClick={close}>
                            dismiss
                        </button>
                        {children}
                    </div>
                ) : null;
            },
            Portal: ({ children }: { children?: ReactNode }) => <>{children}</>,
            Overlay: () => null,
            Content: ({ children }: { children?: ReactNode }) => <>{children}</>,
            DefaultHeader: ({ title }: { title: string }) => <h2>{title}</h2>,
            Body: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
            Footer: ({ onConfirm, onCancel, closeOnConfirm = true, closeOnCancel = true }: FooterProps) => (
                <>
                    <button
                        type="button"
                        onClick={() => {
                            if (closeOnCancel) close();
                            onCancel();
                        }}
                    >
                        cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            if (closeOnConfirm) close();
                            onConfirm();
                        }}
                    >
                        confirm
                    </button>
                </>
            ),
        },
    };
});

import { openConfirmDialog } from '../../dialogs/confirmDialog.store';
import { ConfirmDialogHost } from './ConfirmDialogHost';

afterEach(cleanup);

describe('ConfirmDialogHost', () => {
    it('renders nothing until a request is open', () => {
        render(<ConfirmDialogHost />);

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('shows the title and the description of the request', async () => {
        render(<ConfirmDialogHost />);

        const request = openConfirmDialog({ title: 'Confirm it', description: 'Are you sure?' });

        expect(await screen.findByText('Confirm it')).toBeTruthy();
        expect(screen.getByText('Are you sure?')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
        await request;
    });

    it('resolves with true on confirm and closes', async () => {
        render(<ConfirmDialogHost />);

        const request = openConfirmDialog({ title: 'Confirm it' });
        fireEvent.click(await screen.findByRole('button', { name: 'confirm' }));

        await expect(request).resolves.toBe(true);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('resolves with false on cancel', async () => {
        render(<ConfirmDialogHost />);

        const request = openConfirmDialog({ title: 'Confirm it' });
        fireEvent.click(await screen.findByRole('button', { name: 'cancel' }));

        await expect(request).resolves.toBe(false);
    });

    it('resolves with false when the dialog is dismissed', async () => {
        render(<ConfirmDialogHost />);

        const request = openConfirmDialog({ title: 'Confirm it' });
        fireEvent.click(await screen.findByRole('button', { name: 'dismiss' }));

        await expect(request).resolves.toBe(false);
    });
});
