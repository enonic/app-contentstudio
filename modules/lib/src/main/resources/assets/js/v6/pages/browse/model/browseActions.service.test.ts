import { atom } from 'nanostores';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentSummary } from '../../../../app/content/ContentSummary';

const mocks = vi.hoisted(() => ({
    fetchPermittedActions: vi.fn(),
    fetchAllowsChildContent: vi.fn(),
    hasUnpublishedChildren: vi.fn(),
    needsUnpublishedChildrenCheck: vi.fn(),
    handleError: vi.fn(),
    projectChangedHandlers: [] as (() => void)[],
}));

const stores = vi.hoisted(
    () =>
        ({}) as {
            $currentItems: ReturnType<typeof atom<ContentSummary[]>>;
            $noProjectMode: ReturnType<typeof atom<boolean>>;
        },
);

vi.mock('../../../entities/content', async () => {
    const { atom: createAtom } = await import('nanostores');
    stores.$currentItems = createAtom<ContentSummary[]>([]);

    return {
        $currentItems: stores.$currentItems,
        hasUnpublishedChildren: mocks.hasUnpublishedChildren,
    };
});

vi.mock('../../../entities/content/api/permittedActions.api', () => ({
    fetchPermittedActions: mocks.fetchPermittedActions,
}));

vi.mock('../../../entities/schema', () => ({
    fetchAllowsChildContent: mocks.fetchAllowsChildContent,
    clearAllowsChildContentCache: vi.fn(),
}));

vi.mock('../../../entities/application', () => ({
    onApplicationEvent: () => () => undefined,
}));

vi.mock('../../../entities/project', async () => {
    const { atom: createAtom } = await import('nanostores');

    stores.$noProjectMode = createAtom(false);

    return {
        $noProjectMode: stores.$noProjectMode,
        onActiveProjectChanged: (handler: () => void) => {
            mocks.projectChangedHandlers.push(handler);
            return () => undefined;
        },
    };
});

vi.mock('../../../shared/notifications', () => ({
    handleError: mocks.handleError,
    notifyWarning: vi.fn(),
}));

vi.mock('./browseActions.store', async () => {
    const { atom: createAtom } = await import('nanostores');

    return {
        $browseActionFacts: createAtom({ items: [], permissions: [] }),
        needsChildrenAllowedCheck: ({ items }: { items: unknown[] }) => items.length === 1,
        needsUnpublishedChildrenCheck: mocks.needsUnpublishedChildrenCheck,
    };
});

import { emitContentMoved, emitContentPublished } from '../../../shared/socket/socket.store';
import { start, stop } from './browseActions.service';
import { $browseActionFacts } from './browseActions.store';

