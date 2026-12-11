import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import {
    $isPublicationSelectionSynced,
    $publicationDialog,
    INITIAL_PUBLICATION_DIALOG_STATE,
} from '../publicationDialog.store';
import {
    applyPublicationSelection,
    cancelPublicationSelection,
    setPublicationDependantIncluded,
    togglePublicationDependantsSelection,
    togglePublicationShowExcluded,
} from './selection';

const { mockLoad } = vi.hoisted(() => ({ mockLoad: vi.fn() }));

vi.mock('./load', () => ({ loadPublicationDialogData: mockLoad }));

const excludedIds = (): string[] => $publicationDialog.get().excludedDependantIds.map(String);

const appliedExcludedIds = (): string[] => $publicationDialog.get().appliedExcludedDependantIds.map(String);

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

describe('publication dialog selection commands', () => {
    beforeEach(() => {
        mockLoad.mockReset();
        $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE, open: true });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('setPublicationDependantIncluded', () => {
        it('should exclude a dependency', () => {
            setPublicationDependantIncluded(new ContentId('a'), false);

            expect(excludedIds()).toEqual(['a']);
        });

        it('should include an excluded dependency again', () => {
            setPublicationDependantIncluded(new ContentId('a'), false);
            setPublicationDependantIncluded(new ContentId('b'), false);

            setPublicationDependantIncluded(new ContentId('a'), true);

            expect(excludedIds()).toEqual(['b']);
        });

        it('should not write when the dependency is already in the asked state', () => {
            setPublicationDependantIncluded(new ContentId('a'), false);
            const listener = vi.fn();
            const unsubscribe = $publicationDialog.listen(listener);

            setPublicationDependantIncluded(new ContentId('a'), false);
            setPublicationDependantIncluded(new ContentId('b'), true);
            unsubscribe();

            expect(listener).not.toHaveBeenCalled();
        });

        it('should keep a required dependency included', () => {
            $publicationDialog.setKey('requiredDependantIds', [new ContentId('a')]);

            setPublicationDependantIncluded(new ContentId('a'), false);

            expect(excludedIds()).toEqual([]);
        });

        it('should only stage the change, without applying or loading', () => {
            setPublicationDependantIncluded(new ContentId('a'), false);

            expect(appliedExcludedIds()).toEqual([]);
            expect($isPublicationSelectionSynced.get()).toBe(false);
            expect(mockLoad).not.toHaveBeenCalled();
        });
    });

    describe('togglePublicationDependantsSelection', () => {
        beforeEach(() => {
            $publicationDialog.setKey('dependantIds', toIds('a', 'b', 'c'));
            $publicationDialog.setKey('requiredDependantIds', toIds('a'));
        });

        it('should exclude every dependency that is not required when all are included', () => {
            togglePublicationDependantsSelection();

            expect(excludedIds()).toEqual(['b', 'c']);
        });

        it('should include all dependencies when none of the free ones is included', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('b', 'c'));

            togglePublicationDependantsSelection();

            expect(excludedIds()).toEqual([]);
        });

        it('should include all dependencies when only some are included', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('b'));

            togglePublicationDependantsSelection();

            expect(excludedIds()).toEqual([]);
        });

        it('should not write when every dependency is required', () => {
            $publicationDialog.setKey('requiredDependantIds', toIds('a', 'b', 'c'));
            const listener = vi.fn();
            const unsubscribe = $publicationDialog.listen(listener);

            togglePublicationDependantsSelection();
            unsubscribe();

            expect(listener).not.toHaveBeenCalled();
        });
    });

    describe('applyPublicationSelection', () => {
        it('should make the staged selection the applied one and load the dependencies again', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('a', 'b'));

            applyPublicationSelection();

            expect(appliedExcludedIds()).toEqual(['a', 'b']);
            expect($isPublicationSelectionSynced.get()).toBe(true);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing when there is nothing to apply', () => {
            const listener = vi.fn();
            const unsubscribe = $publicationDialog.listen(listener);

            applyPublicationSelection();
            unsubscribe();

            expect(listener).not.toHaveBeenCalled();
            expect(mockLoad).not.toHaveBeenCalled();
        });
    });

    describe('cancelPublicationSelection', () => {
        it('should bring back the applied selection without loading', () => {
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('a'));
            $publicationDialog.setKey('excludedDependantIds', toIds('b', 'c'));

            cancelPublicationSelection();

            expect(excludedIds()).toEqual(['a']);
            expect($isPublicationSelectionSynced.get()).toBe(true);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should do nothing when there is nothing to cancel', () => {
            const listener = vi.fn();
            const unsubscribe = $publicationDialog.listen(listener);

            cancelPublicationSelection();
            unsubscribe();

            expect(listener).not.toHaveBeenCalled();
        });
    });

    describe('togglePublicationShowExcluded', () => {
        it('should hide the excluded dependencies, then show them again', () => {
            togglePublicationShowExcluded();
            expect($publicationDialog.get().showExcluded).toBe(false);

            togglePublicationShowExcluded();
            expect($publicationDialog.get().showExcluded).toBe(true);
        });

        it('should leave the hidden dependencies alone when all the listed ones are toggled', () => {
            $publicationDialog.setKey('dependantIds', toIds('a', 'b', 'c'));
            $publicationDialog.setKey('excludedDependantIds', toIds('a'));
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('a'));
            togglePublicationShowExcluded();

            togglePublicationDependantsSelection();
            expect(excludedIds()).toEqual(['a', 'b', 'c']);

            togglePublicationDependantsSelection();
            expect(excludedIds()).toEqual(['a']);
        });
    });
});
