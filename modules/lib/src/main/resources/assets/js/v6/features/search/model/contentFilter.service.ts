import type { AppError } from '@enonic/ui-utils';
import { type ResultAsync, okAsync } from 'neverthrow';
import { type ContentId } from '../../../../app/content/ContentId';
import { type ContentSummary } from '../../../../app/content/ContentSummary';
import { ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import { type ContentServerChangeItem } from '../../../../app/event/ContentServerChangeItem';
import { ContentServerEventsHandler } from '../../../../app/event/ContentServerEventsHandler';
import { Router } from '../../../../app/Router';
import { type ContentSearchQuery } from '../../../entities/content/model/ContentSearchQuery';
import { isProjectInitialized, onActiveProjectChanged } from '../../../entities/project/activeProject.store';
import { Branch } from '../../../shared/lib/cms/content/Branch';
import { handleError } from '../../../shared/notifications';
import { type BucketAggregation } from '../../shared/buckets/BucketAggregation';
import { type ContentFilterAggregations, fetchContentFilterAggregations } from '../api/contentFilterAggregations.api';
import {
    $contentFilterDependency,
    $contentFilterState,
    $isContentFilterOpen,
    $isContentFilterDirty,
    $isDependencySearchPending,
    resetContentFilter,
    setContentFilterAggregations,
    setContentFilterDependency,
    setContentFilterHits,
    setContentFilterSelection,
} from './contentFilter.store';
import { type ContentFilterExport, exportContentFilterResults } from './contentFilterExport';
import { nameContentFilterBuckets } from './contentFilterNames';
import {
    CONTENT_FILTER_AGGREGATIONS,
    CONTENT_TYPE_AGGREGATION,
    type ContentFilterInput,
    createContentFilterQuery,
} from './contentFilterQuery';

/** Gets the search to show, or nothing when the filter is cleared or the search failed. */
type SearchListener = (query: ContentSearchQuery | undefined, dependencyRequestId?: number) => void;

const SEARCH_DEBOUNCE_MS = 300;

const REFRESH_DEBOUNCE_MS = 1000;

let dependencyRequestId = 0;

let aggregationsRequestId = 0;

let searchRequestId = 0;

let targetBranch: Branch = Branch.DRAFT;

let isRefreshRequired = false;

let isSearchRetryRequired = false;

let wasPanelOpened = false;

let panelOpenedListeners: (() => void)[] = [];

let searchListeners: SearchListener[] = [];

let dependencyRemovedListeners: (() => void)[] = [];

let exportState: ContentFilterExport | undefined;

let searchTimer: ReturnType<typeof setTimeout> | undefined;

let refreshTimer: ReturnType<typeof setTimeout> | undefined;

let unsubscribers: (() => void)[] = [];

//
// * State
//

function getDependencyId(): string | undefined {
    return $contentFilterDependency.get()?.item.getId();
}

function getInput(): ContentFilterInput {
    const { value, selection } = $contentFilterState.get();
    const dependency = $contentFilterDependency.get();

    return {
        text: value,
        selection,
        dependency: dependency && { isInbound: dependency.inbound, dependencyId: dependency.item.getId() },
    };
}

function toSearchQuery(input: ContentFilterInput): ContentSearchQuery {
    const { contentTypeNames, mustBeReferencedById, queryFilters, query, querySort } = createContentFilterQuery(input);

    return { contentTypeNames, mustBeReferencedById, queryFilters, query, querySort };
}

function isFiltered(): boolean {
    return $isContentFilterDirty.get() || $contentFilterDependency.get() != null;
}

function notifySearch(query?: ContentSearchQuery, requestId?: number): void {
    searchListeners.forEach((listener) => listener(query, requestId));
}

function sortAggregations(aggregations: BucketAggregation[]): BucketAggregation[] {
    return [...aggregations].sort(
        (a, b) => CONTENT_FILTER_AGGREGATIONS.indexOf(a.name) - CONTENT_FILTER_AGGREGATIONS.indexOf(b.name),
    );
}

//
// * Requests
//

// After a failed request the tree, the hits and the sections may describe different searches,
// so the next refresh runs the whole search again and not only the sections.
function report(request: ResultAsync<void, AppError>): void {
    void request.match(
        () => undefined,
        (error) => {
            isSearchRetryRequired = true;
            handleError(error);
        },
    );
}

// The input is read once, so that the hits, the export and the reported query describe the same search.
function updateAggregations(input: ContentFilterInput = getInput()): ResultAsync<ContentFilterAggregations, AppError> {
    const requestedForDependency = dependencyRequestId;
    const requestId = ++aggregationsRequestId;
    const isCurrent = (): boolean =>
        requestedForDependency === dependencyRequestId && requestId === aggregationsRequestId;
    // Without a project there is nothing to query: the request would go to a URL with no project in it.
    const request = isProjectInitialized()
        ? fetchContentFilterAggregations(input, targetBranch)
        : okAsync<ContentFilterAggregations, AppError>({ aggregations: [], totalHits: 0 });

    return request.andThen((result) => {
        if (!isCurrent()) return okAsync(result);

        setContentFilterHits(result.totalHits);
        exportState = { ...input, total: result.totalHits };

        return nameContentFilterBuckets(sortAggregations(result.aggregations)).map((aggregations) => {
            if (isCurrent()) setContentFilterAggregations(aggregations);

            return result;
        });
    });
}

function resetFacets(suppressEvent = false): ResultAsync<void, AppError> {
    const requestedForDependency = dependencyRequestId;
    const requestId = ++searchRequestId;
    targetBranch = Branch.DRAFT;

    return updateAggregations().map(() => {
        if (!suppressEvent && requestedForDependency === dependencyRequestId && requestId === searchRequestId) {
            notifySearch(undefined, requestedForDependency);
        }
    });
}

function search(): ResultAsync<void, AppError> {
    const requestedForDependency = dependencyRequestId;
    if (!isFiltered()) return resetFacets();

    const requestId = ++searchRequestId;
    const isCurrent = (): boolean => requestedForDependency === dependencyRequestId && requestId === searchRequestId;
    const input = getInput();

    return updateAggregations(input)
        .map(() => {
            if (isCurrent()) notifySearch(toSearchQuery(input), requestedForDependency);
        })
        .mapErr((error) => {
            if (isCurrent() && $isDependencySearchPending.get()) notifySearch(undefined, requestedForDependency);

            return error;
        });
}

function reset(suppressEvent = false): ResultAsync<void, AppError> {
    resetContentFilter();

    return resetFacets(suppressEvent);
}

function removeDependency(): void {
    clearContentFilterDependencyRequest();
    dependencyRemovedListeners.forEach((listener) => listener());
    report(search());
    Router.get().back();
}

function refresh(): ResultAsync<void, AppError> {
    if (!isFiltered()) return resetFacets(true);

    const requestedForDependency = dependencyRequestId;
    const request = updateAggregations();
    const requestId = aggregationsRequestId;

    return request.andThen((result) => {
        if (requestedForDependency !== dependencyRequestId || requestId !== aggregationsRequestId) {
            return okAsync(undefined);
        }
        if (result.totalHits > 0) return okAsync(undefined);

        if ($contentFilterDependency.get() != null) removeDependency();

        return reset(true);
    });
}

//
// * Triggers
//

function searchWhenPanelWasOpened(): void {
    if (wasPanelOpened) {
        report(search());
        return;
    }

    if (!$isDependencySearchPending.get()) return;

    const requestedForDependency = dependencyRequestId;
    panelOpenedListeners.push(() => {
        if (requestedForDependency === dependencyRequestId) report(search());
    });
}

function scheduleSearch(): void {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(searchWhenPanelWasOpened, SEARCH_DEBOUNCE_MS);
}

// Searches wait until the filter panel was opened once. Opening it also loads the sections again if content changed.
function handlePanelOpened(isOpen: boolean): void {
    if (!isOpen) return;

    if (!wasPanelOpened) {
        wasPanelOpened = true;

        const listeners = panelOpenedListeners;
        panelOpenedListeners = [];
        listeners.forEach((listener) => listener());
    }

    refreshContentFilter();
}

// Loads the filter sections again if content changed since they were loaded.
function refreshContentFilter(): void {
    if (isSearchRetryRequired) {
        isSearchRetryRequired = false;
        isRefreshRequired = false;
        report(search());
        return;
    }

    if (!isRefreshRequired) return;

    isRefreshRequired = false;
    report(refresh());
}

function refreshWhenPanelIsOpen(): void {
    if ($isContentFilterOpen.get()) refreshContentFilter();
}

// The counts change with the content. They are loaded again a second after the last change, if the panel is open,
// or when it is opened next.
function handleContentChanged(): void {
    isRefreshRequired = true;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshWhenPanelIsOpen, REFRESH_DEBOUNCE_MS);
}

