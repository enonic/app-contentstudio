import { errAsync, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { isMarkAsReadyEcho, joinMarkAsReadyTask, startMarkAsReadyTask } from './markAsReadyTask';

const mocks = vi.hoisted(() => ({
    mockMarkAsReady: vi.fn(),
    mockTrackTask: vi.fn(),
    mockCleanupTask: vi.fn(),
    mockNotifyInfo: vi.fn(),
    mockNotifyWarning: vi.fn(),
    mockNotifyError: vi.fn(),
}));
const { mockMarkAsReady, mockTrackTask, mockCleanupTask, mockNotifyInfo, mockNotifyWarning, mockNotifyError } = mocks;

vi.mock('../../../entities/content/api/publish.api', () => ({ markAsReady: mocks.mockMarkAsReady }));

vi.mock('../../../entities/task', () => ({ trackTask: mocks.mockTrackTask, cleanupTask: mocks.mockCleanupTask }));

vi.mock('../../../shared/notifications', () => ({
    notifyInfo: mocks.mockNotifyInfo,
    notifyWarning: mocks.mockNotifyWarning,
    notifyError: mocks.mockNotifyError,
}));

vi.mock('../../../shared/i18n', () => ({
    i18n: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}));

const createItem = (id: string, name: string): ContentSummary =>
    ({ getContentId: () => new ContentId(id), getDisplayName: () => name }) as unknown as ContentSummary;

const LISTED = [createItem('a', 'Item A'), createItem('b', 'Item B')];

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

let echoRun = 0;

// Starts the task for the given items. Answers what the caller is told at its end.
const start = async (...ids: string[]): Promise<ReturnType<typeof vi.fn>> => {
    const onEnd = vi.fn();
    await startMarkAsReadyTask(toIds(...ids), { listed: LISTED, onEnd });

    return onEnd;
};

// Ends the tracked task the way the server would.
const endTask = (state: string, text = ''): void => {
    const [, config] = mockTrackTask.mock.calls[0];
    config.onComplete(state, text);
};

describe('markAsReadyTask', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockMarkAsReady.mockReturnValue(okAsync('task-1'));
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should start the task, track it and answer its id', async () => {
        const onEnd = vi.fn();

        const taskId = await startMarkAsReadyTask(toIds('a', 'b'), { listed: LISTED, onEnd });

        expect(taskId).toBe('task-1');
        expect(mockMarkAsReady.mock.calls[0][0].map(String)).toEqual(['a', 'b']);
        expect(mockTrackTask).toHaveBeenCalledExactlyOnceWith('task-1', expect.anything());
        expect(mockNotifyInfo).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
    });

    it('should tell the failure and answer nothing when the server refuses the task', async () => {
        mockMarkAsReady.mockReturnValue(errAsync(new Error('refused')));
        const onEnd = vi.fn();

        const taskId = await startMarkAsReadyTask(toIds('a', 'b'), { listed: LISTED, onEnd });

        expect(taskId).toBeUndefined();
        expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('notify.item.markedAsReady.error 2');
        expect(mockTrackTask).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
    });

    it('should tell how many items were marked when the task worked', async () => {
        await start('a', 'b');

        endTask('SUCCESS', '2 items have been marked as ready.');

        expect(mockNotifyInfo).toHaveBeenCalledExactlyOnceWith('notify.item.markedAsReady.multiple 2');
    });

    it('should name the item when a single one was marked', async () => {
        await start('b');

        endTask('SUCCESS');

        expect(mockNotifyInfo).toHaveBeenCalledExactlyOnceWith('notify.item.markedAsReady Item B');
    });

    it('should name an item that is not listed by its id', async () => {
        await start('other');

        endTask('SUCCESS');

        expect(mockNotifyInfo).toHaveBeenCalledExactlyOnceWith('notify.item.markedAsReady other');
    });

    it('should warn with what the task says when only some items were marked', async () => {
        await start('a', 'b');

        endTask('WARNING', 'Item "a" has been marked as ready. Failed to mark 1 item as ready.');

        expect(mockNotifyWarning).toHaveBeenCalledExactlyOnceWith(
            'Item "a" has been marked as ready. Failed to mark 1 item as ready.',
        );
        expect(mockNotifyInfo).not.toHaveBeenCalled();
        expect(mockNotifyError).not.toHaveBeenCalled();
    });

    it('should tell what the task says when it failed', async () => {
        await start('a', 'b');

        endTask('ERROR', 'Failed to mark 2 items as ready.');

        expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('Failed to mark 2 items as ready.');
    });

    it('should tell the failure when a failed task says nothing', async () => {
        await start('a', 'b');

        endTask('ERROR');

        expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('notify.item.markedAsReady.error 2');
    });

    it('should forget the task, then tell the caller that it ended', async () => {
        const onEnd = await start('a');

        endTask('WARNING', 'Nothing to mark as ready.');

        expect(mockCleanupTask).toHaveBeenCalledExactlyOnceWith('task-1');
        expect(onEnd).toHaveBeenCalledOnce();
        expect(mockCleanupTask.mock.invocationCallOrder[0]).toBeLessThan(onEnd.mock.invocationCallOrder[0]);
    });

    describe('isMarkAsReadyEcho', () => {
        // A task of its own for every test: an ended one is remembered for a moment.
        let taskId = '';

        beforeEach(() => {
            vi.useFakeTimers();
            taskId = `echo-${++echoRun}`;
            mockMarkAsReady.mockReturnValue(okAsync(taskId));
        });

        it('should tell a change of the items of a task that has just ended', async () => {
            await start('a', 'b');

            expect(isMarkAsReadyEcho(taskId, toIds('a'))).toBe(false);

            endTask('SUCCESS');

            expect(isMarkAsReadyEcho(taskId, toIds('a'))).toBe(true);
            expect(isMarkAsReadyEcho(taskId, toIds('a', 'b'))).toBe(true);
        });

        it('should not tell a change that has another item, nor one for another task', async () => {
            await start('a', 'b');
            endTask('SUCCESS');

            expect(isMarkAsReadyEcho(taskId, toIds('a', 'x'))).toBe(false);
            expect(isMarkAsReadyEcho('other', toIds('a'))).toBe(false);
            expect(isMarkAsReadyEcho(undefined, toIds('a'))).toBe(false);
        });

        it('should forget the task a moment after its end', async () => {
            await start('a');
            endTask('SUCCESS');

            vi.advanceTimersByTime(3000);

            expect(isMarkAsReadyEcho(taskId, toIds('a'))).toBe(false);
        });
    });

    describe('joinMarkAsReadyTask', () => {
        // Ends the task started last.
        const endLastTask = (): void => mockTrackTask.mock.calls.at(-1)[1].onComplete('SUCCESS', '');

        beforeEach(() => {
            mockMarkAsReady.mockReturnValue(okAsync(`join-${++echoRun}`));
        });

        it('should answer the running task that marks one of the items and tell its end', async () => {
            const onStarterEnd = await start('a', 'b');
            const onEnd = vi.fn();

            const taskId = joinMarkAsReadyTask(toIds('x', 'b'), onEnd);

            expect(taskId).toBe(`join-${echoRun}`);
            expect(onEnd).not.toHaveBeenCalled();

            endLastTask();

            expect(onStarterEnd).toHaveBeenCalledOnce();
            expect(onEnd).toHaveBeenCalledOnce();
        });

        it('should answer nothing when no running task marks any of the items', async () => {
            await start('a', 'b');
            const onEnd = vi.fn();

            expect(joinMarkAsReadyTask(toIds('x'), onEnd)).toBeUndefined();

            endLastTask();

            expect(onEnd).not.toHaveBeenCalled();
        });

        it('should answer nothing once the task has ended', async () => {
            await start('a');
            endLastTask();

            expect(joinMarkAsReadyTask(toIds('a'), vi.fn())).toBeUndefined();
        });
    });
});
