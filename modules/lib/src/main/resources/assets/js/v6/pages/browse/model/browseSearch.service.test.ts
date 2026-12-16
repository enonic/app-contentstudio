import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import type { ContentSearchQuery } from '../../../entities/content/model/ContentSearchQuery';
import {
    $isContentFilterOpen,
    $isDependencySearchPending,
    setContentFilterOpen,
    setDependencySearchPending,
} from '../../../features/search/model/contentFilter.store';
import { setContextLayoutMetrics } from '../../../shared/app-state/browsePanels.store';
import { Branch } from '../../../shared/lib/cms/content/Branch';
import { showBrowseDependencies, start, stop, toggleBrowseSearch } from './browseSearch.service';

type SearchListener = (query?: ContentSearchQuery, requestId?: number) => void;

const filterService = vi.hoisted(() => {
    const state = {
        requestId: 0,
        searchListeners: new Set<SearchListener>(),
        removedListeners: new Set<() => void>(),
    };

    return {
        state,
        setTargetBranch: vi.fn(),
        getTargetBranch: vi.fn(),
        setDependencyItem: vi.fn(() => state.requestId++),
        getDependencyRequestId: vi.fn(() => state.requestId),
        cancelDependencyRequest: vi.fn(() => state.requestId++),
    };
});

const content = vi.hoisted(() => ({
    activateFilter: vi.fn(),
    deactivateFilter: vi.fn(),
    beginPendingFilter: vi.fn(),
    getFilterQuery: vi.fn(),
    clearFilterRefreshNeeded: vi.fn(),
    projectChangedHandlers: [] as (() => void)[],
}));

const stores = vi.hoisted(
    () =>
        ({}) as {
            $filterRefreshNeeded: import('nanostores').WritableAtom<number>;
            $isFilterActive: import('nanostores').WritableAtom<boolean>;
        },
);

vi.mock('../../../features/search/model/contentFilter.service', () => ({
    setContentFilterTargetBranch: filterService.setTargetBranch,
    getContentFilterTargetBranch: filterService.getTargetBranch,
    setContentFilterDependencyItem: filterService.setDependencyItem,
    getContentFilterDependencyRequestId: filterService.getDependencyRequestId,
    cancelContentFilterDependencyRequest: filterService.cancelDependencyRequest,
    onContentFilterSearch: (listener: SearchListener) => filterService.state.searchListeners.add(listener),
    unContentFilterSearch: (listener: SearchListener) => filterService.state.searchListeners.delete(listener),
    onContentFilterDependencyRemoved: (listener: () => void) => filterService.state.removedListeners.add(listener),
    unContentFilterDependencyRemoved: (listener: () => void) => filterService.state.removedListeners.delete(listener),
}));

vi.mock('../../../entities/content', async () => {
    const { atom } = await import('nanostores');
    stores.$filterRefreshNeeded = atom(0);
    stores.$isFilterActive = atom(false);

    return {
        $filterRefreshNeeded: stores.$filterRefreshNeeded,
        $isFilterActive: stores.$isFilterActive,
        activateFilter: content.activateFilter,
        deactivateFilter: content.deactivateFilter,
        beginPendingFilter: content.beginPendingFilter,
        getFilterQuery: content.getFilterQuery,
        clearFilterRefreshNeeded: content.clearFilterRefreshNeeded,
    };
});

vi.mock('../../../entities/project', () => ({
    onActiveProjectChanged: (handler: () => void) => {
        content.projectChangedHandlers.push(handler);
        return () => undefined;
    },
}));

const item = { getId: () => 'dependency' } as ContentSummary;
const query = {} as ContentSearchQuery;

function emitSearch(searchQuery: ContentSearchQuery | undefined, requestId?: number): void {
    [...filterService.state.searchListeners].forEach((listener) => listener(searchQuery, requestId));
}

function showDependencies(): void {
    showBrowseDependencies({ item, inbound: true, branch: Branch.MASTER });
}

function setMobile(isMobile: boolean): void {
    const width = isMobile ? 700 : 2000;
    setContextLayoutMetrics({ totalWidth: width, contextWidth: 360, windowWidth: width });
}