function watchContent(): () => void {
    const handler = ContentServerEventsHandler.getInstance();

    handler.onContentCreated(handleContentChanged);
    handler.onContentUpdated(handleContentChanged);
    handler.onContentRenamed(handleContentChanged);
    handler.onContentDeleted(handleContentChanged);
    handler.onContentPublished(handleContentChanged);
    handler.onContentUnpublished(handleContentChanged);
    handler.onContentDuplicated(handleContentChanged);
    handler.onContentMoved(handleContentChanged);

    return () => {
        handler.unContentCreated(handleContentChanged);
        handler.unContentUpdated(handleContentChanged);
        handler.unContentRenamed(handleContentChanged);
        handler.unContentDeleted(handleContentChanged);
        handler.unContentPublished(handleContentChanged);
        handler.unContentUnpublished(handleContentChanged);
        handler.unContentDuplicated(handleContentChanged);
        handler.unContentMoved(handleContentChanged);
    };
}

function watchDependencyContent(): () => void {
    const handler = ContentServerEventsHandler.getInstance();

    const handleDeleted = (items: ContentServerChangeItem[]): void => {
        const dependencyId = getDependencyId();
        if (dependencyId == null) return;

        if (items.some((item) => item.getContentId().toString() === dependencyId)) removeDependency();
    };

    const handleUpdated = (items: ContentSummaryAndCompareStatus[]): void => {
        const dependency = $contentFilterDependency.get();
        if (dependency == null) return;

        if (ContentSummaryAndCompareStatus.isInArray(dependency.item.getContentId(), items)) {
            report(search());
        }
    };

    const handlePermissionsUpdated = (ids: ContentId[]): void => {
        const dependencyId = getDependencyId();
        if (dependencyId == null) return;

        if (ids.some((id) => id.toString() === dependencyId)) report(search());
    };

    handler.onContentDeleted(handleDeleted);
    handler.onContentUpdated(handleUpdated);
    handler.onContentPermissionsUpdated(handlePermissionsUpdated);

    return () => {
        handler.unContentDeleted(handleDeleted);
        handler.unContentUpdated(handleUpdated);
        handler.unContentPermissionsUpdated(handlePermissionsUpdated);
    };
}

