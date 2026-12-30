import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import { togglePublicationCheckFilter } from './filter';

const { mockCancelFilteredLoad, mockLoadMore } = vi.hoisted(() => ({
    mockCancelFilteredLoad: vi.fn(),
    mockLoadMore: vi.fn(),
}));

vi.mock('./load', () => ({
    cancelPublicationFilteredLoad: mockCancelFilteredLoad,
    loadMorePublicationDependants: mockLoadMore,
}));

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

const toItems = (...ids: string[]): ContentSummary[] =>
    ids.map((id) => ({ getId: () => id, getContentId: () => new ContentId(id) }) as unknown as ContentSummary);

const filteredIds = (): string[] => $publicationDialog.get().filtered.map((item) => item.getId());

describe('publication dialog filter command', () => {
    // Five dependencies, the first three loaded: `d0` is invalid, `d1` and `d4` are in progress.
    beforeEach(() => {
        mockCancelFilteredLoad.mockReset();
        mockLoadMore.mockReset();
        $publicationDialog.set({
            ...INITIAL_PUBLICATION_DIALOG_STATE,
            open: true,
            dependants: toItems('d0', 'd1', 'd2'),
            dependantIds: toIds('d0', 'd1', 'd2', 'd3', 'd4'),
            dependantWindow: 3,
            invalidIds: toIds('d0'),
            inProgressIds: toIds('d1', 'd4'),
        });
    });

    it('should list what fails the check, with what is loaded of it', () => {
        togglePublicationCheckFilter('invalid');

        const state = $publicationDialog.get();
        expect(state.checkFilter).toBe('invalid');
        expect(filteredIds()).toEqual(['d0']);
        expect(state.filteredWindow).toBe(1);
        expect(mockLoadMore).not.toHaveBeenCalled();
    });

    it('should ask for the rest of the first window when some of it is not loaded', () => {
        togglePublicationCheckFilter('inProgress');

        expect(filteredIds()).toEqual(['d1']);
        expect($publicationDialog.get().filteredWindow).toBe(1);
        expect(mockLoadMore).toHaveBeenCalledTimes(1);
    });

    it('should list every item again when the check is the filter already', () => {
        togglePublicationCheckFilter('invalid');

        togglePublicationCheckFilter('invalid');

        const state = $publicationDialog.get();
        expect(state.checkFilter).toBeUndefined();
        expect(state.filtered).toEqual([]);
        expect(state.filteredWindow).toBe(0);
    });

    it('should move to another check, and drop the window still loading of the one before', () => {
        togglePublicationCheckFilter('inProgress');

        togglePublicationCheckFilter('invalid');

        expect($publicationDialog.get().checkFilter).toBe('invalid');
        expect(filteredIds()).toEqual(['d0']);
        expect(mockCancelFilteredLoad).toHaveBeenCalledTimes(2);
    });

    it('should do nothing while the dependencies are being resolved', () => {
        $publicationDialog.setKey('loading', true);

        togglePublicationCheckFilter('invalid');

        expect($publicationDialog.get().checkFilter).toBeUndefined();
    });
});
