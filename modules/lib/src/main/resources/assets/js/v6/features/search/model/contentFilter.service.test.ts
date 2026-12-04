import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { Branch } from '../../../shared/lib/cms/content/Branch';
import type { ContentFilterInput } from './contentFilterQuery';

type Deferred = {
    input: ContentFilterInput;
    branch: Branch;
    resolve: (hits: number, names?: string[]) => void;
    reject: (error: Error) => void;
};

type ContentListener = (items: unknown[]) => void;

const mocks = vi.hoisted(() => ({
    requests: [] as Deferred[],
    naming: [] as { resolve: () => void }[],
    holdNaming: false,
    deleted: [] as ContentListener[],
    updated: [] as ContentListener[],
    permissionsUpdated: [] as ContentListener[],
    projectChanged: [] as (() => void)[],
    contentChanged: [] as (() => void)[],
    hasProject: true,
    back: vi.fn(),
    handleError: vi.fn(),
    exportResults: vi.fn(),
}));

vi.mock('../api/contentFilterAggregations.api', async () => {
    const { ResultAsync } = await import('neverthrow');
    return {
        fetchContentFilterAggregations: (input: ContentFilterInput, branch: Branch) =>
            ResultAsync.fromPromise(
                new Promise((resolve, reject) => {
                    mocks.requests.push({
                        input,
                        branch,
                        resolve: (hits, names = []) =>
                            resolve({ totalHits: hits, aggregations: names.map((name) => ({ name, buckets: [] })) }),
                        reject,
                    });
                }),
                (error) => error,
            ),
    };
});

vi.mock('./contentFilterNames', async () => {
    const { ResultAsync, okAsync } = await import('neverthrow');

    return {
        nameContentFilterBuckets: (aggregations: unknown[]) => {
            if (!mocks.holdNaming) return okAsync(aggregations);

            return ResultAsync.fromPromise(
                new Promise((resolve) => {
                    mocks.naming.push({ resolve: () => resolve(aggregations) });
                }),
                (error) => error,
            );
        },
    };
});

vi.mock('./contentFilterExport', () => ({ exportContentFilterResults: mocks.exportResults }));

vi.mock('../../../../app/Router', () => ({ Router: { get: () => ({ back: mocks.back }) } }));

vi.mock('../../../../app/event/ContentServerEventsHandler', () => ({
    ContentServerEventsHandler: {
        getInstance: () => ({
            onContentCreated: (listener: () => void) => mocks.contentChanged.push(listener),
            onContentRenamed: vi.fn(),
            onContentPublished: vi.fn(),
            onContentUnpublished: vi.fn(),
            onContentDuplicated: vi.fn(),
            onContentMoved: vi.fn(),
            unContentCreated: vi.fn(),
            unContentRenamed: vi.fn(),
            unContentPublished: vi.fn(),
            unContentUnpublished: vi.fn(),
            unContentDuplicated: vi.fn(),
            unContentMoved: vi.fn(),
            onContentDeleted: (listener: ContentListener) => mocks.deleted.push(listener),
            onContentUpdated: (listener: ContentListener) => mocks.updated.push(listener),
            onContentPermissionsUpdated: (listener: ContentListener) => mocks.permissionsUpdated.push(listener),
            unContentDeleted: vi.fn(),
            unContentUpdated: vi.fn(),
            unContentPermissionsUpdated: vi.fn(),
        }),
    },
}));

vi.mock('../../../../app/content/ContentSummaryAndCompareStatus', () => ({
    ContentSummaryAndCompareStatus: {
        isInArray: (id: { toString(): string }, items: { id: string }[]) =>
            items.some((item) => item.id === id.toString()),
    },
}));

vi.mock('../../../entities/project/activeProject.store', () => ({
    isProjectInitialized: () => mocks.hasProject,
    onActiveProjectChanged: (listener: () => void) => {
        mocks.projectChanged.push(listener);
        return () => undefined;
    },
}));

vi.mock('../../../shared/notifications', () => ({ handleError: mocks.handleError }));

