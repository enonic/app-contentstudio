import { err, ok } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import {
    emitContentArchived,
    emitContentCreated,
    emitContentDeleted,
    emitContentPublished,
    emitContentRenamed,
    emitContentUpdated,
} from '../../../shared/socket/socket.store';
import { $config } from '../../../shared/config/config.store';
import {
    applyDraftPublishDialogSelection,
    cancelDraftPublishDialogSelection,
    loadMoreDependants,
    loadMoreDescendants,
    markAllAsReadyInProgressPublishItems,
    openPublishDialog,
    reloadPublishDialogData,
    resetPublishDialogContext,
    setPublishDialogDependantItemSelected,
    setPublishDialogItemSelected,
    setPublishDialogItemWithChildrenSelected,
    setPublishSchedule,
    syncPublishDialogContext,
    togglePublishDialogDependantsSelection,
    togglePublishDialogShowExcluded,
} from './publishDialog.commands';
import { start as startPublishDialogService } from './publishDialog.service';
import {
    $dependantPublishItems,
    $descendantPublishItems,
    $draftPublishDialogSelection,
    $hasExcludedDependantItems,
    $hasMoreDependants,
    $hasMoreDescendants,
    $hasSchedulableItems,
    $isPublishReady,
    $isPublishSelectionSynced,
    $isScheduleValid,
    $primaryPublishRows,
    $publishCheckErrors,
    $publishDependantsSelection,
    $publishChecks,
    $publishDialog,
    $publishDialogPending,
    $scheduleFromError,
    $showPublishDependantsExcluded,
    $totalPublishableItems,
} from './publishDialog.store';
import {
    createDeferredPromise,
    createMockChangeItem,
    createMockContent,
    createResolveResult,
    flushDebouncedReload as flushDelayedReload,
    flushPromises,
} from '../../../shared/lib/test/dialog.store.test.utils';

const {
    mockFetchContentSummaries,
    mockHasUnpublishedChildren,
    mockFindIdsByParents,
    mockMarkAsReady,
    mockPublishContent,
    mockResolvePublishDependencies,
    mockCleanupTask,
    mockTrackTask,
    mockCompareContent,
} = vi.hoisted(() => ({
    mockFetchContentSummaries: vi.fn(),
    mockHasUnpublishedChildren: vi.fn(),
    mockFindIdsByParents: vi.fn(),
    mockMarkAsReady: vi.fn(),
    mockPublishContent: vi.fn(),
    mockResolvePublishDependencies: vi.fn(),
    mockCleanupTask: vi.fn(),
    mockTrackTask: vi.fn(),
    mockCompareContent: vi.fn(),
}));

vi.mock('../../../entities/content/lib/contentSummaries', () => ({
    fetchContentSummaries: mockFetchContentSummaries,
}));

vi.mock('../../../entities/content/api/compare.api', () => ({
    compareContent: mockCompareContent,
}));

vi.mock('../../../entities/content/api/hasUnpublishedChildren.api', () => ({
    hasUnpublishedChildren: mockHasUnpublishedChildren,
}));

vi.mock('../../../entities/content/api/publish.api', () => ({
    findIdsByParents: mockFindIdsByParents,
    markAsReady: mockMarkAsReady,
    publishContent: mockPublishContent,
    resolvePublishDependencies: mockResolvePublishDependencies,
}));

vi.mock('../../../entities/task/task.service', () => ({
    cleanupTask: mockCleanupTask,
    trackTask: mockTrackTask,
}));

const { mockI18n } = vi.hoisted(() => ({ mockI18n: vi.fn() }));

vi.mock('../../../shared/i18n', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../shared/i18n')>();
    mockI18n.mockImplementation(actual.i18n);
    return { ...actual, i18n: mockI18n };
});

async function flushInitialReload(): Promise<void> {
    await flushPromises(10);
}

async function flushDebouncedReload(): Promise<void> {
    await flushDelayedReload(150);
}

const publishRemovalEventCases = [
    {
        name: 'deleted',
        emit: (ids: string[]) => emitContentDeleted(ids.map(createMockChangeItem)),
    },
    {
        name: 'archived',
        emit: (ids: string[]) => emitContentArchived(ids.map(createMockChangeItem)),
    },
] as const;

