import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { start, stop } from './browsePreview.service';

const mocks = vi.hoisted(() => ({
    updateBrowsePreview: vi.fn(),
    refreshBrowsePreview: vi.fn(),
    renderBrowsePreviewWith: vi.fn(),
    resetBrowsePreview: vi.fn(),
    syncBrowsePreviewLoading: vi.fn(),
    hasCurrentItems: vi.fn(),
    projectChangedHandlers: [] as (() => void)[],
    repositoryHandlers: [] as ((event: { isRestored: () => boolean }) => void)[],
}));

type Atom<T> = import('nanostores').WritableAtom<T>;

const stores = vi.hoisted(
    () =>
        ({}) as {
            $currentIds: Atom<string[]>;
            $contentUpdated: Atom<unknown>;
            $contentPermissionsUpdated: Atom<unknown>;
        },
);

vi.mock('./browsePreview.store', () => ({
    updateBrowsePreview: mocks.updateBrowsePreview,
    refreshBrowsePreview: mocks.refreshBrowsePreview,
    renderBrowsePreviewWith: mocks.renderBrowsePreviewWith,
    resetBrowsePreview: mocks.resetBrowsePreview,
    syncBrowsePreviewLoading: mocks.syncBrowsePreviewLoading,
}));

vi.mock('../../../entities/content', async () => {
    const { atom } = await import('nanostores');
    stores.$currentIds = atom<string[]>([]);

    return { $currentIds: stores.$currentIds, hasCurrentItems: mocks.hasCurrentItems };
});

vi.mock('../../../entities/project', () => ({
    onActiveProjectChanged: (handler: () => void) => {
        mocks.projectChangedHandlers.push(handler);
        return () => undefined;
    },
}));

vi.mock('../../../shared/socket/socket.store', async () => {
    const { atom } = await import('nanostores');
    stores.$contentUpdated = atom<unknown>(null);
    stores.$contentPermissionsUpdated = atom<unknown>(null);

    return {
        $contentCreated: atom(null),
        $contentUpdated: stores.$contentUpdated,
        $contentDeleted: atom(null),
        $contentArchived: atom(null),
        $contentMoved: atom(null),
        $contentPublished: atom(null),
        $contentUnpublished: atom(null),
        $contentDuplicated: atom(null),
        $contentPermissionsUpdated: stores.$contentPermissionsUpdated,
    };
});

vi.mock('../../../widgets/inspectors/model/liveViewWidgets.store', async () => {
    const { atom } = await import('nanostores');

    return { $activeWidget: atom(undefined) };
});

vi.mock('../../../widgets/preview-panel/model/previewPanel.store', async () => {
    const { atom } = await import('nanostores');

    return { $previewRefreshRequested: atom(0) };
});

vi.mock('../../../widgets/preview-panel/model/previewResolution.store', async () => {
    const { atom } = await import('nanostores');

    return { $previewResolution: atom({ pending: false }) };
});

vi.mock('@enonic/lib-admin-ui/content/event/RepositoryEvent', () => ({
    RepositoryEvent: {
        on: (handler: (event: { isRestored: () => boolean }) => void) => mocks.repositoryHandlers.push(handler),
        un: (handler: (event: { isRestored: () => boolean }) => void) => {
            mocks.repositoryHandlers.splice(mocks.repositoryHandlers.indexOf(handler), 1);
        },
    },
}));

function select(...ids: string[]): void {
    stores.$currentIds.set(ids);
}

describe('browsePreview.service', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        mocks.projectChangedHandlers.length = 0;
        mocks.hasCurrentItems.mockReturnValue(true);
        stores.$currentIds.set([]);
        stores.$contentUpdated.set(null);
        start();
    });

    afterEach(() => {
        stop();
        vi.useRealTimers();
    });

    describe('selection', () => {
        it('updates the preview 50 ms after the selection changed', () => {
            select('a');

            vi.advanceTimersByTime(49);
            expect(mocks.updateBrowsePreview).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledOnce();
        });

        it('updates once when one click changes the selection twice', () => {
            select();
            select('b');

            vi.advanceTimersByTime(50);

            expect(mocks.updateBrowsePreview).toHaveBeenCalledOnce();
        });

        it('waits 250 ms after the last change while the selection keeps changing', () => {
            select('a');
            vi.advanceTimersByTime(50);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledTimes(1);

            select('b');
            vi.advanceTimersByTime(100);
            select('c');
            vi.advanceTimersByTime(50);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledTimes(1);

            vi.advanceTimersByTime(249);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledTimes(1);

            vi.advanceTimersByTime(1);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledTimes(2);
        });

        it('updates at once again after the selection was stable for 250 ms', () => {
            select('a');
            vi.advanceTimersByTime(50 + 250);

            select('b');
            vi.advanceTimersByTime(50);

            expect(mocks.updateBrowsePreview).toHaveBeenCalledTimes(2);
        });
    });

    describe('content changes', () => {
        it('updates the preview 300 ms after the last content change', () => {
            stores.$contentUpdated.set({ timestamp: 1 });
            vi.advanceTimersByTime(200);
            stores.$contentPermissionsUpdated.set({ timestamp: 2 });

            vi.advanceTimersByTime(299);
            expect(mocks.updateBrowsePreview).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(mocks.updateBrowsePreview).toHaveBeenCalledOnce();
        });

        it('ignores content changes while nothing is selected', () => {
            mocks.hasCurrentItems.mockReturnValue(false);

            stores.$contentUpdated.set({ timestamp: 1 });
            vi.advanceTimersByTime(300);

            expect(mocks.updateBrowsePreview).not.toHaveBeenCalled();
        });
    });

    it('updates the preview when the repository is restored', () => {
        mocks.repositoryHandlers.forEach((handler) => handler({ isRestored: () => false }));
        expect(mocks.updateBrowsePreview).not.toHaveBeenCalled();

        mocks.repositoryHandlers.forEach((handler) => handler({ isRestored: () => true }));
        expect(mocks.updateBrowsePreview).toHaveBeenCalledOnce();
    });

    it('updates the preview when the project changes', () => {
        mocks.projectChangedHandlers.forEach((handler) => handler());

        expect(mocks.updateBrowsePreview).toHaveBeenCalledOnce();
    });

    it('drops the pending updates when it stops', () => {
        select('a');
        stores.$contentUpdated.set({ timestamp: 1 });

        stop();
        vi.advanceTimersByTime(1000);

        expect(mocks.updateBrowsePreview).not.toHaveBeenCalled();
        expect(mocks.resetBrowsePreview).toHaveBeenCalledOnce();
        expect(mocks.repositoryHandlers).toHaveLength(0);
    });
});
