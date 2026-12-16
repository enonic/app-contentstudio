import { type ContentSummary } from '../../../../app/content/ContentSummary';
import {
    $filterRefreshNeeded,
    $isFilterActive,
    activateFilter,
    beginPendingFilter,
    clearFilterRefreshNeeded,
    deactivateFilter,
    getFilterQuery,
} from '../../../entities/content';
import { type ContentSearchQuery } from '../../../entities/content/model/ContentSearchQuery';
import { onActiveProjectChanged } from '../../../entities/project';
import {
    cancelContentFilterDependencyRequest,
    getContentFilterDependencyRequestId,
    getContentFilterTargetBranch,
    onContentFilterDependencyRemoved,
    onContentFilterSearch,
    setContentFilterDependencyItem,
    setContentFilterTargetBranch,
    unContentFilterDependencyRemoved,
    unContentFilterSearch,
} from '../../../features/search/model/contentFilter.service';
import {
    $isContentFilterOpen,
    setContentFilterOpen,
    setDependencySearchPending,
} from '../../../features/search/model/contentFilter.store';
import { $contextPanelMode } from '../../../shared/app-state/browsePanels.store';
import { Branch } from '../../../shared/lib/cms/content/Branch';

//
// * Browse Search Service
//
// Shows the results of the content filter in the tree and runs the dependency
// search. On mobile the filter panel covers the tree, so the dependency search
// stays pending until its results arrive: then the panel closes.
// Started explicitly with the browse app; never a side effect of importing.
//

export type BrowseDependencies = {
    item: ContentSummary;
    inbound: boolean;
    branch?: Branch;
    type?: string;
};

let unsubscribers: (() => void)[] = [];
let pendingDependencySearchCleanup: (() => void) | undefined;

function clearPendingDependencySearch(): boolean {
    if (!pendingDependencySearchCleanup) return false;

    pendingDependencySearchCleanup();
    pendingDependencySearchCleanup = undefined;

    return true;
}

function cancelPendingDependencySearch(): void {
    if (!clearPendingDependencySearch()) return;

    cancelContentFilterDependencyRequest();
    deactivateFilter();
    setContentFilterOpen(false);
}

function showSearch(query?: ContentSearchQuery): void {
    if (query) {
        void activateFilter(query, getContentFilterTargetBranch());
    } else {
        deactivateFilter();
    }
}

function handleDependencyRemoved(): void {
    if (!clearPendingDependencySearch()) return;

    deactivateFilter();
    setContentFilterOpen(false);
}

// The results of the active filter are loaded again after content changed.
function handleFilterRefreshNeeded(timestamp: number): void {
    if (timestamp === 0 || !$isFilterActive.get()) return;

    const query = getFilterQuery();
    if (!query) return;

    clearFilterRefreshNeeded();
    void activateFilter(query);
}

//
// * Commands
//

export function toggleBrowseSearch(): void {
    if (pendingDependencySearchCleanup) {
        cancelPendingDependencySearch();
        return;
    }

    setContentFilterOpen(!$isContentFilterOpen.get());
}

/** Limits the tree to the content that the item depends on, or that depends on the item. */
export function showBrowseDependencies({ item, inbound, branch = Branch.DRAFT, type }: BrowseDependencies): void {
    cancelPendingDependencySearch();

    const isMobile = $contextPanelMode.get() === 'mobile';
    if (isMobile) {
        beginPendingFilter();
        setDependencySearchPending(true);
    }

    setContentFilterOpen(true);
    setContentFilterTargetBranch(branch);
    setContentFilterDependencyItem(item, inbound, type);

    if (!isMobile) return;

    const requestId = getContentFilterDependencyRequestId();
    const showResults = (query?: ContentSearchQuery, completedRequestId?: number): void => {
        if (completedRequestId !== requestId) return;

        if (query) setContentFilterOpen(false);
        clearPendingDependencySearch();
    };

    onContentFilterSearch(showResults);
    window.addEventListener('hashchange', cancelPendingDependencySearch);
    pendingDependencySearchCleanup = () => {
        unContentFilterSearch(showResults);
        window.removeEventListener('hashchange', cancelPendingDependencySearch);
        setDependencySearchPending(false);
    };
}

//
// * Service Lifecycle
//

export const start = (): void => {
    if (unsubscribers.length > 0) return;

    onContentFilterSearch(showSearch);
    onContentFilterDependencyRemoved(handleDependencyRemoved);

    unsubscribers = [
        () => unContentFilterSearch(showSearch),
        () => unContentFilterDependencyRemoved(handleDependencyRemoved),
        $filterRefreshNeeded.subscribe(handleFilterRefreshNeeded),
        onActiveProjectChanged(cancelPendingDependencySearch),
    ];
};

export const stop = (): void => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
    cancelPendingDependencySearch();
};
