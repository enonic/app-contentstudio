import { errAsync, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import { startPublishTask, trackPublishTask } from './publishTask';

const mocks = vi.hoisted(() => ({
    mockPublishContent: vi.fn(),
    mockTrackTask: vi.fn(),
    mockCleanupTask: vi.fn(),
    mockNotifySuccess: vi.fn(),
    mockNotifyError: vi.fn(),
}));
const { mockPublishContent, mockTrackTask, mockCleanupTask, mockNotifySuccess, mockNotifyError } = mocks;

vi.mock('../../../entities/content/api/publish.api', () => ({ publishContent: mocks.mockPublishContent }));

vi.mock('../../../entities/task', () => ({ trackTask: mocks.mockTrackTask, cleanupTask: mocks.mockCleanupTask }));

vi.mock('../../../shared/notifications', () => ({
    notifySuccess: mocks.mockNotifySuccess,
    notifyError: mocks.mockNotifyError,
}));

vi.mock('../../../shared/i18n', () => ({
    i18n: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}));

const PARAMS = { ids: [new ContentId('main')] };

// Ends the tracked task the way the server would.
const endTask = (state: string, text = ''): void => {
    const [, config] = mockTrackTask.mock.calls[0];
    config.onComplete(state, text);
};

describe('publishTask', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('startPublishTask', () => {
        it('should answer the id of the task', async () => {
            mockPublishContent.mockReturnValue(okAsync('task-1'));

            expect(await startPublishTask(PARAMS)).toBe('task-1');
            expect(mockPublishContent).toHaveBeenCalledExactlyOnceWith(PARAMS);
        });

        it('should answer nothing when the server refuses', async () => {
            mockPublishContent.mockReturnValue(errAsync(new Error('refused')));

            expect(await startPublishTask(PARAMS)).toBeUndefined();
        });

        it('should answer nothing when the call breaks', async () => {
            mockPublishContent.mockImplementation(() => {
                throw new Error('broken');
            });

            expect(await startPublishTask(PARAMS)).toBeUndefined();
        });
    });

    describe('trackPublishTask', () => {
        const track = (params: { scheduled?: boolean; count?: number } = {}): ReturnType<typeof vi.fn> => {
            const onEnd = vi.fn();
            trackPublishTask('task-1', { scheduled: false, count: 1, name: 'Main', ...params, onEnd });

            return onEnd;
        };

        it('should track the task and tell nothing until it ends', () => {
            const onEnd = track();

            expect(mockTrackTask).toHaveBeenCalledExactlyOnceWith('task-1', expect.anything());
            expect(mockNotifySuccess).not.toHaveBeenCalled();
            expect(onEnd).not.toHaveBeenCalled();
        });

        it.each([
            { scheduled: false, count: 1, text: 'dialog.publish.success.single Main' },
            { scheduled: false, count: 3, text: 'dialog.publish.success.multiple 3' },
            { scheduled: true, count: 1, text: 'dialog.publication.scheduled.single Main' },
            { scheduled: true, count: 3, text: 'dialog.publication.scheduled.multiple 3' },
        ])('should tell that it worked: $text', ({ scheduled, count, text }) => {
            track({ scheduled, count });

            endTask('SUCCESS');

            expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith(text);
            expect(mockNotifyError).not.toHaveBeenCalled();
        });

        it('should tell what the task says when it failed', () => {
            track();

            endTask('ERROR', 'No access');

            expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('No access');
            expect(mockNotifySuccess).not.toHaveBeenCalled();
        });

        it('should forget the task, then tell the caller how it ended', () => {
            const onEnd = track();

            endTask('ERROR', 'No access');

            expect(mockCleanupTask).toHaveBeenCalledExactlyOnceWith('task-1');
            expect(onEnd).toHaveBeenCalledExactlyOnceWith('ERROR');
            expect(mockCleanupTask.mock.invocationCallOrder[0]).toBeLessThan(onEnd.mock.invocationCallOrder[0]);
        });
    });
});