const createItem = (id: string): ContentSummary =>
    ({
        getId: () => id,
        getContentId: () => id,
        getType: () => ({ toString: () => 'app:type', getLocalName: () => 'type' }),
    }) as unknown as ContentSummary;

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('browseActions.service', () => {
    beforeEach(() => {
        stores.$currentItems.set([]);
        stores.$noProjectMode.set(false);
        $browseActionFacts.set({ items: [], permissions: [] });
        mocks.fetchPermittedActions.mockReset().mockReturnValue(okAsync(['CREATE']));
        mocks.fetchAllowsChildContent.mockReset().mockReturnValue(okAsync(true));
        mocks.hasUnpublishedChildren.mockReset().mockReturnValue(okAsync(new Map()));
        mocks.needsUnpublishedChildrenCheck.mockReset().mockReturnValue(false);
        mocks.handleError.mockReset();
        mocks.projectChangedHandlers.length = 0;
    });

    afterEach(() => {
        stop();
    });

    it('should check the root permissions on start', async () => {
        start();
        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenCalledWith([], ['CREATE']);
        expect($browseActionFacts.get()).toEqual({ items: [], permissions: ['CREATE'] });
    });

    it('should check the item permissions and the content type when the current items change', async () => {
        start();
        const item = createItem('a');
        mocks.fetchPermittedActions.mockReturnValue(okAsync(['CREATE', 'MODIFY']));
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));

        stores.$currentItems.set([item]);
        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenLastCalledWith(['a'], ['CREATE', 'DELETE', 'PUBLISH', 'MODIFY']);
        expect(mocks.fetchAllowsChildContent).toHaveBeenCalledWith('app:type');
        expect($browseActionFacts.get()).toEqual({
            items: [item],
            permissions: ['CREATE', 'MODIFY'],
            childrenAllowed: false,
        });
    });

    const holdChildrenAnswer = (): ((result: Map<string, boolean>) => void) => {
        let resolveChildren: (result: Map<string, boolean>) => void = () => undefined;
        mocks.needsUnpublishedChildrenCheck.mockReturnValue(true);
        mocks.hasUnpublishedChildren.mockReturnValueOnce(
            ResultAsync.fromSafePromise(new Promise<Map<string, boolean>>((resolve) => (resolveChildren = resolve))),
        );

        return (result) => resolveChildren(result);
    };

    it('should write the permissions as they arrive, and the unpublished children answer after', async () => {
        start();
        await flush();
        const item = createItem('a');
        const answerChildren = holdChildrenAnswer();
        mocks.fetchPermittedActions.mockReturnValue(okAsync(['CREATE', 'PUBLISH']));

        stores.$currentItems.set([item]);
        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenLastCalledWith(['a'], ['CREATE', 'DELETE', 'PUBLISH', 'MODIFY']);
        expect(mocks.hasUnpublishedChildren).toHaveBeenCalledWith(['a']);
        expect($browseActionFacts.get()).toMatchObject({ items: [item], permissions: ['CREATE', 'PUBLISH'] });
        expect($browseActionFacts.get().hasUnpublishedChildren).toBeUndefined();

        answerChildren(new Map([['a', true]]));
        await flush();

        expect($browseActionFacts.get().hasUnpublishedChildren).toBe(true);
    });

    it('should drop the unpublished children answer for items that are no longer current', async () => {
        start();
        const answerChildren = holdChildrenAnswer();
        stores.$currentItems.set([createItem('stale')]);
        await flush();

        mocks.needsUnpublishedChildrenCheck.mockReturnValue(false);
        stores.$currentItems.set([createItem('current')]);
        await flush();
        answerChildren(new Map([['stale', true]]));
        await flush();

        expect($browseActionFacts.get().hasUnpublishedChildren).toBeUndefined();
    });

    it('should keep the last unpublished children answer while the same items are read again', async () => {
        vi.useFakeTimers();
        start();
        const item = createItem('a');
        mocks.needsUnpublishedChildrenCheck.mockReturnValue(true);
        mocks.hasUnpublishedChildren.mockReturnValue(okAsync(new Map([['a', true]])));
        stores.$currentItems.set([item]);
        await vi.advanceTimersByTimeAsync(0);
        const answerChildren = holdChildrenAnswer();

        emitContentPublished([createItem('child')]);
        await vi.advanceTimersByTimeAsync(300);

        expect($browseActionFacts.get().hasUnpublishedChildren).toBe(true);

        answerChildren(new Map([['a', false]]));
        await vi.advanceTimersByTimeAsync(0);

        expect($browseActionFacts.get().hasUnpublishedChildren).toBe(false);
        vi.useRealTimers();
    });

    it('should not ask for unpublished children when the items do not need it', async () => {
        start();

        stores.$currentItems.set([createItem('a')]);
        await flush();

        expect(mocks.hasUnpublishedChildren).not.toHaveBeenCalled();
        expect($browseActionFacts.get().hasUnpublishedChildren).toBeUndefined();
    });

    it('should still write the permissions, and count on unpublished children, when their check fails', async () => {
        start();
        const item = createItem('a');
        const error = new Error('failed');
        mocks.needsUnpublishedChildrenCheck.mockReturnValue(true);
        mocks.fetchPermittedActions.mockReturnValue(okAsync(['CREATE', 'PUBLISH']));
        mocks.hasUnpublishedChildren.mockReturnValue(errAsync(error));

        stores.$currentItems.set([item]);
        await flush();

        expect(mocks.handleError).toHaveBeenCalledWith(error);
        expect($browseActionFacts.get().items).toEqual([item]);
        expect($browseActionFacts.get().permissions).toEqual(['CREATE', 'PUBLISH']);
        expect($browseActionFacts.get().hasUnpublishedChildren).toBe(true);
    });

    it('should not ask again when the store hands out the same items in a new array', async () => {
        start();
        const item = createItem('a');
        stores.$currentItems.set([item]);
        await flush();
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        stores.$currentItems.set([item]);
        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls);
    });

    it('should drop the answer for items that are no longer current', async () => {
        start();
        await flush();
        let resolveStale: (permissions: string[]) => void = () => undefined;
        mocks.fetchPermittedActions.mockReturnValueOnce(
            ResultAsync.fromSafePromise(new Promise<string[]>((resolve) => (resolveStale = resolve))),
        );
        const stale = createItem('stale');
        const current = createItem('current');

        stores.$currentItems.set([stale]);
        mocks.fetchPermittedActions.mockReturnValue(okAsync(['CREATE']));
        stores.$currentItems.set([current]);
        await flush();
        resolveStale(['CREATE', 'DELETE', 'PUBLISH', 'MODIFY']);
        await flush();

        expect($browseActionFacts.get().items).toEqual([current]);
        expect($browseActionFacts.get().permissions).toEqual(['CREATE']);
    });

    it('should ask again after a content change elsewhere while something is current', async () => {
        vi.useFakeTimers();
        start();
        stores.$currentItems.set([createItem('parent')]);
        await vi.advanceTimersByTimeAsync(0);
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        emitContentPublished([createItem('child')]);
        emitContentPublished([createItem('other-child')]);
        await vi.advanceTimersByTimeAsync(300);

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls + 1);
        vi.useRealTimers();
    });

    it('should ignore content changes while nothing is current', async () => {
        vi.useFakeTimers();
        start();
        await vi.advanceTimersByTimeAsync(0);
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        emitContentPublished([createItem('child')]);
        await vi.advanceTimersByTimeAsync(300);

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls);
        vi.useRealTimers();
    });

    it('should ask again after content is moved', async () => {
        vi.useFakeTimers();
        start();
        stores.$currentItems.set([createItem('parent')]);
        await vi.advanceTimersByTimeAsync(0);
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        emitContentMoved([]);
        await vi.advanceTimersByTimeAsync(300);

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls + 1);
        vi.useRealTimers();
    });

    it('should ask again when the active project changes, once the switch is complete', async () => {
        start();
        await flush();
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        mocks.projectChangedHandlers.forEach((handler) => handler());

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls);

        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls + 1);
    });

    it('should ask for the first project that appears after there was none', async () => {
        stores.$noProjectMode.set(true);
        start();
        await flush();
        const calls = mocks.fetchPermittedActions.mock.calls.length;

        // The project store notifies the handlers first and leaves the no-project mode after.
        mocks.projectChangedHandlers.forEach((handler) => handler());
        stores.$noProjectMode.set(false);
        await flush();

        expect(mocks.fetchPermittedActions).toHaveBeenCalledTimes(calls + 1);
    });
});