describe('browseSearch.service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        filterService.state.requestId = 0;
        filterService.getTargetBranch.mockReturnValue(Branch.DRAFT);
        content.projectChangedHandlers.length = 0;
        stores.$filterRefreshNeeded.set(0);
        stores.$isFilterActive.set(false);
        setMobile(false);
        setContentFilterOpen(false);
        setDependencySearchPending(false);
        start();
    });

    afterEach(() => {
        stop();
        setContextLayoutMetrics({ totalWidth: 0, contextWidth: 0, windowWidth: 0 });
    });

    describe('filter results', () => {
        it('shows the search in the tree on the target branch of the filter', () => {
            filterService.getTargetBranch.mockReturnValue(Branch.MASTER);

            emitSearch(query);

            expect(content.activateFilter).toHaveBeenCalledWith(query, Branch.MASTER);
        });

        it('shows the whole tree when the search is cleared', () => {
            emitSearch(undefined);

            expect(content.deactivateFilter).toHaveBeenCalledOnce();
            expect(content.activateFilter).not.toHaveBeenCalled();
        });

        it('loads the results of the active filter again when content changed', () => {
            stores.$isFilterActive.set(true);
            content.getFilterQuery.mockReturnValue(query);

            stores.$filterRefreshNeeded.set(1);

            expect(content.clearFilterRefreshNeeded).toHaveBeenCalledOnce();
            expect(content.activateFilter).toHaveBeenCalledWith(query);
        });

        it('does not load the results again while the filter is not active', () => {
            content.getFilterQuery.mockReturnValue(query);

            stores.$filterRefreshNeeded.set(1);

            expect(content.activateFilter).not.toHaveBeenCalled();
        });

        it('stops showing the search after the service stops', () => {
            stop();

            expect(filterService.state.searchListeners.size).toBe(0);
            expect(filterService.state.removedListeners.size).toBe(0);
        });
    });

    describe('toggleBrowseSearch', () => {
        it('opens and closes the filter panel', () => {
            toggleBrowseSearch();
            expect($isContentFilterOpen.get()).toBe(true);

            toggleBrowseSearch();
            expect($isContentFilterOpen.get()).toBe(false);
        });

        it('cancels a pending dependency search and does not open the panel again', () => {
            setMobile(true);
            showDependencies();

            toggleBrowseSearch();

            expect(filterService.cancelDependencyRequest).toHaveBeenCalledOnce();
            expect(content.deactivateFilter).toHaveBeenCalledOnce();
            expect($isContentFilterOpen.get()).toBe(false);
            expect($isDependencySearchPending.get()).toBe(false);
        });
    });

    describe('showBrowseDependencies', () => {
        it('opens the filter panel with the dependency on the given branch', () => {
            showBrowseDependencies({ item, inbound: false, branch: Branch.MASTER, type: 'base:folder' });

            expect($isContentFilterOpen.get()).toBe(true);
            expect(filterService.setTargetBranch).toHaveBeenCalledWith(Branch.MASTER);
            expect(filterService.setDependencyItem).toHaveBeenCalledWith(item, false, 'base:folder');
        });

        it('uses the draft branch when no branch is given', () => {
            showBrowseDependencies({ item, inbound: true });

            expect(filterService.setTargetBranch).toHaveBeenCalledWith(Branch.DRAFT);
        });

        it('does not wait for the results on a wide screen', () => {
            showDependencies();

            expect(content.beginPendingFilter).not.toHaveBeenCalled();
            expect($isDependencySearchPending.get()).toBe(false);
            expect(filterService.state.searchListeners.size).toBe(1);
        });
    });

    describe('dependency search on mobile', () => {
        beforeEach(() => setMobile(true));

        it('closes the filter panel only for the results of the matching request', () => {
            showDependencies();

            expect(content.beginPendingFilter).toHaveBeenCalledOnce();
            expect($isDependencySearchPending.get()).toBe(true);
            expect($isContentFilterOpen.get()).toBe(true);
            expect(filterService.state.searchListeners.size).toBe(2);

            emitSearch(query, 0);
            expect($isContentFilterOpen.get()).toBe(true);
            expect($isDependencySearchPending.get()).toBe(true);

            emitSearch(query, 1);
            expect($isContentFilterOpen.get()).toBe(false);
            expect($isDependencySearchPending.get()).toBe(false);
            expect(filterService.state.searchListeners.size).toBe(1);
        });

        it('cancels the pending search on navigation', () => {
            showDependencies();

            window.dispatchEvent(new HashChangeEvent('hashchange'));

            expect(filterService.state.searchListeners.size).toBe(1);
            expect(filterService.cancelDependencyRequest).toHaveBeenCalledOnce();
            expect(content.deactivateFilter).toHaveBeenCalledOnce();
            expect($isContentFilterOpen.get()).toBe(false);
            expect($isDependencySearchPending.get()).toBe(false);
        });

        it('does not react to navigation after the search is no longer pending', () => {
            showDependencies();
            emitSearch(query, 1);

            window.dispatchEvent(new HashChangeEvent('hashchange'));

            expect(filterService.cancelDependencyRequest).not.toHaveBeenCalled();
        });

        it('keeps the filter panel open when the dependency search fails', () => {
            showDependencies();

            emitSearch(undefined, 1);

            expect($isContentFilterOpen.get()).toBe(true);
            expect($isDependencySearchPending.get()).toBe(false);
            expect(filterService.state.searchListeners.size).toBe(1);
        });

        it('cancels the previous search when a new one starts', () => {
            showDependencies();
            showDependencies();

            expect(filterService.cancelDependencyRequest).toHaveBeenCalledOnce();
            expect(filterService.state.searchListeners.size).toBe(2);
            expect($isDependencySearchPending.get()).toBe(true);
        });

        it('cancels the pending search when the project changes', () => {
            showDependencies();

            content.projectChangedHandlers.forEach((handler) => handler());

            expect(filterService.cancelDependencyRequest).toHaveBeenCalledOnce();
            expect($isDependencySearchPending.get()).toBe(false);
        });

        it('closes the filter panel when the dependency is removed while the search is pending', () => {
            showDependencies();

            [...filterService.state.removedListeners].forEach((listener) => listener());

            expect(content.deactivateFilter).toHaveBeenCalledOnce();
            expect(filterService.cancelDependencyRequest).not.toHaveBeenCalled();
            expect($isContentFilterOpen.get()).toBe(false);
            expect($isDependencySearchPending.get()).toBe(false);
        });

        it('cancels the pending search when the service stops', () => {
            showDependencies();

            stop();

            expect(filterService.cancelDependencyRequest).toHaveBeenCalledOnce();
            expect($isDependencySearchPending.get()).toBe(false);
        });
    });
});