import {
    cancelContentFilterDependency,
    cancelContentFilterDependencyRequest,
    clearContentFilterDependencyRequest,
    exportContentFilterSearch,
    getContentFilterDependencyRequestId,
    getContentFilterTargetBranch,
    onContentFilterDependencyRemoved,
    onContentFilterSearch,
    setContentFilterDependencyItem,
    setContentFilterTargetBranch,
    start,
    stop,
} from './contentFilter.service';
import {
    $contentFilterAggregations,
    $contentFilterDependency,
    $contentFilterHits,
    $contentFilterState,
    $isContentFilterOpen,
    resetContentFilter,
    setContentFilterAggregations,
    setContentFilterDependency,
    setContentFilterHits,
    setContentFilterOpen,
    setContentFilterValue,
    setDependencySearchPending,
} from './contentFilter.store';

const SEARCH_DELAY_MS = 300;

const settle = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(0);
};

const waitForSearch = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
};

const createItem = (id: string): ContentSummary =>
    ({
        getId: () => id,
        getContentId: () => ({ toString: () => id }),
    }) as unknown as ContentSummary;

const lastRequest = (): Deferred => mocks.requests[mocks.requests.length - 1];

const REFRESH_DELAY_MS = 1000;

const fireContentChanged = (): void => mocks.contentChanged.forEach((listener) => listener());

/** A content change followed by the wait after which an open panel loads its sections again. */
const refreshAfterContentChange = async (): Promise<void> => {
    fireContentChanged();
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
};

const emit = (listeners: ContentListener[], items: unknown[]): void => listeners.forEach((listener) => listener(items));

