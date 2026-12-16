import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import { $publicationFields, INITIAL_PUBLICATION_FIELDS_STATE } from '../publicationFields.store';
import { setPublicationDialogStep } from './steps';

vi.mock('../../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: () => true },
}));

describe('publication dialog step commands', () => {
    beforeEach(() => {
        // Something to publish and nothing in the way, so the next step is allowed.
        $publicationDialog.set({
            ...INITIAL_PUBLICATION_DIALOG_STATE,
            open: true,
            publishableIds: [new ContentId('a')],
        });
        $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('setPublicationDialogStep', () => {
        it('should show the given step', () => {
            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should go back to an earlier step', () => {
            setPublicationDialogStep('publishing');

            setPublicationDialogStep('items');

            expect($publicationDialog.get().step).toBe('items');
        });

        it('should ignore an unknown step', () => {
            setPublicationDialogStep('review');

            expect($publicationDialog.get().step).toBe('items');
        });

        it('should refuse the next step while something stands in the way', () => {
            $publicationDialog.setKey('failed', true);

            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('items');
        });

        it('should show the next step while a check fails, for a user who can request', () => {
            $publicationDialog.setKey('invalidIds', [new ContentId('a')]);

            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should let the user go back while something stands in the way', () => {
            setPublicationDialogStep('publishing');
            $publicationDialog.setKey('failed', true);

            setPublicationDialogStep('items');

            expect($publicationDialog.get().step).toBe('items');
        });

        it('should leave the user on the next step when something comes to stand in the way', () => {
            setPublicationDialogStep('publishing');

            $publicationDialog.setKey('failed', true);

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should show the summary when the dialog can be submitted', () => {
            setPublicationDialogStep('publishing');

            setPublicationDialogStep('summary');

            expect($publicationDialog.get().step).toBe('summary');
        });

        it('should refuse the summary while a field asked for is empty', () => {
            setPublicationDialogStep('publishing');
            $publicationFields.setKey('assignChecked', true);

            setPublicationDialogStep('summary');

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should go back from the summary', () => {
            setPublicationDialogStep('summary');

            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should go back from the summary while something stands in the way', () => {
            setPublicationDialogStep('summary');
            $publicationDialog.setKey('failed', true);

            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('publishing');
        });

        it('should stay on the summary while the dialog is being submitted', () => {
            setPublicationDialogStep('summary');
            $publicationDialog.setKey('submitting', 'request');

            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().step).toBe('summary');
        });

        it('should keep the dialog open', () => {
            setPublicationDialogStep('publishing');

            expect($publicationDialog.get().open).toBe(true);
        });
    });
});
