import { describe, expect, it } from 'vitest';
import { $confirmDialog, openConfirmDialog, resolveConfirmDialog } from './confirmDialog.store';

describe('confirmDialog.store', () => {
    it('opens the dialog with the texts of the request', () => {
        const request = openConfirmDialog({ title: 'Title', description: 'Description' });

        expect($confirmDialog.get()).toEqual({ open: true, title: 'Title', description: 'Description' });

        resolveConfirmDialog(false);
        return request;
    });

    it('resolves with true on confirm and closes the dialog', async () => {
        const request = openConfirmDialog({ title: 'Title' });

        resolveConfirmDialog(true);

        await expect(request).resolves.toBe(true);
        expect($confirmDialog.get().open).toBe(false);
    });

    it('resolves with false on cancel', async () => {
        const request = openConfirmDialog({ title: 'Title' });

        resolveConfirmDialog(false);

        await expect(request).resolves.toBe(false);
    });

    it('keeps the first result when the request is resolved twice', async () => {
        const request = openConfirmDialog({ title: 'Title' });

        resolveConfirmDialog(true);
        resolveConfirmDialog(false);

        await expect(request).resolves.toBe(true);
    });

    it('resolves the open request with false when a new request starts', async () => {
        const first = openConfirmDialog({ title: 'First' });
        const second = openConfirmDialog({ title: 'Second' });

        await expect(first).resolves.toBe(false);
        expect($confirmDialog.get()).toEqual({ open: true, title: 'Second', description: undefined });

        resolveConfirmDialog(true);
        await expect(second).resolves.toBe(true);
    });

    it('resolves a request that a listener closes as soon as it opens', async () => {
        const unsubscribe = $confirmDialog.listen(({ open }) => {
            if (open) resolveConfirmDialog(false);
        });

        const request = openConfirmDialog({ title: 'Title' });
        unsubscribe();

        await expect(request).resolves.toBe(false);
        expect($confirmDialog.get().open).toBe(false);
    });

    it('does nothing when no request is open', () => {
        const before = $confirmDialog.get();

        resolveConfirmDialog(true);

        expect($confirmDialog.get()).toBe(before);
    });
});
