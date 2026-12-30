import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $config } from '../../../../shared/config/config.store';
import {
    $hasMorePublicationDependants,
    $publicationDialog,
    INITIAL_PUBLICATION_DIALOG_STATE,
} from '../publicationDialog.store';
import {
    cancelPublicationDialogLoad,
    loadMorePublicationDependants,
    loadMorePublicationDescendants,
    loadPublicationDialogData,
    loadPublicationDialogDataDebounced,
} from './load';

const { mockResolvePublishDependencies, mockFindIdsByParents, mockFetchContentSummaries, mockJoinMarkAsReadyTask } =
    vi.hoisted(() => ({
        mockJoinMarkAsReadyTask: vi.fn(),
        mockResolvePublishDependencies: vi.fn(),
        mockFindIdsByParents: vi.fn(),
        mockFetchContentSummaries: vi.fn(),
    }));

vi.mock('../../../../entities/content/api/publish.api', () => ({
    resolvePublishDependencies: mockResolvePublishDependencies,
    findIdsByParents: mockFindIdsByParents,
}));

vi.mock('../../../../entities/content', () => ({
    fetchContentSummaries: mockFetchContentSummaries,
}));

vi.mock('../../../shared/publication/markAsReadyTask', () => ({ joinMarkAsReadyTask: mockJoinMarkAsReadyTask }));

vi.mock('../../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: () => true },
}));

// Online when its id starts with "online".
vi.mock('../../../../shared/lib/cms/content/status', () => ({
    isOnline: (item: ContentSummary) => item.getId().startsWith('online'),
}));

const createItem = (id: string): ContentSummary =>
    ({ getId: () => id, getContentId: () => new ContentId(id) }) as unknown as ContentSummary;

const createIds = (count: number): ContentId[] => Array.from({ length: count }, (_, i) => new ContentId(`d${i}`));

const toItems = (ids: ContentId[]): ContentSummary[] => ids.map((id) => createItem(id.toString()));

type Resolved = {
    getDependants: () => ContentId[];
    getRequired: () => ContentId[];
    getInProgress: () => ContentId[];
    getInvalid: () => ContentId[];
    getNotPublishable: () => ContentId[];
    getPublishable: () => ContentId[];
    isSchedulable: () => boolean;
};

const createResolved = (
    dependantIds: ContentId[],
    requiredIds: ContentId[] = [],
    inProgressIds: ContentId[] = [],
    invalidIds: ContentId[] = [],
    notPublishableIds: ContentId[] = [],
): Resolved => ({
    getDependants: () => dependantIds,
    getRequired: () => requiredIds,
    getInProgress: () => inProgressIds,
    getInvalid: () => invalidIds,
    getNotPublishable: () => notPublishableIds,
    getPublishable: () => [],
    isSchedulable: () => false,
});

const mockResolved = (dependantIds: ContentId[], requiredIds: ContentId[] = []): void => {
    mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved(dependantIds, requiredIds)));
};

const hasId = (ids: ContentId[], id: ContentId): boolean => ids.some((other) => other.equals(id));

// Answers as the server does: an excluded dependency is left out, unless it is required.
const mockServer = (dependantIds: ContentId[], requiredIds: ContentId[] = []): void => {
    mockResolvePublishDependencies.mockImplementation(({ excludedIds = [] }: { excludedIds?: ContentId[] }) => {
        const reachedIds = dependantIds.filter((id) => !hasId(excludedIds, id) || hasId(requiredIds, id));
        return okAsync(createResolved(reachedIds, requiredIds));
    });
};

// Answers as the server does for a chain: `second` is only reached through `first`.
const mockChainServer = (first: ContentId, second: ContentId): void => {
    mockResolvePublishDependencies.mockImplementation(({ excludedIds = [] }: { excludedIds?: ContentId[] }) => {
        const reachedIds = hasId(excludedIds, first) ? [] : [first, second].filter((id) => !hasId(excludedIds, id));
        return okAsync(createResolved(reachedIds));
    });
};

const openWith = (...ids: string[]): void => {
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        open: true,
        items: ids.map(createItem),
    });
};

const exclude = (applied: ContentId[], staged: ContentId[] = applied): void => {
    $publicationDialog.setKey('appliedExcludedDependantIds', applied);
    $publicationDialog.setKey('excludedDependantIds', staged);
};