describe('contentFilter.service', () => {
    const search = vi.fn();
    const dependencyRemoved = vi.fn();
    let firstRequestId = 0;

    /** Starts the service with the sections loaded and the panel shown. */
    const startMounted = async (): Promise<void> => {
        start();
        mocks.requests[0].resolve(0);
        await settle();
        setContentFilterOpen(true);
        onContentFilterSearch(search);
        onContentFilterDependencyRemoved(dependencyRemoved);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        firstRequestId = getContentFilterDependencyRequestId();
        mocks.requests = [];
        mocks.naming = [];
        mocks.holdNaming = false;
        mocks.deleted = [];
        mocks.updated = [];
        mocks.permissionsUpdated = [];
        mocks.projectChanged = [];
        mocks.contentChanged = [];
        mocks.hasProject = true;
        mocks.back.mockClear();
        mocks.handleError.mockClear();
        mocks.exportResults.mockClear();
        search.mockClear();
        dependencyRemoved.mockClear();
    });

    afterEach(() => {
        stop();
        resetContentFilter();
        setContentFilterDependency(undefined);
        setContentFilterHits(0);
        setContentFilterAggregations([]);
        setDependencySearchPending(false);
        setContentFilterOpen(false);
        vi.useRealTimers();
    });

    it('loads the sections once on start, in their display order', async () => {
        start();
        start();

        expect(mocks.requests).toHaveLength(1);
        expect(mocks.requests[0].input).toEqual({ text: '', selection: [], dependency: undefined });
        expect(mocks.requests[0].branch).toBe(Branch.DRAFT);

        mocks.requests[0].resolve(7, ['lang', 'owner', 'contentTypes']);
        await settle();

        expect($contentFilterHits.get()).toBe(7);
        expect($contentFilterAggregations.get().map((aggregation) => aggregation.name)).toEqual([
            'contentTypes',
            'owner',
            'lang',
        ]);
    });

    it('searches 300 ms after the last filter change and reports the query', async () => {
        await startMounted();

        setContentFilterValue('fo');
        await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS - 1);
        setContentFilterValue('foo');
        await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS - 1);

        expect(mocks.requests).toHaveLength(1);

        await vi.advanceTimersByTimeAsync(1);

        expect(mocks.requests).toHaveLength(2);
        expect(lastRequest().input.text).toBe('foo');

        lastRequest().resolve(2);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ contentTypeNames: [], mustBeReferencedById: null, queryFilters: [] }),
            firstRequestId,
        );
        expect(search.mock.calls[0][0]).not.toHaveProperty('aggregationQueries');
    });

    it('does not search before the filter panel was shown', async () => {
        start();
        mocks.requests[0].resolve(0);
        await settle();

        setContentFilterValue('foo');
        await waitForSearch();

        expect(mocks.requests).toHaveLength(1);
    });

    it('reports no query and returns to the draft branch when the filter is cleared', async () => {
        await startMounted();
        setContentFilterValue('foo');
        await waitForSearch();
        lastRequest().resolve(1);
        await settle();
        search.mockClear();
        setContentFilterTargetBranch(Branch.MASTER);

        resetContentFilter();
        await waitForSearch();

        expect(getContentFilterTargetBranch()).toBe(Branch.DRAFT);
        expect(lastRequest().branch).toBe(Branch.DRAFT);

        lastRequest().resolve(5);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(undefined, firstRequestId);
    });

    it('ignores the response of an older request', async () => {
        await startMounted();
        setContentFilterValue('a');
        await waitForSearch();
        setContentFilterValue('ab');
        await waitForSearch();
        const [, older, newer] = mocks.requests;

        newer.resolve(5, ['owner']);
        await settle();
        older.resolve(2, ['lang']);
        await settle();

        expect($contentFilterHits.get()).toBe(5);
        expect($contentFilterAggregations.get().map((aggregation) => aggregation.name)).toEqual(['owner']);
        expect(search).toHaveBeenCalledOnce();
    });

    it('ignores bucket names resolved for an older response', async () => {
        await startMounted();
        mocks.holdNaming = true;
        setContentFilterValue('a');
        await waitForSearch();
        lastRequest().resolve(2, ['lang']);
        await settle();
        setContentFilterValue('ab');
        await waitForSearch();
        lastRequest().resolve(5, ['owner']);
        await settle();
        const [olderNaming, newerNaming] = mocks.naming;

        newerNaming.resolve();
        await settle();
        olderNaming.resolve();
        await settle();

        expect($contentFilterAggregations.get().map((aggregation) => aggregation.name)).toEqual(['owner']);
    });

    it('searches the dependencies of an item', async () => {
        await startMounted();

        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();

        expect(getContentFilterDependencyRequestId()).toBe(firstRequestId + 1);
        expect(lastRequest().input.dependency).toEqual({ isInbound: true, dependencyId: 'dep-1' });

        lastRequest().resolve(3);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ mustBeReferencedById: null }),
            firstRequestId + 1,
        );
    });

    it('limits the dependencies to a content type when one is given', async () => {
        await startMounted();

        setContentFilterDependencyItem(createItem('dep-1'), false, 'app:article');
        await waitForSearch();
        lastRequest().resolve(3);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ contentTypeNames: ['app:article'], mustBeReferencedById: 'dep-1' }),
            firstRequestId + 1,
        );
    });

    it('queries the target branch for the dependencies', async () => {
        await startMounted();
        setContentFilterTargetBranch(Branch.MASTER);

        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();

        expect(lastRequest().branch).toBe(Branch.MASTER);
    });

    it('reports the query the response belongs to when the filter changed meanwhile', async () => {
        await startMounted();
        setContentFilterValue('first');
        await waitForSearch();
        const request = lastRequest();

        setContentFilterValue('second');
        request.resolve(3);
        await settle();

        expect(search).toHaveBeenCalledOnce();
        expect(JSON.stringify(search.mock.calls[0][0])).toContain('first');
        expect(JSON.stringify(search.mock.calls[0][0])).not.toContain('second');

        exportContentFilterSearch();

        expect(mocks.exportResults).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ text: 'first' }));
    });

    it('reports a failed request once', async () => {
        await startMounted();
        setContentFilterValue('foo');
        await waitForSearch();
        const failure = new Error('Query failed');

        lastRequest().reject(failure);
        await settle();

        expect(mocks.handleError).toHaveBeenCalledExactlyOnceWith(failure);
        expect(search).not.toHaveBeenCalled();
    });

    it('still reports the dependency query when a later refresh completes first', async () => {
        await startMounted();
        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();
        const searchRequest = lastRequest();
        await refreshAfterContentChange();
        const refreshRequest = lastRequest();

        refreshRequest.resolve(2);
        await settle();
        searchRequest.resolve(2);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(expect.anything(), firstRequestId + 1);
    });

    it('does not report a query after its dependency request is cleared', async () => {
        await startMounted();
        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();

        clearContentFilterDependencyRequest();
        lastRequest().resolve(3);
        await settle();

        expect(getContentFilterDependencyRequestId()).toBe(firstRequestId + 2);
        expect($contentFilterDependency.get()).toBeUndefined();
        expect(search).not.toHaveBeenCalled();
    });

    it('reports no query when a pending dependency search fails', async () => {
        await startMounted();
        setDependencySearchPending(true);
        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();
        const failure = new Error('Aggregation failed');

        lastRequest().reject(failure);
        await settle();

        expect(search).toHaveBeenCalledExactlyOnceWith(undefined, firstRequestId + 1);
        expect(mocks.handleError).toHaveBeenCalledExactlyOnceWith(failure);
    });

    it('waits for the panel to be shown when a dependency search is pending', async () => {
        start();
        mocks.requests[0].resolve(0);
        await settle();
        setDependencySearchPending(true);

        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();

        expect(mocks.requests).toHaveLength(1);

        setContentFilterOpen(true);

        expect(mocks.requests).toHaveLength(2);
    });

    it('skips a pending dependency search that was canceled before the panel was shown', async () => {
        start();
        mocks.requests[0].resolve(0);
        await settle();
        setDependencySearchPending(true);
        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();

        clearContentFilterDependencyRequest();
        setContentFilterOpen(true);

        expect(mocks.requests).toHaveLength(1);
    });

    it('resets the branch, the filter and the request when a dependency request is canceled', () => {
        start();
        setContentFilterTargetBranch(Branch.MASTER);
        setContentFilterDependencyItem(createItem('dep-1'), true);
        setContentFilterValue('pending dependency');

        cancelContentFilterDependencyRequest();

        expect(getContentFilterDependencyRequestId()).toBe(firstRequestId + 2);
        expect(getContentFilterTargetBranch()).toBe(Branch.DRAFT);
        expect($contentFilterState.get().value).toBe('');
        expect($contentFilterDependency.get()).toBeUndefined();
    });

    it('removes the dependency on request, goes back and shows the unfiltered tree', async () => {
        await startMounted();
        setContentFilterDependencyItem(createItem('dep-1'), true);
        await waitForSearch();
        lastRequest().resolve(3);
        await settle();
        search.mockClear();

        cancelContentFilterDependency();

        expect($contentFilterDependency.get()).toBeUndefined();
        expect(dependencyRemoved).toHaveBeenCalledOnce();
        expect(mocks.back).toHaveBeenCalledOnce();

        mocks.requests.slice(-2).forEach((request) => request.resolve(9));
        await settle();

        expect(search).toHaveBeenLastCalledWith(undefined, undefined);
    });

    it('removes the dependency when its content is deleted or the project changes', async () => {
        await startMounted();
        setContentFilterDependencyItem(createItem('dep-1'), true);

        emit(mocks.deleted, [{ getContentId: () => ({ toString: () => 'other' }) }]);

        expect($contentFilterDependency.get()).toBeDefined();

        emit(mocks.deleted, [{ getContentId: () => ({ toString: () => 'dep-1' }) }]);

        expect($contentFilterDependency.get()).toBeUndefined();
        expect(mocks.back).toHaveBeenCalledOnce();

        setContentFilterDependencyItem(createItem('dep-2'), false);
        mocks.projectChanged[0]();

        expect($contentFilterDependency.get()).toBeUndefined();
        expect(dependencyRemoved).toHaveBeenCalledTimes(2);
    });

    it('searches again when the dependency content or its permissions change', async () => {
        await startMounted();
        setContentFilterDependencyItem(createItem('dep-1'), true);
        const requestsBefore = mocks.requests.length;

        emit(mocks.updated, [{ id: 'other' }]);
        emit(mocks.permissionsUpdated, [{ toString: () => 'other' }]);

        expect(mocks.requests).toHaveLength(requestsBefore);

        emit(mocks.updated, [{ id: 'dep-1' }]);
        emit(mocks.permissionsUpdated, [{ toString: () => 'dep-1' }]);

        expect(mocks.requests).toHaveLength(requestsBefore + 2);
    });

    it('loads the sections again a second after content changed, while the panel is open', async () => {
        await startMounted();

        fireContentChanged();
        await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MS - 1);
        fireContentChanged();
        await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MS - 1);

        expect(mocks.requests).toHaveLength(1);

        await vi.advanceTimersByTimeAsync(1);

        expect(mocks.requests).toHaveLength(2);
    });

    it('loads the sections again on the next opening when content changed while the panel was closed', async () => {
        start();
        mocks.requests[0].resolve(0);
        await settle();

        await refreshAfterContentChange();

        expect(mocks.requests).toHaveLength(1);

        setContentFilterOpen(true);

        expect(mocks.requests).toHaveLength(2);

        setContentFilterOpen(false);
        setContentFilterOpen(true);

        expect(mocks.requests).toHaveLength(2);
    });

    it('loads the sections again on the next opening after a failed load', async () => {
        start();
        mocks.requests[0].reject(new Error('Query failed'));
        await settle();

        setContentFilterOpen(true);

        expect(mocks.handleError).toHaveBeenCalledOnce();
        expect(mocks.requests).toHaveLength(2);
    });

    it('searches again on the next opening after a failed search, so the tree follows the filter', async () => {
        await startMounted();
        setContentFilterValue('first');
        await waitForSearch();
        lastRequest().resolve(2);
        await settle();
        setContentFilterValue('second');
        await waitForSearch();
        lastRequest().reject(new Error('Query failed'));
        await settle();
        search.mockClear();

        setContentFilterOpen(false);
        setContentFilterOpen(true);
        lastRequest().resolve(5);
        await settle();

        expect($contentFilterHits.get()).toBe(5);
        expect(search).toHaveBeenCalledOnce();
        expect(JSON.stringify(search.mock.calls[0][0])).toContain('second');
    });

    it('does not query without a project', async () => {
        mocks.hasProject = false;
        start();
        await settle();
        setContentFilterOpen(true);
        setContentFilterValue('foo');
        await waitForSearch();
        await settle();

        expect(mocks.requests).toHaveLength(0);
        expect($contentFilterHits.get()).toBe(0);
        expect(mocks.handleError).not.toHaveBeenCalled();
    });

    it('clears the filter when a refresh finds nothing', async () => {
        await startMounted();
        setContentFilterValue('foo');
        await waitForSearch();
        lastRequest().resolve(2);
        await settle();
        search.mockClear();

        await refreshAfterContentChange();
        lastRequest().resolve(0);
        await settle();

        expect($contentFilterState.get().value).toBe('');

        lastRequest().resolve(4);
        await settle();

        expect(search).not.toHaveBeenCalled();
    });

    it('loads the sections of the new project when the project changes, also before the panel was shown', async () => {
        start();
        const forPreviousProject = mocks.requests[0];

        mocks.projectChanged[0]();

        expect(mocks.requests).toHaveLength(2);

        lastRequest().resolve(4, ['owner']);
        await settle();
        forPreviousProject.resolve(9, ['lang']);
        await settle();

        expect($contentFilterHits.get()).toBe(4);
        expect($contentFilterAggregations.get().map((aggregation) => aggregation.name)).toEqual(['owner']);
    });

    it('clears the filter when the project changes and leaves the panel as it is', async () => {
        await startMounted();
        setContentFilterValue('foo');

        mocks.projectChanged[0]();
        lastRequest().resolve(4);
        await settle();

        expect($contentFilterState.get().value).toBe('');
        expect($isContentFilterOpen.get()).toBe(true);
        expect(search).toHaveBeenCalledExactlyOnceWith(undefined, firstRequestId);
    });

    it('exports the filter as it was when the last response arrived', async () => {
        await startMounted();
        setContentFilterValue('foo');
        await waitForSearch();
        lastRequest().resolve(12);
        await settle();

        exportContentFilterSearch();

        expect(mocks.exportResults).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ text: 'foo', total: 12, dependency: undefined }),
        );
    });
});