describe('publishDialog.store', () => {
    beforeEach(() => {
        startPublishDialogService();
        vi.useFakeTimers();
        resetPublishDialogContext();
        mockFetchContentSummaries.mockReset().mockResolvedValue([]);
        mockHasUnpublishedChildren.mockReset().mockResolvedValue(ok(new Map()));
        mockCompareContent.mockReset().mockResolvedValue(ok(new Map()));
        mockFindIdsByParents.mockReset().mockResolvedValue(ok(new Map()));
        mockMarkAsReady.mockReset();
        mockPublishContent.mockReset();
        mockI18n.mockClear();
        // By default treat the requested (main) items as publishable, mirroring the
        // server's publishableContents (status != EQUAL) for typical scenarios.
        mockResolvePublishDependencies
            .mockReset()
            .mockImplementation((params: { ids?: ContentId[] }) =>
                createResolveResult({ publishable: params?.ids ?? [] }),
            );
    });

    afterEach(() => {
        resetPublishDialogContext();
        vi.runOnlyPendingTimers();
        vi.useRealTimers();
    });

    it('reloads publish checks when a tracked main item is updated externally', async () => {
        const itemId = new ContentId('item-1');
        const original = createMockContent('item-1', { displayName: 'Original name' });
        const updated = createMockContent('item-1', { displayName: 'Updated name' });

        // No dependants, so each reload makes a single resolve call (the duplicate is skipped):
        // open consumes the first result, the external-update reload the second.
        mockResolvePublishDependencies
            .mockResolvedValueOnce(createResolveResult({ inProgress: [itemId], publishable: [itemId] }))
            .mockResolvedValueOnce(createResolveResult({ publishable: [itemId] }));

        openPublishDialog([original]);
        await flushInitialReload();

        expect($publishCheckErrors.get().inProgress.count).toBe(1);
        expect($isPublishReady.get()).toBe(false);

        emitContentUpdated([updated]);

        expect($publishDialog.get().items[0].getDisplayName()).toBe('Updated name');

        await flushDebouncedReload();

        expect($publishCheckErrors.get().inProgress.count).toBe(0);
        expect($isPublishReady.get()).toBe(true);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
    });

    it('names the marked item by display name in the mark-as-ready notification', async () => {
        const itemId = new ContentId('item-1');
        const item = createMockContent('item-1', { displayName: 'My folder' });

        mockResolvePublishDependencies.mockResolvedValue(
            createResolveResult({ inProgress: [itemId], publishable: [itemId] }),
        );
        mockMarkAsReady.mockResolvedValue(ok(undefined));

        openPublishDialog([item]);
        await flushInitialReload();

        await markAllAsReadyInProgressPublishItems();

        expect(mockI18n).toHaveBeenCalledWith('notify.item.markedAsReady', 'My folder');
    });

    it('keeps publishable state consistent when an in-flight reload is superseded', async () => {
        // Race: the open-time resolve is still in flight when an external update
        // triggers a second resolve. The latest (update) resolve must win — the
        // stale one's cleanup must not invalidate it, leaving 0 publishable items.
        const itemId = new ContentId('item-1');
        const original = createMockContent('item-1', { displayName: 'Original name' });
        const updated = createMockContent('item-1', { displayName: 'Updated name' });

        const openResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
        const updateResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
        mockResolvePublishDependencies
            .mockReturnValueOnce(openResolve.promise)
            .mockReturnValueOnce(updateResolve.promise);

        // Reload A: opening starts the first resolve, left in flight.
        openPublishDialog([original]);
        await flushPromises();

        // Reload B: an external update lands before A's resolve settles.
        emitContentUpdated([updated]);
        await vi.advanceTimersByTimeAsync(150);
        await flushPromises();

        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);

        // Settle the stale reload first, then the fresh one.
        openResolve.resolve(createResolveResult({ publishable: [itemId] }));
        await flushPromises(10);
        updateResolve.resolve(createResolveResult({ publishable: [itemId] }));
        await flushPromises(10);

        expect($totalPublishableItems.get()).toBe(1);
        expect($isPublishReady.get()).toBe(true);
    });

    it('patches renamed tracked items without forcing a dependency reload', async () => {
        const dependantId = new ContentId('dep-1');
        const mainOriginal = createMockContent('item-1', { displayName: 'Original main' });
        const mainRenamed = createMockContent('item-1', { displayName: 'Renamed main' });
        const dependantOriginal = createMockContent('dep-1', { displayName: 'Original dependant' });
        const dependantRenamed = createMockContent('dep-1', { displayName: 'Renamed dependant' });

        mockResolvePublishDependencies.mockImplementation(() => {
            return createResolveResult({ dependants: [dependantId] });
        });
        mockFetchContentSummaries.mockImplementation((ids: ContentId[]) => {
            return ids.some((id) => id.equals(dependantId)) ? [dependantOriginal] : [];
        });

        openPublishDialog([mainOriginal]);
        await flushInitialReload();

        expect($dependantPublishItems.get()[0].content.getDisplayName()).toBe('Original dependant');

        emitContentRenamed([mainRenamed, dependantRenamed], []);

        expect($publishDialog.get().items[0].getDisplayName()).toBe('Renamed main');
        expect($dependantPublishItems.get()[0].content.getDisplayName()).toBe('Renamed dependant');
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
    });

    it('refreshes main items when created content is below a selected main item path', async () => {
        const parent = createMockContent('item-1', { displayName: 'Parent', path: '/parent' });
        const updatedParent = createMockContent('item-1', {
            displayName: 'Parent',
            path: '/parent',
            hasChildren: true,
        });
        const unrelated = createMockContent('item-2', { displayName: 'Elsewhere', path: '/other/child' });
        const child = createMockContent('item-3', { displayName: 'Child', path: '/parent/child' });

        mockFetchContentSummaries.mockImplementation((ids: ContentId[]) => {
            return ids.some((id) => id.toString() === 'item-1') ? [updatedParent] : [];
        });

        openPublishDialog([parent]);
        await flushInitialReload();

        emitContentCreated([unrelated]);
        await flushDebouncedReload();

        // The unrelated content is not below a selected path, so no reload happens.
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);
        expect($publishDialog.get().items[0].hasChildren()).toBe(false);

        emitContentCreated([child]);
        await flushDebouncedReload();

        expect($publishDialog.get().items[0].hasChildren()).toBe(true);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
    });

    it.each(publishRemovalEventCases)('removes a non-last main item and reloads on $name events', async ({ emit }) => {
        const first = createMockContent('item-1', { displayName: 'First' });
        const second = createMockContent('item-2', { displayName: 'Second' });

        openPublishDialog([first, second]);
        await flushInitialReload();

        emit(['item-1']);
        await flushDebouncedReload();

        expect($publishDialog.get().open).toBe(true);
        expect($publishDialog.get().items.map((item) => item.getId())).toEqual(['item-2']);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
    });

    it('reloads when only some main items are published', async () => {
        const first = createMockContent('item-1', { displayName: 'First' });
        const second = createMockContent('item-2', { displayName: 'Second' });

        openPublishDialog([first, second]);
        await flushInitialReload();

        emitContentPublished([first]);
        await flushDebouncedReload();

        expect($publishDialog.get().open).toBe(true);
        expect($publishDialog.get().items.map((item) => item.getId())).toEqual(['item-1', 'item-2']);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
    });

    it.each([
        ...publishRemovalEventCases,
        {
            name: 'published',
            emit: (ids: string[]) => emitContentPublished(ids.map((id) => createMockContent(id))),
        },
    ])('closes the dialog when the last main item is affected by $name events', async ({ emit }) => {
        const item = createMockContent('item-1', { displayName: 'Item' });

        openPublishDialog([item]);
        await flushInitialReload();

        emit(['item-1']);
        await flushDebouncedReload();

        expect($publishDialog.get().open).toBe(false);
        expect($publishDialog.get().items).toEqual([]);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);
    });

    describe('$hasSchedulableItems', () => {
        it('should be true when at least one main item is offline', async () => {
            const offline = createMockContent('item-1', { isOnline: false });
            const online = createMockContent('item-2', { isOnline: true });

            mockResolvePublishDependencies.mockResolvedValue(createResolveResult({ schedulable: true }));

            openPublishDialog([offline, online]);
            await flushInitialReload();

            expect($hasSchedulableItems.get()).toBe(true);
        });

        it('should be false when all main items are online', async () => {
            const first = createMockContent('item-1', { isOnline: true });
            const second = createMockContent('item-2', { isOnline: true });

            openPublishDialog([first, second]);
            await flushInitialReload();

            expect($hasSchedulableItems.get()).toBe(false);
        });

        it('should be true when at least one item is expired', async () => {
            const past = new Date(Date.now() - 60_000);
            const expired = createMockContent('item-1', {
                isOnline: true,
                publishFromTime: new Date(Date.now() - 120_000),
                publishToTime: past,
            });
            const online = createMockContent('item-2', { isOnline: true });

            mockResolvePublishDependencies.mockResolvedValue(createResolveResult({ schedulable: true }));

            openPublishDialog([expired, online]);
            await flushInitialReload();

            expect($hasSchedulableItems.get()).toBe(true);
        });

        it('should be true when an offline dependant is present even if all main items are online', async () => {
            const main = createMockContent('item-1', { isOnline: true });
            const dependantId = new ContentId('dep-1');
            const dependant = createMockContent('dep-1', { isOnline: false });

            mockResolvePublishDependencies.mockResolvedValue(
                createResolveResult({ dependants: [dependantId], schedulable: true }),
            );
            mockFetchContentSummaries.mockResolvedValue([dependant]);

            openPublishDialog([main]);
            await flushInitialReload();

            expect($hasSchedulableItems.get()).toBe(true);
        });
    });

    it('ignores published events while submitting', async () => {
        const item = createMockContent('item-1', { displayName: 'Item' });

        openPublishDialog([item]);
        await flushInitialReload();

        $publishDialogPending.set({
            ...$publishDialogPending.get(),
            submitting: true,
        });

        emitContentPublished([item]);
        await flushDebouncedReload();

        expect($publishDialog.get().open).toBe(true);
        expect($publishDialog.get().items.map((currentItem) => currentItem.getId())).toEqual(['item-1']);
        expect($publishDialogPending.get().submitting).toBe(true);
        expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);
    });

    describe('requiredPublishFrom', () => {
        afterEach(() => {
            $config.setKey('requiredPublishFrom', false);
            setPublishSchedule(undefined);
        });

        it('keeps an empty "online from" valid when the config is off', () => {
            $config.setKey('requiredPublishFrom', false);
            setPublishSchedule({});

            expect($isScheduleValid.get()).toBe(true);
            expect($scheduleFromError.get()).toBeUndefined();
        });

        it('invalidates an empty "online from" when the config is on without highlighting the field', () => {
            $config.setKey('requiredPublishFrom', true);
            setPublishSchedule({});

            expect($isScheduleValid.get()).toBe(false);
            expect($scheduleFromError.get()).toBeUndefined();
        });

        it('accepts a provided "online from" when the config is on', () => {
            $config.setKey('requiredPublishFrom', true);
            setPublishSchedule({ from: new Date('2030-01-01T12:00:00Z') });

            expect($isScheduleValid.get()).toBe(true);
            expect($scheduleFromError.get()).toBeUndefined();
        });
    });

    describe('dependency exclusion display', () => {
        const imageId = new ContentId('image-1');

        afterEach(() => {
            $config.setKey('excludeDependencies', true);
        });

        // Max resolve (no exclusions) returns all dependants; min resolve returns direct excluded deps as next
        function mockResolveWithExclusion(directIds: ContentId[], deepIds: ContentId[] = []): void {
            const allIds = [...directIds, ...deepIds];
            mockResolvePublishDependencies.mockImplementation(({ excludedIds = [] }: { excludedIds?: ContentId[] }) => {
                const isMinResolve = excludedIds.some((excludedId) => allIds.some((id) => id.equals(excludedId)));
                return Promise.resolve(
                    isMinResolve
                        ? createResolveResult({ next: directIds })
                        : createResolveResult({ dependants: allIds }),
                );
            });
        }

        it('should keep auto-excluded dependants visible and unchecked on clean load', async () => {
            mockResolveWithExclusion([imageId]);
            mockFetchContentSummaries.mockResolvedValue([createMockContent('image-1')]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const [dependant] = $dependantPublishItems.get();
            expect(dependant.id).toBe('image-1');
            expect(dependant.included).toBe(false);
            expect(dependant.hidden).toBe(false);
            expect(dependant.excludedByDefault).toBe(true);
            expect($hasExcludedDependantItems.get()).toBe(true);
        });

        it('should hide transitive dependants of auto-excluded items', async () => {
            const subId = new ContentId('sub-1');
            mockResolveWithExclusion([imageId], [subId]);
            mockFetchContentSummaries.mockResolvedValue([createMockContent('image-1'), createMockContent('sub-1')]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const dependants = $dependantPublishItems.get();
            const image = dependants.find((item) => item.id === 'image-1');
            const sub = dependants.find((item) => item.id === 'sub-1');
            expect(image?.hidden).toBe(false);
            expect(sub?.hidden).toBe(true);
            expect(image?.included).toBe(false);
            expect(sub?.included).toBe(false);
        });

        it('should report excluded dependants only after applying the selection', async () => {
            $config.setKey('excludeDependencies', false);
            const depId = new ContentId('dep-1');
            mockResolveWithExclusion([depId]);
            mockFetchContentSummaries.mockResolvedValue([createMockContent('dep-1')]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            expect($dependantPublishItems.get()[0].included).toBe(true);
            expect($hasExcludedDependantItems.get()).toBe(false);

            setPublishDialogDependantItemSelected(depId, false);
            expect($hasExcludedDependantItems.get()).toBe(false);

            applyDraftPublishDialogSelection();
            await flushDebouncedReload();

            expect($hasExcludedDependantItems.get()).toBe(true);
            const [dependant] = $dependantPublishItems.get();
            expect(dependant.included).toBe(false);
            expect(dependant.hidden).toBe(false);
        });

        it('should re-include auto-excluded children when "include children" is toggled', async () => {
            const itemId = new ContentId('item-1');
            mockFindIdsByParents.mockResolvedValue(ok(new Map([['item-1', [imageId]]])));
            mockFetchContentSummaries.mockResolvedValue([createMockContent('image-1')]);
            mockResolvePublishDependencies.mockImplementation(({ excludedIds = [] }: { excludedIds?: ContentId[] }) =>
                Promise.resolve(
                    excludedIds.some((id) => id.equals(imageId))
                        ? createResolveResult({ next: [imageId], publishable: [itemId] })
                        : createResolveResult({ dependants: [imageId], publishable: [itemId] }),
                ),
            );

            openPublishDialog([createMockContent('item-1', { hasChildren: true })]);
            await flushInitialReload();

            expect($dependantPublishItems.get()[0].included).toBe(false);
            expect($isPublishReady.get()).toBe(true);

            setPublishDialogItemWithChildrenSelected(itemId, true);
            expect($isPublishSelectionSynced.get()).toBe(true);
            expect($publishDialog.get().excludedItemsWithChildrenIds).toHaveLength(0);
            expect($isPublishReady.get()).toBe(false);
            await flushDebouncedReload();

            const [child] = $dependantPublishItems.get();
            expect(child.included).toBe(true);
            expect($descendantPublishItems.get()).toEqual([]);
            expect($publishDialog.get().excludedDependantItemsIds).toHaveLength(0);
            expect($hasExcludedDependantItems.get()).toBe(false);
            expect($isPublishReady.get()).toBe(true);

            setPublishDialogItemWithChildrenSelected(itemId, false);
            expect($isPublishSelectionSynced.get()).toBe(true);
            expect($isPublishReady.get()).toBe(false);
            await flushDebouncedReload();

            expect(
                mockResolvePublishDependencies.mock.lastCall?.[0].excludeChildrenIds.map((id: ContentId) =>
                    id.toString(),
                ),
            ).toEqual(['item-1']);
            expect($publishDialog.get().excludedItemsWithChildrenIds.map((id) => id.toString())).toEqual(['item-1']);
        });

        it('reloads a child toggle made during an existing resolve and keeps Publish blocked', async () => {
            const itemId = new ContentId('item-1');
            const oldResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            const latestResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            mockResolvePublishDependencies
                .mockReturnValueOnce(oldResolve.promise)
                .mockReturnValueOnce(latestResolve.promise);

            openPublishDialog([createMockContent('item-1', { hasChildren: true })]);
            await flushPromises();
            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);

            setPublishDialogItemWithChildrenSelected(itemId, true);
            oldResolve.resolve(createResolveResult({ invalid: [itemId], publishable: [itemId] }));
            await flushPromises(10);

            expect($publishChecks.get().loading).toBe(true);
            expect($isPublishReady.get()).toBe(false);
            expect($publishCheckErrors.get().invalid.count).toBe(0);

            await vi.advanceTimersByTimeAsync(150);
            await flushPromises();

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
            expect(mockResolvePublishDependencies.mock.lastCall?.[0].excludeChildrenIds).toHaveLength(0);
            expect($publishChecks.get().loading).toBe(true);

            latestResolve.resolve(createResolveResult({ publishable: [itemId] }));
            await flushPromises(10);

            expect($publishChecks.get().loading).toBe(false);
            expect($publishCheckErrors.get().invalid.count).toBe(0);
            expect($isPublishReady.get()).toBe(true);
        });

        it('ignores a superseded resolve failure while the latest child selection reloads', async () => {
            const itemId = new ContentId('item-1');
            const oldResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            const latestResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            mockResolvePublishDependencies
                .mockReturnValueOnce(oldResolve.promise)
                .mockReturnValueOnce(latestResolve.promise);

            openPublishDialog([createMockContent('item-1', { hasChildren: true })]);
            await flushPromises();
            setPublishDialogItemWithChildrenSelected(itemId, true);
            await vi.advanceTimersByTimeAsync(150);
            await flushPromises();
            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);

            oldResolve.reject(new Error('stale resolve failed'));
            await flushPromises(10);

            expect($publishDialog.get().failed).toBe(false);
            expect($publishChecks.get().loading).toBe(true);
            expect($isPublishReady.get()).toBe(false);

            latestResolve.resolve(createResolveResult({ publishable: [itemId] }));
            await flushPromises(10);

            expect($publishDialog.get().failed).toBe(false);
            expect($publishChecks.get().loading).toBe(false);
            expect($isPublishReady.get()).toBe(true);
        });

        it('should preserve a staged dependant edit when include children triggers a reload', async () => {
            $config.setKey('excludeDependencies', false);
            const itemId = new ContentId('item-1');
            const dependantId = new ContentId('dep-1');
            mockFetchContentSummaries.mockResolvedValue([createMockContent('dep-1')]);
            mockResolvePublishDependencies.mockResolvedValue(createResolveResult({ dependants: [dependantId] }));

            openPublishDialog([createMockContent('item-1', { hasChildren: true })]);
            await flushInitialReload();

            setPublishDialogDependantItemSelected(dependantId, false);
            setPublishDialogItemWithChildrenSelected(itemId, true);
            await flushDebouncedReload();

            expect($publishDialog.get().excludedItemsWithChildrenIds).toHaveLength(0);
            expect($draftPublishDialogSelection.get().excludedItemsWithChildrenIds).toHaveLength(0);
            expect($publishDialog.get().excludedDependantItemsIds).toHaveLength(0);
            expect($draftPublishDialogSelection.get().excludedDependantItemsIds.map((id) => id.toString())).toEqual([
                'dep-1',
            ]);
            expect($isPublishSelectionSynced.get()).toBe(false);

            cancelDraftPublishDialogSelection();
            expect($draftPublishDialogSelection.get().excludedDependantItemsIds).toHaveLength(0);
            expect($publishDialog.get().excludedItemsWithChildrenIds).toHaveLength(0);
            expect($isPublishSelectionSynced.get()).toBe(true);
        });

        it('should rebase a staged dependant edit onto newly resolved exclusions', async () => {
            $config.setKey('excludeDependencies', true);
            const itemId = new ContentId('item-1');
            const oldDependantId = new ContentId('old-dep');
            const newDependantId = new ContentId('new-dep');
            mockFetchContentSummaries.mockImplementation((ids: ContentId[]) =>
                ids.map((id) => createMockContent(id.toString())),
            );
            mockResolvePublishDependencies.mockImplementation(
                ({
                    excludedIds = [],
                    excludeChildrenIds = [],
                }: {
                    excludedIds?: ContentId[];
                    excludeChildrenIds?: ContentId[];
                }) => {
                    const dependantId = excludeChildrenIds.length > 0 ? newDependantId : oldDependantId;
                    const dependants = excludedIds.some((id) => id.equals(dependantId)) ? [] : [dependantId];
                    return Promise.resolve(createResolveResult({ dependants, publishable: [itemId] }));
                },
            );

            openPublishDialog([createMockContent('item-1', { hasChildren: true })], true);
            await flushInitialReload();
            expect($publishDialog.get().excludedDependantItemsIds.map((id) => id.toString())).toEqual(['old-dep']);

            setPublishDialogDependantItemSelected(oldDependantId, true);
            setPublishDialogItemWithChildrenSelected(itemId, false);
            await flushDebouncedReload();

            expect($publishDialog.get().excludedDependantItemsIds.map((id) => id.toString())).toEqual(['new-dep']);
            expect($draftPublishDialogSelection.get().excludedDependantItemsIds.map((id) => id.toString())).toEqual([
                'new-dep',
            ]);
            expect($isPublishSelectionSynced.get()).toBe(true);
        });

        it('should keep Publish disabled when a children reload fails and recover on retry', async () => {
            const itemId = new ContentId('item-1');
            mockResolvePublishDependencies.mockResolvedValue(createResolveResult({ publishable: [itemId] }));

            openPublishDialog([createMockContent('item-1', { hasChildren: true })]);
            await flushInitialReload();
            expect($isPublishReady.get()).toBe(true);

            mockResolvePublishDependencies.mockResolvedValue(err(new Error('resolve failed')));
            setPublishDialogItemWithChildrenSelected(itemId, true);
            expect($isPublishReady.get()).toBe(false);
            await flushDebouncedReload();

            expect($publishDialog.get().failed).toBe(true);
            expect($isPublishReady.get()).toBe(false);

            mockResolvePublishDependencies.mockResolvedValue(createResolveResult({ publishable: [itemId] }));
            await reloadPublishDialogData();

            expect($publishDialog.get().failed).toBe(false);
            expect($isPublishReady.get()).toBe(true);
        });
    });

    describe('windowed dependant loading', () => {
        afterEach(() => {
            $config.setKey('excludeDependencies', true);
        });

        it('loads dependant summaries in windows while counting all by id', async () => {
            // Auto-exclude off so every dependant stays included; this isolates windowing.
            $config.setKey('excludeDependencies', false);

            const mainId = new ContentId('main-1');
            const dependantIds = Array.from({ length: 40 }, (_, index) => new ContentId(`dep-${index}`));

            mockResolvePublishDependencies.mockResolvedValue(
                createResolveResult({
                    dependants: dependantIds,
                    publishable: [mainId, ...dependantIds],
                }),
            );
            mockFetchContentSummaries.mockImplementation((ids: ContentId[]) =>
                Promise.resolve(ids.map((id) => createMockContent(id.toString()))),
            );

            openPublishDialog([createMockContent('main-1')]);
            await flushInitialReload();

            // Only the first window of summaries is loaded...
            expect($dependantPublishItems.get()).toHaveLength(36);
            expect($hasMoreDependants.get()).toBe(true);

            // ...but the count is id-based, so it includes all dependants plus the main item.
            expect($totalPublishableItems.get()).toBe(41);

            await loadMoreDependants();
            await flushPromises();

            expect($dependantPublishItems.get()).toHaveLength(40);
            expect($hasMoreDependants.get()).toBe(false);
            expect($totalPublishableItems.get()).toBe(41);
        });
    });

    describe('descendants of the main items', () => {
        afterEach(() => {
            $config.setKey('excludeDependencies', true);
        });

        const mockSummaries = (): void => {
            mockFetchContentSummaries.mockImplementation((ids: ContentId[]) =>
                Promise.resolve(ids.map((id) => createMockContent(id.toString()))),
            );
        };

        const mockTree = (childIds: ContentId[], referenceIds: ContentId[]): void => {
            mockFindIdsByParents.mockResolvedValue(ok(new Map([['parent-a', childIds]])));
            mockResolvePublishDependencies.mockImplementation(
                (params: { ids?: ContentId[]; excludeChildrenIds?: ContentId[]; excludedIds?: ContentId[] }) => {
                    const withChildren = (params.excludeChildrenIds ?? []).length === 0;
                    const excluded = (params.excludedIds ?? []).map((id) => id.toString());
                    const dependants = [...(withChildren ? childIds : []), ...referenceIds].filter(
                        (id) => !excluded.includes(id.toString()),
                    );

                    return createResolveResult({
                        dependants,
                        next: referenceIds,
                        publishable: [...(params.ids ?? []), ...dependants],
                    });
                },
            );
            mockSummaries();
        };

        it('should list them apart from the dependencies when the tree is published', async () => {
            const childIds = [new ContentId('child-b'), new ContentId('child-c')];
            const referenceIds = [new ContentId('ref-d')];
            mockTree(childIds, referenceIds);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true })], true);
            await flushInitialReload();

            expect($publishDialog.get().tree).toBe(true);
            expect($descendantPublishItems.get().map((item) => item.id)).toEqual(['child-b', 'child-c']);
            expect($descendantPublishItems.get().every((item) => item.included)).toBe(true);
            expect($dependantPublishItems.get().map((item) => item.id)).toEqual(['ref-d']);
            expect($publishDependantsSelection.get().count).toBe(1);
        });

        it('should list the descendants of every main item right under it', async () => {
            const descendantsOfA = [new ContentId('a-1'), new ContentId('a-2')];
            const descendantsOfX = [new ContentId('x-1')];
            const referenceId = new ContentId('ref-d');
            mockFindIdsByParents.mockResolvedValue(
                ok(
                    new Map([
                        ['parent-a', descendantsOfA],
                        ['parent-x', descendantsOfX],
                    ]),
                ),
            );
            mockResolvePublishDependencies.mockImplementation((params: { ids?: ContentId[] }) =>
                createResolveResult({
                    dependants: [descendantsOfX[0], descendantsOfA[0], referenceId, descendantsOfA[1]],
                    next: [referenceId],
                    publishable: params.ids ?? [],
                }),
            );
            mockSummaries();
            $config.setKey('excludeDependencies', false);

            openPublishDialog(
                [
                    createMockContent('parent-a', { hasChildren: true }),
                    createMockContent('leaf'),
                    createMockContent('parent-x', { hasChildren: true }),
                ],
                true,
            );
            await flushInitialReload();

            expect($primaryPublishRows.get().map((row) => `${row.kind}:${row.item.id}`)).toEqual([
                'main:parent-a',
                'descendant:a-1',
                'descendant:a-2',
                'main:leaf',
                'main:parent-x',
                'descendant:x-1',
            ]);
            expect($dependantPublishItems.get().map((item) => item.id)).toEqual(['ref-d']);
        });

        it('should leave out a main item with nothing to publish in Publish Tree', async () => {
            $config.setKey('excludeDependencies', false);
            mockTree([new ContentId('child-b')], []);

            openPublishDialog(
                [createMockContent('parent-a', { hasChildren: true, isOnline: true }), createMockContent('leaf')],
                true,
            );
            await flushInitialReload();

            expect($primaryPublishRows.get().map((row) => `${row.kind}:${row.item.id}`)).toEqual([
                'descendant:child-b',
                'main:leaf',
            ]);
        });

        it('should keep a main item with nothing to publish outside Publish Tree', async () => {
            mockTree([new ContentId('child-b')], []);

            openPublishDialog(
                [createMockContent('parent-a', { hasChildren: true, isOnline: true }), createMockContent('leaf')],
                false,
            );
            await flushInitialReload();

            expect($primaryPublishRows.get().map((row) => `${row.kind}:${row.item.id}`)).toEqual([
                'main:parent-a',
                'main:leaf',
            ]);
        });

        it('should drop the descendants of a main item once it is unticked and applied', async () => {
            $config.setKey('excludeDependencies', false);
            mockTree([new ContentId('child-b')], []);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true })], true);
            await flushInitialReload();

            setPublishDialogItemSelected(new ContentId('parent-a'), false);
            applyDraftPublishDialogSelection();
            await flushDebouncedReload();

            const rows = $primaryPublishRows.get();
            expect(rows.map((row) => `${row.kind}:${row.item.id}`)).toEqual(['main:parent-a']);
            expect(rows[0].item.included).toBe(false);
        });

        it('should hold back the rows that follow a descendant outside the loaded window', async () => {
            $config.setKey('excludeDependencies', false);

            const childIds = Array.from({ length: 40 }, (_, index) => new ContentId(`child-${index}`));
            mockTree(childIds, []);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true }), createMockContent('leaf')], true);
            await flushInitialReload();

            expect($primaryPublishRows.get()).toHaveLength(37);
            expect($primaryPublishRows.get().some((row) => row.item.id === 'leaf')).toBe(false);

            await loadMoreDescendants();
            await flushPromises();

            expect($primaryPublishRows.get()).toHaveLength(42);
            expect($primaryPublishRows.get().at(-1)?.item.id).toBe('leaf');
        });

        it('should keep the children out of both lists when they are not included', async () => {
            const childIds = [new ContentId('child-b')];
            const referenceIds = [new ContentId('ref-d')];
            mockTree(childIds, referenceIds);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true })]);
            await flushInitialReload();

            expect($publishDialog.get().tree).toBe(false);
            expect($descendantPublishItems.get()).toEqual([]);
            expect($dependantPublishItems.get().map((item) => item.id)).toEqual(['ref-d']);
        });

        it('should list them with the dependencies once the children get included outside Publish Tree', async () => {
            const childIds = [new ContentId('child-b')];
            mockTree(childIds, [new ContentId('ref-d')]);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true }), createMockContent('leaf')]);
            await flushInitialReload();

            setPublishDialogItemWithChildrenSelected(new ContentId('parent-a'), true);
            await flushDebouncedReload();

            expect($primaryPublishRows.get().map((row) => `${row.kind}:${row.item.id}`)).toEqual([
                'main:parent-a',
                'main:leaf',
            ]);
            expect($descendantPublishItems.get()).toEqual([]);
            expect($dependantPublishItems.get().map((item) => item.id)).toEqual(['child-b', 'ref-d']);
            expect($publishDependantsSelection.get().count).toBe(2);
        });

        it('should untick a descendant through the same selection as a dependency', async () => {
            const childIds = [new ContentId('child-b'), new ContentId('child-c')];
            mockTree(childIds, []);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true })], true);
            await flushInitialReload();

            setPublishDialogDependantItemSelected(childIds[0], false);

            expect($isPublishSelectionSynced.get()).toBe(false);
            expect($descendantPublishItems.get().map((item) => item.included)).toEqual([false, true]);
            expect($totalPublishableItems.get()).toBe(2);
        });

        it('should load them in a window of their own', async () => {
            $config.setKey('excludeDependencies', false);

            const childIds = Array.from({ length: 40 }, (_, index) => new ContentId(`child-${index}`));
            const referenceIds = Array.from({ length: 40 }, (_, index) => new ContentId(`ref-${index}`));
            mockTree(childIds, referenceIds);

            openPublishDialog([createMockContent('parent-a', { hasChildren: true })], true);
            await flushInitialReload();

            expect($descendantPublishItems.get()).toHaveLength(36);
            expect($dependantPublishItems.get()).toHaveLength(36);
            expect($hasMoreDescendants.get()).toBe(true);
            expect($hasMoreDependants.get()).toBe(true);

            await loadMoreDescendants();
            await flushPromises();

            expect($descendantPublishItems.get()).toHaveLength(40);
            expect($hasMoreDescendants.get()).toBe(false);
            expect($dependantPublishItems.get()).toHaveLength(36);
            expect($hasMoreDependants.get()).toBe(true);
        });
    });

    describe('batch dependant selection', () => {
        const reqId = new ContentId('req-1');
        const depId = new ContentId('dep-1');

        afterEach(() => {
            $config.setKey('excludeDependencies', true);
        });

        // Min resolve excludes every non-required dependant; the server keeps required ones and
        // reports the rest as "next" (auto-excluded, shown unchecked).
        function mockResolve(allIds: ContentId[], requiredIds: ContentId[] = []): void {
            mockResolvePublishDependencies.mockImplementation(({ excludedIds = [] }: { excludedIds?: ContentId[] }) => {
                const isMinResolve = excludedIds.some((excludedId) => allIds.some((id) => id.equals(excludedId)));
                const nextIds = allIds.filter((id) => !requiredIds.some((req) => req.equals(id)));
                return Promise.resolve(
                    isMinResolve
                        ? createResolveResult({ dependants: requiredIds, required: requiredIds, next: nextIds })
                        : createResolveResult({ dependants: allIds }),
                );
            });
            mockFetchContentSummaries.mockResolvedValue(allIds.map((id) => createMockContent(id.toString())));
        }

        it('reports all selected when no dependants are excluded', async () => {
            $config.setKey('excludeDependencies', false);
            mockResolve([reqId, depId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const selection = $publishDependantsSelection.get();
            expect(selection.count).toBe(2);
            expect(selection.selectionType).toBe('all');
            expect(selection.disabled).toBe(false);
        });

        it('reports none selected when every dependant is auto-excluded', async () => {
            mockResolve([depId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const selection = $publishDependantsSelection.get();
            expect(selection.count).toBe(1);
            expect(selection.selectionType).toBe('none');
            expect(selection.disabled).toBe(false);
        });

        it('reports partial selection when a required dependant is mixed with an excluded one', async () => {
            mockResolve([reqId, depId], [reqId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const selection = $publishDependantsSelection.get();
            expect(selection.count).toBe(2);
            expect(selection.selectionType).toBe('partial');
            expect(selection.disabled).toBe(false);
        });

        it('is checked and disabled when every dependant is mandatory', async () => {
            mockResolve([reqId], [reqId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            const selection = $publishDependantsSelection.get();
            expect(selection.count).toBe(1);
            expect(selection.selectionType).toBe('all');
            expect(selection.disabled).toBe(true);
        });

        it('drops auto-excluded dependants from the count when excluded are hidden', async () => {
            mockResolve([reqId, depId], [reqId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            expect($publishDependantsSelection.get().count).toBe(2);

            togglePublishDialogShowExcluded();

            expect($showPublishDependantsExcluded.get()).toBe(false);
            const selection = $publishDependantsSelection.get();
            expect(selection.count).toBe(1);
            expect(selection.selectionType).toBe('all');
            expect(selection.disabled).toBe(true);
        });

        it('selects every dependant when toggled from a partial or empty selection', async () => {
            mockResolve([depId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            expect($publishDependantsSelection.get().selectionType).toBe('none');

            togglePublishDialogDependantsSelection();

            expect($draftPublishDialogSelection.get().excludedDependantItemsIds).toHaveLength(0);
            expect($publishDependantsSelection.get().selectionType).toBe('all');
        });

        it('deselects every selectable dependant when toggled from a full selection', async () => {
            $config.setKey('excludeDependencies', false);
            const otherId = new ContentId('dep-2');
            mockResolve([depId, otherId]);

            openPublishDialog([createMockContent('item-1')]);
            await flushInitialReload();

            expect($publishDependantsSelection.get().selectionType).toBe('all');

            togglePublishDialogDependantsSelection();

            expect($draftPublishDialogSelection.get().excludedDependantItemsIds).toHaveLength(2);
            expect($publishDependantsSelection.get().selectionType).toBe('none');
        });
    });

    // The issue details dialog borrows this context without opening the dialog and re-sends an equal
    // payload on every store write: neither that nor a real change may blank it out (#11166).
    describe('syncPublishDialogContext', () => {
        const itemId = new ContentId('item-1');
        const dependantId = new ContentId('dep-1');

        beforeEach(() => {
            $config.setKey('excludeDependencies', false);
        });

        async function sync(items: ContentSummary[], excludedDependantIds: ContentId[] = []): Promise<void> {
            await syncPublishDialogContext({
                items,
                // Fresh instances every call, like the issue store hands over.
                excludeChildrenIds: [new ContentId('item-1')],
                excludedDependantIds,
            });
            await flushInitialReload();
        }

        it('should skip the reload when the requested context is unchanged', async () => {
            const item = createMockContent('item-1');

            await sync([item]);

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);
            expect($totalPublishableItems.get()).toBe(1);

            await sync([item]);
            await flushDebouncedReload();

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(1);
            expect($totalPublishableItems.get()).toBe(1);
        });

        it('should re-resolve without tearing the context down when the summaries were refetched', async () => {
            const original = createMockContent('item-1', { displayName: 'Original name' });
            const refetched = createMockContent('item-1', { displayName: 'Refetched name' });

            await sync([original]);

            await sync([refetched]);

            // Patched in place: the count never drops to 0, so the footer does not blink.
            expect($publishDialog.get().items[0].getDisplayName()).toBe('Refetched name');
            expect($totalPublishableItems.get()).toBe(1);

            await flushDebouncedReload();

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
            expect($totalPublishableItems.get()).toBe(1);
        });

        it('should keep the resolved context visible while a changed selection re-resolves', async () => {
            const item = createMockContent('item-1');
            mockResolvePublishDependencies.mockResolvedValueOnce(
                createResolveResult({ dependants: [dependantId], publishable: [itemId] }),
            );

            await sync([item]);

            expect($totalPublishableItems.get()).toBe(1);

            const pendingResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            mockResolvePublishDependencies.mockReturnValueOnce(pendingResolve.promise);

            void sync([item], [dependantId]);
            await flushPromises();

            // In flight: previous checks and items stay on screen instead of emptying out.
            expect($publishDialog.get().items).toHaveLength(1);
            expect($totalPublishableItems.get()).toBe(1);

            pendingResolve.resolve(createResolveResult({ dependants: [dependantId], publishable: [itemId] }));
            await flushPromises(10);

            expect($publishDialog.get().excludedDependantItemsIds).toHaveLength(1);
            expect($totalPublishableItems.get()).toBe(1);
        });

        it('should reset the context when the item set changes', async () => {
            const first = createMockContent('item-1');
            const second = createMockContent('item-2');

            await sync([first]);

            expect($totalPublishableItems.get()).toBe(1);

            const pendingResolve = createDeferredPromise<ReturnType<typeof createResolveResult>>();
            mockResolvePublishDependencies.mockReturnValueOnce(pendingResolve.promise);

            void syncPublishDialogContext({ items: [second] });
            await flushPromises();

            // A different issue is a different context, so this one is torn down before refilling.
            expect($totalPublishableItems.get()).toBe(0);

            pendingResolve.resolve(createResolveResult({ publishable: [new ContentId('item-2')] }));
            await flushPromises(10);

            expect($publishDialog.get().items[0].getId()).toBe('item-2');
            expect($totalPublishableItems.get()).toBe(1);
        });

        it('should tear the context down when the item set becomes empty', async () => {
            await sync([createMockContent('item-1')]);

            expect($totalPublishableItems.get()).toBe(1);

            await sync([]);

            expect($publishDialog.get().items).toHaveLength(0);
            expect($totalPublishableItems.get()).toBe(0);
        });

        it('should re-sync an unchanged context after it was reset', async () => {
            const item = createMockContent('item-1');

            await sync([item]);

            resetPublishDialogContext();
            await sync([item]);

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
            expect($totalPublishableItems.get()).toBe(1);
        });

        it('should re-sync an unchanged context after a failed load', async () => {
            const item = createMockContent('item-1');
            mockResolvePublishDependencies.mockResolvedValueOnce(err(new Error('resolve failed')));

            await sync([item]);

            expect($publishDialog.get().failed).toBe(true);

            await sync([item]);

            expect(mockResolvePublishDependencies).toHaveBeenCalledTimes(2);
            expect($publishDialog.get().failed).toBe(false);
            expect($totalPublishableItems.get()).toBe(1);
        });
    });
});