describe('publication dialog load commands', () => {
    beforeEach(() => {
        mockResolvePublishDependencies.mockReset();
        mockJoinMarkAsReadyTask.mockReset();
        mockFetchContentSummaries.mockReset();
        mockFetchContentSummaries.mockImplementation((ids: ContentId[]) => Promise.resolve(toItems(ids)));
        mockFindIdsByParents.mockReset();
        mockFindIdsByParents.mockReturnValue(okAsync(new Map()));
        $config.setKey('excludeDependencies', false);
        openWith('a');
    });

    afterEach(() => {
        cancelPublicationDialogLoad();
        vi.restoreAllMocks();
    });

    describe('loadPublicationDialogData', () => {
        it('should resolve the dependencies of the items, leaving out the children asked for', async () => {
            openWith('a', 'b');
            $publicationDialog.setKey('excludeChildrenIds', [new ContentId('b')]);
            mockResolved([]);

            await loadPublicationDialogData();

            const [params] = mockResolvePublishDependencies.mock.calls[0];
            expect(params.ids.map(String)).toEqual(['a', 'b']);
            expect(params.excludeChildrenIds.map(String)).toEqual(['b']);
        });

        it('should resolve the ticked items only, with the unticked ones as excluded', async () => {
            openWith('a', 'b', 'c');
            $publicationDialog.setKey('excludedItemIds', [new ContentId('b')]);
            $publicationDialog.setKey('excludeChildrenIds', [new ContentId('a'), new ContentId('b')]);
            mockResolved([]);

            await loadPublicationDialogData();

            const [first] = mockResolvePublishDependencies.mock.calls[0];
            const [second] = mockResolvePublishDependencies.mock.calls[1];
            expect(first.ids.map(String)).toEqual(['a', 'c']);
            expect(first.excludeChildrenIds.map(String)).toEqual(['a']);
            expect(first.excludedIds).toBeUndefined();
            expect(second.ids.map(String)).toEqual(['a', 'c']);
            expect(second.excludedIds.map(String)).toEqual(['b']);
        });

        it('should keep an unticked item out of the dependencies when no ticked one requires it', async () => {
            openWith('a', 'b');
            const [unticked, dependency] = [new ContentId('b'), new ContentId('d0')];
            $publicationDialog.setKey('excludedItemIds', [unticked]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(
                    okAsync({
                        ...createResolved([unticked, dependency]),
                        getPublishable: () => [new ContentId('a'), unticked, dependency],
                    }),
                )
                .mockReturnValueOnce(okAsync(createResolved([dependency])));

            await loadPublicationDialogData();

            const { dependantIds, publishableIds, excludedItemIds } = $publicationDialog.get();
            expect(dependantIds).toEqual([dependency]);
            expect(publishableIds.map(String)).toEqual(['a', 'd0']);
            expect(excludedItemIds).toEqual([unticked]);
        });

        it('should list an unticked item among the dependencies when a ticked one requires it', async () => {
            openWith('a', 'b');
            const unticked = new ContentId('b');
            $publicationDialog.setKey('excludedItemIds', [unticked]);
            mockResolved([unticked], [unticked]);

            await loadPublicationDialogData();

            const { dependantIds, requiredDependantIds, excludedItemIds } = $publicationDialog.get();
            expect(dependantIds).toEqual([unticked]);
            expect(requiredDependantIds).toEqual([unticked]);
            expect(excludedItemIds).toEqual([unticked]);
        });

        it('should resolve once when no dependency is excluded', async () => {
            mockResolved(createIds(2));

            await loadPublicationDialogData();

            expect(mockResolvePublishDependencies).toHaveBeenCalledOnce();
        });

        it('should resolve a second time with the applied exclusions, not the staged ones', async () => {
            const ids = createIds(3);
            exclude([ids[2]], [ids[1], ids[2]]);
            mockResolved(ids);

            await loadPublicationDialogData();

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
            const [first] = mockResolvePublishDependencies.mock.calls[0];
            const [second] = mockResolvePublishDependencies.mock.calls[1];
            expect(first.excludedIds).toBeUndefined();
            expect(second.excludedIds.map(String)).toEqual(['d2']);
        });

        it('should list every dependency and take the required ones from the second answer', async () => {
            const ids = createIds(3);
            exclude([ids[2]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync(createResolved(ids, [ids[0], ids[1]])))
                .mockReturnValueOnce(okAsync(createResolved([ids[0], ids[1]], [ids[0]])));

            await loadPublicationDialogData();

            const { dependantIds, requiredDependantIds, excludedDependantIds } = $publicationDialog.get();
            expect(dependantIds).toEqual(ids);
            expect(requiredDependantIds).toEqual([ids[0]]);
            expect(excludedDependantIds).toEqual([ids[2]]);
        });

        it('should hide a dependency the server no longer reaches, and keep the unticked one listed', async () => {
            const ids = createIds(3);
            exclude([ids[0]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync({ ...createResolved(ids), getPublishable: () => ids }))
                .mockReturnValueOnce(okAsync(createResolved([ids[2]])));

            await loadPublicationDialogData();

            const { dependantIds, dependants, publishableIds, appliedExcludedDependantIds } = $publicationDialog.get();
            expect(dependantIds).toEqual([ids[0], ids[2]]);
            expect(dependants.map((item) => item.getId())).toEqual(['d0', 'd2']);
            expect(publishableIds).toEqual([ids[0], ids[2]]);
            expect(appliedExcludedDependantIds).toEqual([ids[0]]);
        });

        it('should list a hidden dependency again once the server reaches it', async () => {
            const ids = createIds(2);
            exclude([ids[0]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync(createResolved(ids)))
                .mockReturnValueOnce(okAsync(createResolved([])));
            await loadPublicationDialogData();
            expect($publicationDialog.get().dependantIds).toEqual([ids[0]]);

            exclude([]);
            mockResolved(ids);
            await loadPublicationDialogData();

            expect($publicationDialog.get().dependantIds).toEqual(ids);
        });

        it('should drop the exclusions of dependencies that are gone or have become required', async () => {
            const ids = createIds(3);
            const gone = new ContentId('gone');
            exclude([ids[0], gone], [ids[0], ids[1], gone]);
            mockResolved(ids, [ids[0]]);

            await loadPublicationDialogData();

            const { excludedDependantIds, appliedExcludedDependantIds } = $publicationDialog.get();
            expect(excludedDependantIds).toEqual([ids[1]]);
            expect(appliedExcludedDependantIds).toEqual([]);
        });

        it('should show the excluded dependencies again once none is left applied', async () => {
            const ids = createIds(2);
            exclude([ids[0]]);
            $publicationDialog.setKey('showExcluded', false);
            mockResolved(ids, [ids[0]]);

            await loadPublicationDialogData();

            expect($publicationDialog.get().showExcluded).toBe(true);
        });

        it('should keep the excluded dependencies hidden while one is still applied', async () => {
            const ids = createIds(2);
            exclude([ids[0]]);
            $publicationDialog.setKey('showExcluded', false);
            mockResolved(ids);

            await loadPublicationDialogData();

            expect($publicationDialog.get().showExcluded).toBe(false);
        });

        it('should keep the list shown while it loads again', async () => {
            const ids = createIds(2);
            mockResolved(ids);
            await loadPublicationDialogData();

            const load = loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: true, dependantIds: ids });
            await load;
        });

        it('should mark the load as failed when the second resolve fails', async () => {
            const ids = createIds(2);
            exclude([ids[1]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync(createResolved(ids)))
                .mockReturnValueOnce(errAsync(new Error('boom')));

            await loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: true });
        });

        it('should store the dependency ids and their summaries in the resolved order', async () => {
            const ids = createIds(2);
            mockResolved(ids);
            mockFetchContentSummaries.mockResolvedValue(toItems([...ids].reverse()));

            await loadPublicationDialogData();

            const { dependants, dependantIds, dependantWindow, loading, failed } = $publicationDialog.get();
            expect(dependantIds).toEqual(ids);
            expect(dependants.map((item) => item.getId())).toEqual(['d0', 'd1']);
            expect(dependantWindow).toBe(2);
            expect(loading).toBe(false);
            expect(failed).toBe(false);
        });

        it('should store which dependencies are required', async () => {
            const ids = createIds(3);
            mockResolved(ids, [ids[1]]);

            await loadPublicationDialogData();

            expect($publicationDialog.get().requiredDependantIds).toEqual([ids[1]]);
        });

        it('should wait for a running task that marks the in progress items, and load again at its end', async () => {
            const ids = createIds(2);
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved(ids, [], [ids[0]])));
            mockJoinMarkAsReadyTask.mockReturnValue('task-1');

            await loadPublicationDialogData();

            expect(mockJoinMarkAsReadyTask.mock.calls[0][0]).toEqual([ids[0]]);
            expect($publicationDialog.get()).toMatchObject({
                loading: true,
                markingAsReady: true,
                markAsReadyTaskId: 'task-1',
            });

            mockResolvePublishDependencies.mockClear();
            mockJoinMarkAsReadyTask.mockReturnValue(undefined);
            mockJoinMarkAsReadyTask.mock.calls[0][1]();

            expect($publicationDialog.get().markingAsReady).toBe(false);
            expect(mockResolvePublishDependencies).toHaveBeenCalled();
        });

        it('should leave the dialog alone when the task ends after it was closed', async () => {
            mockResolved(createIds(1));
            mockJoinMarkAsReadyTask.mockReturnValue('task-1');
            await loadPublicationDialogData();
            $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE });
            mockResolvePublishDependencies.mockClear();

            mockJoinMarkAsReadyTask.mock.calls[0][1]();

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();
        });

        it('should store which items are in progress, from the answer for the applied selection', async () => {
            const ids = createIds(3);
            exclude([ids[2]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync(createResolved(ids, [], [ids[0], ids[2]])))
                .mockReturnValueOnce(okAsync(createResolved([ids[0], ids[1]], [], [ids[0]])));

            await loadPublicationDialogData();

            expect($publicationDialog.get().inProgressIds).toEqual([ids[0]]);
        });

        it('should store which items are invalid, and list an item that is also in progress as invalid only', async () => {
            const ids = createIds(3);
            mockResolvePublishDependencies.mockReturnValue(
                okAsync(createResolved(ids, [], [ids[0], ids[1]], [ids[1], ids[2]])),
            );

            await loadPublicationDialogData();

            const { invalidIds, inProgressIds } = $publicationDialog.get();
            expect(invalidIds).toEqual([ids[1], ids[2]]);
            expect(inProgressIds).toEqual([ids[0]]);
        });

        it('should store which items the user cannot publish', async () => {
            const ids = createIds(3);
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved(ids, [], [], [], [ids[1]])));

            await loadPublicationDialogData();

            expect($publicationDialog.get().notPublishableIds).toEqual([ids[1]]);
        });

        it('should store the checks of every row, from the answer without exclusions', async () => {
            const ids = createIds(3);
            exclude([ids[2]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync(createResolved(ids, [], [ids[0], ids[1]], [ids[1], ids[2]], [ids[2]])))
                .mockReturnValueOnce(okAsync(createResolved([ids[0], ids[1]], [], [ids[0]], [ids[1]])));

            await loadPublicationDialogData();

            const { rowChecks, invalidIds } = $publicationDialog.get();
            expect(rowChecks).toEqual({
                invalidIds: [ids[1], ids[2]],
                inProgressIds: [ids[0]],
                notPublishableIds: [ids[2]],
            });
            expect(invalidIds).toEqual([ids[1]]);
        });

        it('should keep the checks last known of an unticked item', async () => {
            const b = new ContentId('b');
            openWith('a', 'b');
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved([], [], [], [b], [b])));
            await loadPublicationDialogData();

            $publicationDialog.setKey('excludedItemIds', [b]);
            mockResolved([]);
            await loadPublicationDialogData();

            const { rowChecks, invalidIds } = $publicationDialog.get();
            expect(rowChecks).toEqual({ invalidIds: [b], inProgressIds: [], notPublishableIds: [b] });
            expect(invalidIds).toEqual([]);
        });

        it('should take the checks of an unticked item from the answer once a ticked one requires it', async () => {
            const b = new ContentId('b');
            openWith('a', 'b');
            $publicationDialog.setKey('excludedItemIds', [b]);
            $publicationDialog.setKey('rowChecks', { invalidIds: [b], inProgressIds: [], notPublishableIds: [] });
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved([b], [b], [b])));

            await loadPublicationDialogData();

            expect($publicationDialog.get().rowChecks).toEqual({
                invalidIds: [],
                inProgressIds: [b],
                notPublishableIds: [],
            });
        });

        it('should store which items have something to publish, from the answer without exclusions', async () => {
            const ids = createIds(3);
            exclude([ids[2]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync({ ...createResolved(ids), getPublishable: () => [ids[0], ids[2]] }))
                .mockReturnValueOnce(okAsync({ ...createResolved(ids), getPublishable: () => [ids[0]] }));

            await loadPublicationDialogData();

            expect($publicationDialog.get().publishableIds).toEqual([ids[0], ids[2]]);
        });

        it('should store whether a schedule can be set, from the answer for the applied selection', async () => {
            const ids = createIds(2);
            exclude([ids[1]]);
            mockResolvePublishDependencies
                .mockReturnValueOnce(okAsync({ ...createResolved(ids), isSchedulable: () => true }))
                .mockReturnValueOnce(okAsync({ ...createResolved([ids[0]]), isSchedulable: () => false }));

            await loadPublicationDialogData();

            expect($publicationDialog.get().schedulable).toBe(false);
        });

        it('should keep that a schedule can be set once the answer says so', async () => {
            mockResolvePublishDependencies.mockReturnValue(
                okAsync({ ...createResolved([]), isSchedulable: () => true }),
            );

            await loadPublicationDialogData();

            expect($publicationDialog.get().schedulable).toBe(true);
        });

        it('should report loading while the load runs', async () => {
            mockResolved([]);

            const load = loadPublicationDialogData();

            expect($publicationDialog.get().loading).toBe(true);
            await load;
            expect($publicationDialog.get().loading).toBe(false);
        });

        it('should report loaded from the first answer on, through the loads that follow', async () => {
            mockResolved([]);
            expect($publicationDialog.get().loaded).toBe(false);

            await loadPublicationDialogData();
            expect($publicationDialog.get().loaded).toBe(true);

            mockResolvePublishDependencies.mockReturnValue(errAsync(new Error('boom')));
            const load = loadPublicationDialogData();
            expect($publicationDialog.get().loaded).toBe(true);
            await load;
            expect($publicationDialog.get().loaded).toBe(true);
        });

        it('should not report loaded when the first load fails', async () => {
            mockResolvePublishDependencies.mockReturnValue(errAsync(new Error('boom')));

            await loadPublicationDialogData();

            expect($publicationDialog.get().loaded).toBe(false);
        });

        it('should not ask the server when there are no items', async () => {
            openWith();

            await loadPublicationDialogData();

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();
            expect($publicationDialog.get().loading).toBe(false);
        });

        it('should mark the load as failed when the dependencies cannot be resolved', async () => {
            mockResolvePublishDependencies.mockReturnValue(errAsync(new Error('boom')));

            await loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: true, dependants: [] });
        });

        it('should mark the load as failed when resolving throws', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => undefined);
            mockResolvePublishDependencies.mockImplementation(() => {
                throw new Error('boom');
            });

            await loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: true });
        });

        it('should mark the load as failed when the summaries cannot be loaded', async () => {
            mockResolved(createIds(2));
            mockFetchContentSummaries.mockResolvedValue([]);

            await loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: true, dependants: [] });
        });

        it('should clear the failure when loading again', async () => {
            mockResolvePublishDependencies.mockReturnValueOnce(errAsync(new Error('boom')));
            await loadPublicationDialogData();
            const ids = createIds(2);
            mockResolved(ids);

            const load = loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: true, failed: false });
            await load;
            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: false, dependantIds: ids });
        });

        it('should ignore the answer of a cancelled load', async () => {
            let answer: (value: Resolved) => void = () => undefined;
            const pending = new Promise<Resolved>((resolve) => (answer = resolve));
            mockResolvePublishDependencies.mockReturnValue(ResultAsync.fromSafePromise(pending));

            const load = loadPublicationDialogData();
            cancelPublicationDialogLoad();
            answer(createResolved(createIds(2)));
            await load;

            expect($publicationDialog.get().dependantIds).toEqual([]);
            expect(mockFetchContentSummaries).not.toHaveBeenCalled();
        });
    });

    describe('loadPublicationDialogData with dependencies excluded by default', () => {
        const [d0, d1, d2] = createIds(3);

        const excluded = (): { applied: ContentId[]; staged: ContentId[] } => {
            const { appliedExcludedDependantIds, excludedDependantIds } = $publicationDialog.get();
            return { applied: appliedExcludedDependantIds, staged: excludedDependantIds };
        };

        beforeEach(() => {
            $config.setKey('excludeDependencies', true);
        });

        it('should exclude every dependency on the first load, and still list them', async () => {
            mockServer([d0, d1]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d0, d1], staged: [d0, d1] });
            expect($publicationDialog.get().dependantIds).toEqual([d0, d1]);
            expect(mockResolvePublishDependencies).toHaveBeenLastCalledWith(
                expect.objectContaining({ excludedIds: [d0, d1] }),
            );
        });

        it('should leave a required dependency ticked', async () => {
            mockServer([d0, d1], [d0]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d1], staged: [d1] });
            expect($publicationDialog.get().requiredDependantIds).toEqual([d0]);
        });

        it('should leave the children of the items ticked', async () => {
            mockServer([d0, d1]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0]]])));

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d1], staged: [d1] });
        });

        it('should not list an unticked item as a dependency excluded by default', async () => {
            openWith('a', 'b');
            const unticked = new ContentId('b');
            $publicationDialog.setKey('excludedItemIds', [unticked]);
            mockServer([unticked, d0]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d0], staged: [d0] });
            expect($publicationDialog.get().dependantIds).toEqual([d0]);
        });

        it('should ask for the children of the items that bring theirs along only', async () => {
            openWith('a', 'b');
            $publicationDialog.setKey('excludeChildrenIds', [new ContentId('a')]);
            mockServer([d0]);

            await loadPublicationDialogData();

            expect(mockFindIdsByParents).toHaveBeenCalledExactlyOnceWith([new ContentId('b')]);
        });

        it('should keep what the user ticked when loading again', async () => {
            mockServer([d0, d1]);
            await loadPublicationDialogData();
            exclude([d1]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d1], staged: [d1] });
        });

        it('should exclude a dependency that shows up later, and nothing else', async () => {
            mockServer([d0, d1]);
            await loadPublicationDialogData();
            exclude([]);
            mockServer([d0, d1, d2]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d2], staged: [d2] });
        });

        it('should list a hidden dependency ticked again once the one that needs it is ticked', async () => {
            mockChainServer(d0, d1);
            await loadPublicationDialogData();
            exclude([]);
            await loadPublicationDialogData();
            exclude([d0]);
            await loadPublicationDialogData();
            expect($publicationDialog.get()).toMatchObject({ dependantIds: [d0], hiddenDependantIds: [d1] });
            exclude([]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [], staged: [] });
            expect($publicationDialog.get()).toMatchObject({ dependantIds: [d0, d1], hiddenDependantIds: [] });
        });

        it('should exclude a hidden dependency that was gone from the server and shows up again', async () => {
            mockChainServer(d0, d1);
            await loadPublicationDialogData();
            exclude([d0]);
            await loadPublicationDialogData();
            mockServer([d0]);
            await loadPublicationDialogData();
            exclude([]);
            mockChainServer(d0, d1);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d1], staged: [d1] });
        });

        describe('with the children of an item to tick', () => {
            const item = new ContentId('a');

            // Two children and one that is not, all listed and unticked.
            beforeEach(async () => {
                mockServer([d0, d1, d2]);
                await loadPublicationDialogData();
                mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0, d1]]])));
            });

            it('should tick every child, on screen and in the applied selection', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);

                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d2], staged: [d2] });
                expect($publicationDialog.get().childrenToTickRootIds).toEqual([]);
                expect(mockResolvePublishDependencies).toHaveBeenLastCalledWith(
                    expect.objectContaining({ excludedIds: [d2] }),
                );
            });

            it('should leave them as they are without being asked to', async () => {
                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d0, d1, d2], staged: [d0, d1, d2] });
            });

            it('should tick them once: a child unticked afterwards stays so', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);
                await loadPublicationDialogData();
                exclude([d1, d2]);

                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d1, d2], staged: [d1, d2] });
            });

            it('should tick them with the next load when the children cannot be told', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);
                mockFindIdsByParents.mockReturnValueOnce(errAsync(new Error('boom')));
                await loadPublicationDialogData();
                expect(excluded()).toEqual({ applied: [d0, d1, d2], staged: [d0, d1, d2] });

                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d2], staged: [d2] });
            });

            it('should tick them with the next load when this one is overtaken', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);
                const overtaken = loadPublicationDialogData();

                await loadPublicationDialogData();
                await overtaken;

                expect(excluded()).toEqual({ applied: [d2], staged: [d2] });
            });

            it('should tick nothing when the item no longer brings its children along', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);
                mockFindIdsByParents.mockReturnValue(okAsync(new Map()));
                await loadPublicationDialogData();
                mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0, d1]]])));

                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d0, d1, d2], staged: [d0, d1, d2] });
            });

            it('should still tick them after a load was cancelled', async () => {
                $publicationDialog.setKey('childrenToTickRootIds', [item]);
                cancelPublicationDialogLoad();

                await loadPublicationDialogData();

                expect(excluded()).toEqual({ applied: [d2], staged: [d2] });
            });
        });

        it('should keep a selection that is not applied yet, adding the new exclusions to it', async () => {
            mockServer([d0, d1]);
            await loadPublicationDialogData();
            exclude([d0, d1], [d1]);
            mockServer([d0, d1, d2]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [d0, d1, d2], staged: [d1, d2] });
        });

        it('should mark the load as failed when the children cannot be told', async () => {
            mockServer([d0]);
            mockFindIdsByParents.mockReturnValue(errAsync(new Error('boom')));

            await loadPublicationDialogData();

            expect($publicationDialog.get()).toMatchObject({ loading: false, failed: true });
        });

        it('should exclude nothing, nor ask for the children, with the setting off', async () => {
            $config.setKey('excludeDependencies', false);
            mockServer([d0, d1]);

            await loadPublicationDialogData();

            expect(excluded()).toEqual({ applied: [], staged: [] });
            expect(mockFindIdsByParents).not.toHaveBeenCalled();
        });
    });

    describe('loadPublicationDialogDataDebounced', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            mockResolved([]);
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should load once after the calls stop', () => {
            loadPublicationDialogDataDebounced();
            vi.advanceTimersByTime(60);
            loadPublicationDialogDataDebounced();
            vi.advanceTimersByTime(60);

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();

            vi.advanceTimersByTime(40);

            expect(mockResolvePublishDependencies).toHaveBeenCalledOnce();
        });

        it('should not load when the load is cancelled meanwhile', () => {
            loadPublicationDialogDataDebounced();
            cancelPublicationDialogLoad();
            vi.advanceTimersByTime(200);

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();
        });

        it('should not load again when a direct load ran meanwhile', () => {
            loadPublicationDialogDataDebounced();
            void loadPublicationDialogData();
            vi.advanceTimersByTime(200);

            expect(mockResolvePublishDependencies).toHaveBeenCalledOnce();
        });

        it('should not load while the items are marked as ready', () => {
            $publicationDialog.setKey('markingAsReady', true);

            loadPublicationDialogDataDebounced();
            vi.advanceTimersByTime(200);

            expect(mockResolvePublishDependencies).not.toHaveBeenCalled();
        });
    });

    describe('loadMorePublicationDependants', () => {
        it('should load one window first and the rest on demand', async () => {
            const ids = createIds(40);
            mockResolved(ids);

            await loadPublicationDialogData();

            expect($publicationDialog.get().dependants).toHaveLength(36);
            expect($hasMorePublicationDependants.get()).toBe(true);

            await loadMorePublicationDependants();

            expect($publicationDialog.get().dependants).toHaveLength(40);
            expect($hasMorePublicationDependants.get()).toBe(false);
        });

        it('should do nothing when everything is loaded', async () => {
            mockResolved(createIds(2));
            await loadPublicationDialogData();
            mockFetchContentSummaries.mockClear();

            await loadMorePublicationDependants();

            expect(mockFetchContentSummaries).not.toHaveBeenCalled();
        });
    });

    describe('with "Publish tree"', () => {
        const [d0, d1, d2] = createIds(3);
        const ids = (key: 'dependantIds' | 'descendantIds'): string[] =>
            $publicationDialog.get()[key].map((id) => id.toString());

        beforeEach(() => {
            $publicationDialog.setKey('tree', true);
        });

        it('should list the descendants of an item under it and the rest among the dependencies', async () => {
            mockResolved([d0, d1, d2]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0, d2]]])));

            await loadPublicationDialogData();

            const state = $publicationDialog.get();
            expect(ids('descendantIds')).toEqual(['d0', 'd2']);
            expect(ids('dependantIds')).toEqual(['d1']);
            expect(state.descendantIdsByRoot.get('a')?.map(String)).toEqual(['d0', 'd2']);
            expect(state.descendants.map((item) => item.getId())).toEqual(['d0', 'd2']);
            expect(state.dependants.map((item) => item.getId())).toEqual(['d1']);
            expect(state.descendantWindow).toBe(2);
            expect(state.dependantWindow).toBe(1);
        });

        it('should not check an online item, which has no row, when it has nothing to publish', async () => {
            const online = new ContentId('online');
            openWith('online');
            $publicationDialog.setKey('tree', true);
            mockResolvePublishDependencies.mockReturnValue(
                okAsync(createResolved([d0, d1], [], [online, d0], [online, d1], [online, d0])),
            );

            await loadPublicationDialogData();

            const { inProgressIds, invalidIds, notPublishableIds } = $publicationDialog.get();
            expect(inProgressIds.map(String)).toEqual(['d0']);
            expect(invalidIds.map(String)).toEqual(['d1']);
            expect(notPublishableIds.map(String)).toEqual(['d0']);
        });

        it('should check an online item that has something to publish after all', async () => {
            const online = new ContentId('online');
            openWith('online');
            $publicationDialog.setKey('tree', true);
            mockResolvePublishDependencies.mockReturnValue(
                okAsync({ ...createResolved([], [], [], [], [online]), getPublishable: () => [online] }),
            );

            await loadPublicationDialogData();

            expect($publicationDialog.get().notPublishableIds.map(String)).toEqual(['online']);
        });

        it('should check an online item without "Publish tree": it has a row', async () => {
            const online = new ContentId('online');
            openWith('online');
            $publicationDialog.setKey('tree', false);
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved([], [], [], [], [online])));

            await loadPublicationDialogData();

            expect($publicationDialog.get().notPublishableIds.map(String)).toEqual(['online']);
        });

        it('should ask for the descendants of the ticked items only', async () => {
            openWith('a', 'b');
            $publicationDialog.setKey('tree', true);
            $publicationDialog.setKey('excludedItemIds', [new ContentId('b')]);
            mockResolved([d0]);

            await loadPublicationDialogData();

            expect(mockFindIdsByParents).toHaveBeenCalledExactlyOnceWith([new ContentId('a')]);
        });

        it('should keep an unticked item that is required among the dependencies', async () => {
            openWith('a', 'b');
            const unticked = new ContentId('b');
            $publicationDialog.setKey('tree', true);
            $publicationDialog.setKey('excludedItemIds', [unticked]);
            mockResolved([unticked, d0], [unticked]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [unticked, d0]]])));

            await loadPublicationDialogData();

            expect(ids('descendantIds')).toEqual(['d0']);
            expect(ids('dependantIds')).toEqual(['b']);
        });

        it('should keep the descendants among the dependencies without "Publish tree"', async () => {
            $publicationDialog.setKey('tree', false);
            mockResolved([d0, d1]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0]]])));

            await loadPublicationDialogData();

            expect(ids('descendantIds')).toEqual([]);
            expect(ids('dependantIds')).toEqual(['d0', 'd1']);
            expect(mockFindIdsByParents).not.toHaveBeenCalled();
        });

        it('should keep the exclusion of a descendant', async () => {
            mockServer([d0, d1]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0]]])));
            exclude([d0]);

            await loadPublicationDialogData();

            const state = $publicationDialog.get();
            expect(state.appliedExcludedDependantIds).toEqual([d0]);
            expect(ids('descendantIds')).toEqual(['d0']);
        });

        it('should show the excluded again when only descendants are left excluded', async () => {
            mockServer([d0, d1]);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d0]]])));
            exclude([d0]);
            $publicationDialog.setKey('showExcluded', false);

            await loadPublicationDialogData();

            expect($publicationDialog.get().showExcluded).toBe(true);
        });

        it('should fail the load when the descendants cannot be found', async () => {
            mockResolved([d0]);
            mockFindIdsByParents.mockReturnValue(errAsync(new Error('boom')));

            await loadPublicationDialogData();

            expect($publicationDialog.get().failed).toBe(true);
        });

        it('should list the descendants failing the check of a filter before the dependencies', async () => {
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved([d0, d1, d2], [], [d0, d2])));
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', [d2]]])));
            $publicationDialog.setKey('checkFilter', 'inProgress');

            await loadPublicationDialogData();

            expect($publicationDialog.get().filtered.map((item) => item.getId())).toEqual(['d2', 'd0']);
        });

        it('should load the next window of descendants', async () => {
            const all = createIds(40);
            mockResolved(all);
            mockFindIdsByParents.mockReturnValue(okAsync(new Map([['a', all]])));
            await loadPublicationDialogData();
            expect($publicationDialog.get().descendantWindow).toBe(36);

            await loadMorePublicationDescendants();

            const state = $publicationDialog.get();
            expect(state.descendantWindow).toBe(40);
            expect(state.descendants).toHaveLength(40);
            expect(state.dependants).toHaveLength(0);
        });
    });

    describe('with a filter', () => {
        const ids = createIds(40);
        const filteredIds = (): string[] => $publicationDialog.get().filtered.map((item) => item.getId());

        // Every dependency but the first two is in progress.
        beforeEach(() => {
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved(ids, [], ids.slice(2))));
            $publicationDialog.setKey('checkFilter', 'inProgress');
        });

        it('should keep it and load the first window of what it lists', async () => {
            await loadPublicationDialogData();

            const state = $publicationDialog.get();
            expect(state.checkFilter).toBe('inProgress');
            expect(state.filteredWindow).toBe(36);
            expect(filteredIds()).toEqual(ids.slice(2, 38).map(String));
            expect($hasMorePublicationDependants.get()).toBe(true);
        });

        it('should load the next window of what it lists, and leave the other lists', async () => {
            await loadPublicationDialogData();

            await loadMorePublicationDependants();

            const state = $publicationDialog.get();
            expect(filteredIds()).toEqual(ids.slice(2).map(String));
            expect(state.dependants).toHaveLength(36);
            expect($hasMorePublicationDependants.get()).toBe(false);
        });

        it('should load nothing for it without a filter', async () => {
            $publicationDialog.setKey('checkFilter', undefined);

            await loadPublicationDialogData();

            expect($publicationDialog.get().filtered).toEqual([]);
            expect(mockFetchContentSummaries).toHaveBeenCalledTimes(1);
        });

        it('should drop it when nothing fails its check any more', async () => {
            $publicationDialog.set({ ...$publicationDialog.get(), filtered: toItems([ids[2]]), filteredWindow: 1 });
            mockResolved(ids);

            await loadPublicationDialogData();

            const state = $publicationDialog.get();
            expect(state.checkFilter).toBeUndefined();
            expect(state.filtered).toEqual([]);
            expect(state.filteredWindow).toBe(0);
        });

        it('should drop it when its check counts nothing for a user who can only request', async () => {
            const notPublishableIds = [new ContentId('a'), ids[0]];
            mockResolvePublishDependencies.mockReturnValue(okAsync(createResolved(ids, [], [], [], notPublishableIds)));
            $publicationDialog.setKey('checkFilter', 'notPublishable');

            await loadPublicationDialogData();

            expect($publicationDialog.get().checkFilter).toBeUndefined();
        });

        it('should fail the load when what it lists cannot be loaded', async () => {
            mockFetchContentSummaries.mockImplementation((asked: ContentId[]) =>
                Promise.resolve(asked[0].equals(ids[0]) ? toItems(asked) : []),
            );

            await loadPublicationDialogData();

            expect($publicationDialog.get().failed).toBe(true);
        });
    });
});
