import { errAsync, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import {
    applyPublicationContentChanges,
    applyPublicationPermissionChanges,
    applyPublicationUnpublishedContents,
    refreshPublicationItemsWithChangedDescendants,
    removePublicationContents,
} from './events';

const {
    mockLoadDebounced,
    mockIsMarkAsReadyEcho,
    mockClose,
    mockSessionId,
    mockFetchContentSummaries,
    mockResolvePublishDependencies,
} = vi.hoisted(() => ({
    mockLoadDebounced: vi.fn(),
    mockIsMarkAsReadyEcho: vi.fn(),
    mockClose: vi.fn(),
    mockSessionId: vi.fn(),
    mockFetchContentSummaries: vi.fn(),
    mockResolvePublishDependencies: vi.fn(),
}));

vi.mock('./load', () => ({ loadPublicationDialogDataDebounced: mockLoadDebounced }));

vi.mock('../../../shared/publication/markAsReadyTask', () => ({ isMarkAsReadyEcho: mockIsMarkAsReadyEcho }));

vi.mock('./open', () => ({
    closePublicationDialog: mockClose,
    getPublicationDialogSessionId: mockSessionId,
}));

vi.mock('../../../../entities/content', () => ({ fetchContentSummaries: mockFetchContentSummaries }));

vi.mock('../../../../entities/content/api/publish.api', () => ({
    resolvePublishDependencies: mockResolvePublishDependencies,
}));

// The path defaults to a top level one named after the id.
const createItem = (id: string, name = id, path = `/${id}`): ContentSummary =>
    ({
        getContentId: () => new ContentId(id),
        getDisplayName: () => name,
        getPath: () => ({ toString: () => path }),
    }) as unknown as ContentSummary;

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

const itemNames = (): string[] => $publicationDialog.get().items.map((item) => item.getDisplayName());

const excludeChildrenIds = (): string[] => $publicationDialog.get().excludeChildrenIds.map(String);

// The answer of the server about the checks of the items it was asked about.
const createChecksAnswer = (invalid: string[], inProgress: string[] = [], notPublishable: string[] = []) => ({
    getInvalid: () => toIds(...invalid),
    getInProgress: () => toIds(...inProgress),
    getNotPublishable: () => toIds(...notPublishable),
});

const rowChecks = (): Record<string, string[]> => {
    const { invalidIds, inProgressIds, notPublishableIds } = $publicationDialog.get().rowChecks;

    return {
        invalid: invalidIds.map(String),
        inProgress: inProgressIds.map(String),
        notPublishable: notPublishableIds.map(String),
    };
};

describe('publication dialog events commands', () => {
    beforeEach(() => {
        mockLoadDebounced.mockReset();
        mockIsMarkAsReadyEcho.mockReset();
        mockIsMarkAsReadyEcho.mockReturnValue(false);
        mockClose.mockReset();
        mockSessionId.mockReset();
        mockSessionId.mockReturnValue(1);
        mockFetchContentSummaries.mockReset();
        mockFetchContentSummaries.mockResolvedValue([]);
        mockResolvePublishDependencies.mockReset();
        mockResolvePublishDependencies.mockReturnValue(okAsync(createChecksAnswer([])));
        $publicationDialog.set({
            ...INITIAL_PUBLICATION_DIALOG_STATE,
            open: true,
            items: [createItem('a'), createItem('b')],
            dependantIds: [new ContentId('d0'), new ContentId('d1')],
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('applyPublicationContentChanges', () => {
        it('should take the new version of a main item and load again', () => {
            applyPublicationContentChanges([createItem('b', 'b2')]);

            expect(itemNames()).toEqual(['a', 'b2']);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should take the new version and not load for what the mark as ready task just did', () => {
            $publicationDialog.setKey('markAsReadyTaskId', 'task-1');
            mockIsMarkAsReadyEcho.mockReturnValue(true);

            applyPublicationContentChanges([createItem('b', 'b2'), createItem('d1')]);

            expect(mockIsMarkAsReadyEcho.mock.calls[0][0]).toBe('task-1');
            expect(mockIsMarkAsReadyEcho.mock.calls[0][1].map(String)).toEqual(['b', 'd1']);
            expect(itemNames()).toEqual(['a', 'b2']);
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should load again when a dependency changed, loaded or not', () => {
            const { items } = $publicationDialog.get();

            applyPublicationContentChanges([createItem('d1')]);

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should load once for several changes that came together', () => {
            applyPublicationContentChanges([createItem('a', 'a2'), createItem('d0'), createItem('x')]);

            expect(itemNames()).toEqual(['a2', 'b']);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should ignore the contents that are not listed', () => {
            const { items } = $publicationDialog.get();

            applyPublicationContentChanges([createItem('x')]);

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should load again when a content under a main item that brings its children changed', () => {
            const { items } = $publicationDialog.get();

            applyPublicationContentChanges([createItem('x', 'x', '/a/child/x')]);

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should ignore a content under a main item that is unticked or leaves its children out', () => {
            $publicationDialog.setKey('excludedItemIds', toIds('a'));
            $publicationDialog.setKey('excludeChildrenIds', toIds('b'));

            applyPublicationContentChanges([createItem('x', 'x', '/a/x'), createItem('y', 'y', '/b/y')]);

            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should keep the staged and the applied selection', () => {
            const [applied, staged] = [new ContentId('d0'), new ContentId('d1')];
            $publicationDialog.setKey('appliedExcludedDependantIds', [applied]);
            $publicationDialog.setKey('excludedDependantIds', [applied, staged]);

            applyPublicationContentChanges([createItem('a', 'a2')]);

            const { excludedDependantIds, appliedExcludedDependantIds } = $publicationDialog.get();
            expect(excludedDependantIds).toEqual([applied, staged]);
            expect(appliedExcludedDependantIds).toEqual([applied]);
        });
    });

    describe('applyPublicationUnpublishedContents', () => {
        it('should take the new version of a main item and load again', () => {
            applyPublicationUnpublishedContents([createItem('b', 'b2')]);

            expect(itemNames()).toEqual(['a', 'b2']);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should load again for a content that is not listed, as it may be a dependency now', () => {
            const { items } = $publicationDialog.get();

            applyPublicationUnpublishedContents([createItem('x')]);

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });
    });

    describe('applyPublicationPermissionChanges', () => {
        it('should load again when the permissions of a main item changed', () => {
            applyPublicationPermissionChanges(toIds('x', 'b'));

            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should load again when the permissions of a dependency changed, loaded or not', () => {
            applyPublicationPermissionChanges(toIds('d1'));

            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should ignore the contents that are not listed', () => {
            applyPublicationPermissionChanges(toIds('x'));

            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should leave the main items as they are', () => {
            const { items } = $publicationDialog.get();

            applyPublicationPermissionChanges(toIds('a'));

            expect($publicationDialog.get().items).toBe(items);
        });
    });

    describe('the checks of an unticked main item', () => {
        beforeEach(() => {
            $publicationDialog.setKey('excludedItemIds', toIds('b'));
            $publicationDialog.setKey('rowChecks', {
                invalidIds: toIds('b', 'd0'),
                inProgressIds: [],
                notPublishableIds: toIds('b'),
            });
        });

        it('should ask for them alone when the item changed, and swap what was known', async () => {
            mockResolvePublishDependencies.mockReturnValue(okAsync(createChecksAnswer([], ['b', 'x'])));

            applyPublicationContentChanges([createItem('a', 'a2'), createItem('b', 'b2')]);

            await vi.waitFor(() => expect(rowChecks().inProgress).toEqual(['b']));
            const [params] = mockResolvePublishDependencies.mock.calls[0];
            expect(params.ids.map(String)).toEqual(['b']);
            expect(params.excludeChildrenIds.map(String)).toEqual(['b']);
            expect(rowChecks()).toEqual({ invalid: ['d0'], inProgress: ['b'], notPublishable: [] });
        });

        it('should ask for them when the permissions of the item changed', async () => {
            mockResolvePublishDependencies.mockReturnValue(okAsync(createChecksAnswer(['b'], ['b'])));

            applyPublicationPermissionChanges(toIds('b'));

            await vi.waitFor(() => expect(rowChecks().notPublishable).toEqual([]));
            expect(rowChecks()).toEqual({ invalid: ['d0', 'b'], inProgress: [], notPublishable: [] });
        });

        it('should ask nothing when what changed is ticked, a dependency or not listed', () => {
            applyPublicationContentChanges([createItem('a', 'a2'), createItem('d0'), createItem('x')]);
            applyPublicationPermissionChanges(toIds('a', 'd0', 'x'));

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();
        });

        it('should keep what was known when the server does not answer', async () => {
            const known = $publicationDialog.get().rowChecks;
            mockResolvePublishDependencies.mockReturnValue(errAsync(new Error('failed')));

            applyPublicationContentChanges([createItem('b', 'b2')]);

            await vi.waitFor(() => expect(mockResolvePublishDependencies).toHaveBeenCalledOnce());
            await Promise.resolve();
            expect($publicationDialog.get().rowChecks).toBe(known);
        });

        it('should leave the dialog alone when it was closed or opened again meanwhile', async () => {
            const known = $publicationDialog.get().rowChecks;
            mockSessionId.mockReturnValueOnce(1).mockReturnValue(2);

            applyPublicationContentChanges([createItem('b', 'b2')]);

            await vi.waitFor(() => expect(mockSessionId).toHaveBeenCalledTimes(2));
            expect($publicationDialog.get().rowChecks).toBe(known);
        });
    });

    describe('removePublicationContents', () => {
        it('should drop the main item that is gone and load again', () => {
            removePublicationContents(toIds('a'));

            expect(itemNames()).toEqual(['b']);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
            expect(mockClose).not.toHaveBeenCalled();
        });

        it('should forget whether the children of that item were left out', () => {
            $publicationDialog.setKey('excludeChildrenIds', toIds('a', 'b'));

            removePublicationContents(toIds('a'));

            expect(excludeChildrenIds()).toEqual(['b']);
        });

        it('should close the dialog when no main item is left', () => {
            removePublicationContents(toIds('a', 'b', 'd0'));

            expect(mockClose).toHaveBeenCalledOnce();
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should forget that the item that is gone was unticked', () => {
            $publicationDialog.setKey('excludedItemIds', toIds('a'));

            removePublicationContents(toIds('a'));

            expect($publicationDialog.get().excludedItemIds).toEqual([]);
            expect(mockClose).not.toHaveBeenCalled();
        });

        it('should close the dialog when no ticked main item is left', () => {
            $publicationDialog.setKey('excludedItemIds', toIds('a'));

            removePublicationContents(toIds('b'));

            expect(mockClose).toHaveBeenCalledOnce();
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should load again when a dependency is gone, loaded or not', () => {
            const { items } = $publicationDialog.get();

            removePublicationContents(toIds('d1'));

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should ignore the contents that are not listed', () => {
            removePublicationContents(toIds('x'));

            expect(itemNames()).toEqual(['a', 'b']);
            expect(mockLoadDebounced).not.toHaveBeenCalled();
            expect(mockClose).not.toHaveBeenCalled();
        });

        it('should do nothing while the dialog is closed', () => {
            $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE });

            removePublicationContents(toIds('a'));

            expect(mockClose).not.toHaveBeenCalled();
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });
    });

    describe('refreshPublicationItemsWithChangedDescendants', () => {
        it('should load again the main item with a content created or published under it, then resolve again', async () => {
            mockFetchContentSummaries.mockResolvedValue([createItem('b', 'b2')]);

            await refreshPublicationItemsWithChangedDescendants([createItem('x', 'x', '/b/x')]);

            expect(mockFetchContentSummaries.mock.calls[0][0].map(String)).toEqual(['b']);
            expect(itemNames()).toEqual(['a', 'b2']);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should count a content created deeper under a main item', async () => {
            await refreshPublicationItemsWithChangedDescendants([createItem('x', 'x', '/a/child/x')]);

            expect(mockFetchContentSummaries.mock.calls[0][0].map(String)).toEqual(['a']);
        });

        it('should ignore a content created elsewhere, even next to a main item with a similar path', async () => {
            await refreshPublicationItemsWithChangedDescendants([
                createItem('x', 'x', '/x'),
                createItem('y', 'y', '/ab'),
            ]);

            expect(mockFetchContentSummaries).not.toHaveBeenCalled();
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should still resolve again when the main item could not be loaded', async () => {
            const { items } = $publicationDialog.get();

            await refreshPublicationItemsWithChangedDescendants([createItem('x', 'x', '/a/x')]);

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).toHaveBeenCalledOnce();
        });

        it('should leave the dialog alone when it was closed or opened again meanwhile', async () => {
            const { items } = $publicationDialog.get();
            mockFetchContentSummaries.mockResolvedValue([createItem('a', 'a2')]);

            const refreshing = refreshPublicationItemsWithChangedDescendants([createItem('x', 'x', '/a/x')]);
            mockSessionId.mockReturnValue(2);
            await refreshing;

            expect($publicationDialog.get().items).toBe(items);
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });

        it('should take the main item but not resolve again when a submit started meanwhile', async () => {
            mockFetchContentSummaries.mockResolvedValue([createItem('b', 'b2')]);

            const refreshing = refreshPublicationItemsWithChangedDescendants([createItem('x', 'x', '/b/x')]);
            $publicationDialog.setKey('submitting', 'publish');
            await refreshing;

            expect(itemNames()).toEqual(['a', 'b2']);
            expect(mockLoadDebounced).not.toHaveBeenCalled();
        });
    });
});