// The sections belong to a project. They are loaded again here and not by the content browse widget,
// which may not be mounted yet when the project is switched from another sidebar widget.
function handleProjectChanged(): void {
    if ($contentFilterDependency.get() != null) removeDependency();

    report(reset());
}

//
// * Public API
//

/** Starts searching when the filter changes and loads the filter sections once. */
export function start(): void {
    if (unsubscribers.length > 0) return;

    unsubscribers = [
        $contentFilterState.listen(scheduleSearch),
        $isContentFilterOpen.subscribe(handlePanelOpened),
        watchContent(),
        watchDependencyContent(),
        onActiveProjectChanged(handleProjectChanged),
    ];

    report(updateAggregations().map(() => undefined));
}

export function stop(): void {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
    clearTimeout(searchTimer);
    searchTimer = undefined;
    clearTimeout(refreshTimer);
    refreshTimer = undefined;
    dependencyRequestId += 1;
    aggregationsRequestId += 1;
    searchRequestId += 1;
    targetBranch = Branch.DRAFT;
    isRefreshRequired = false;
    isSearchRetryRequired = false;
    wasPanelOpened = false;
    panelOpenedListeners = [];
    searchListeners = [];
    dependencyRemovedListeners = [];
    exportState = undefined;
}

export function onContentFilterSearch(listener: SearchListener): void {
    searchListeners.push(listener);
}

export function unContentFilterSearch(listener: SearchListener): void {
    searchListeners = searchListeners.filter((current) => current !== listener);
}

export function onContentFilterDependencyRemoved(listener: () => void): void {
    dependencyRemovedListeners.push(listener);
}

export function unContentFilterDependencyRemoved(listener: () => void): void {
    dependencyRemovedListeners = dependencyRemovedListeners.filter((current) => current !== listener);
}

export function getContentFilterTargetBranch(): Branch {
    return targetBranch;
}

export function setContentFilterTargetBranch(branch: Branch): void {
    targetBranch = branch;
}

export function getContentFilterDependencyRequestId(): number {
    return dependencyRequestId;
}

/** Limits the filter to the dependencies of the item, optionally of one content type. */
export function setContentFilterDependencyItem(item: ContentSummary, inbound: boolean, type?: string): void {
    dependencyRequestId += 1;
    setContentFilterDependency({ item, inbound });

    if (!type) {
        resetContentFilter();
        return;
    }

    setContentFilterSelection([{ name: CONTENT_TYPE_AGGREGATION, buckets: [{ key: type, docCount: 0 }] }]);
}

export function clearContentFilterDependencyRequest(): void {
    dependencyRequestId += 1;
    setContentFilterDependency(undefined);
}

export function cancelContentFilterDependencyRequest(): void {
    clearContentFilterDependencyRequest();
    targetBranch = Branch.DRAFT;
    resetContentFilter();
}

/** Removes the dependency on the user's request and shows the unfiltered tree again. */
export function cancelContentFilterDependency(): void {
    resetContentFilter();
    removeDependency();

    const requestedForDependency = dependencyRequestId;
    const request = updateAggregations();
    const requestId = aggregationsRequestId;

    report(
        request.map(() => {
            if (requestedForDependency === dependencyRequestId && requestId === aggregationsRequestId) notifySearch();
        }),
    );
}

export function exportContentFilterSearch(): void {
    if (exportState == null) return;

    void exportContentFilterResults(exportState);
}
