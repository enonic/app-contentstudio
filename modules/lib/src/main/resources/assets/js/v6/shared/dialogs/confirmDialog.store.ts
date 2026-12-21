import { atom } from 'nanostores';

export type ConfirmDialogRequest = {
    title: string;
    description?: string;
};

type ConfirmDialogStore = ConfirmDialogRequest & {
    open: boolean;
};

export const $confirmDialog = atom<ConfirmDialogStore>({ open: false, title: '' });

let resolveRequest: ((confirmed: boolean) => void) | undefined;

/**
 * Completes the open request and closes the dialog. Does nothing when no request is open,
 * so every request resolves exactly once.
 */
export function resolveConfirmDialog(confirmed: boolean): void {
    const resolve = resolveRequest;
    if (resolve == null) return;

    resolveRequest = undefined;
    // The texts stay until the next request, so the closing dialog does not lose them.
    $confirmDialog.set({ ...$confirmDialog.get(), open: false });
    resolve(confirmed);
}

/**
 * Asks to confirm an action. Resolves with `true` on confirm and with `false` on cancel or dismissal.
 * A request that is still open resolves with `false`.
 */
export function openConfirmDialog({ title, description }: ConfirmDialogRequest): Promise<boolean> {
    const previous = resolveRequest;

    return new Promise((resolve) => {
        // ! Set before the store: a listener that resolves the request at once must find it.
        resolveRequest = resolve;
        $confirmDialog.set({ open: true, title, description });
        previous?.(false);
    });
}
