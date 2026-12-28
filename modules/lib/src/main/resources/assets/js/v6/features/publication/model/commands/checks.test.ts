import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import { closePublicationDialog, openPublicationDialog } from './open';
import {
    excludePublicationInProgress,
    excludePublicationInvalid,
    excludePublicationNotPublishable,
    markPublicationInProgressAsReady,
} from './checks';

const { mockLoad, mockStartMarkAsReadyTask } = vi.hoisted(() => ({
    mockLoad: vi.fn(),
    mockStartMarkAsReadyTask: vi.fn(),
}));

vi.mock('./load', () => ({ loadPublicationDialogData: mockLoad, cancelPublicationDialogLoad: vi.fn() }));

vi.mock('../../../shared/publication/markAsReadyTask', () => ({ startMarkAsReadyTask: mockStartMarkAsReadyTask }));

const createItem = (id: string, name: string): ContentSummary =>
    ({ getContentId: () => new ContentId(id), getDisplayName: () => name }) as unknown as ContentSummary;

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

const excludedIds = (): string[] => $publicationDialog.get().excludedDependantIds.map(String);

const appliedExcludedIds = (): string[] => $publicationDialog.get().appliedExcludedDependantIds.map(String);

// Ends the task that marks as ready the way the server would.
const endMarkAsReadyTask = (): void => {
    const [, params] = mockStartMarkAsReadyTask.mock.calls[0];
    params.onEnd();
};

describe('publication dialog checks commands', () => {
    beforeEach(() => {
        mockLoad.mockReset();
        mockStartMarkAsReadyTask.mockReset();
        mockStartMarkAsReadyTask.mockResolvedValue('task-1');
        $publicationDialog.set({
            ...INITIAL_PUBLICATION_DIALOG_STATE,
            open: true,
            items: [createItem('main', 'Main')],
            dependantIds: toIds('d0', 'd1', 'd2'),
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('excludePublicationInProgress', () => {
        it('should untick the in progress dependencies, apply it and load again', () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0', 'd2'));

            excludePublicationInProgress();

            expect(excludedIds()).toEqual(['d0', 'd2']);
            expect(appliedExcludedIds()).toEqual(['d0', 'd2']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should keep the dependencies that are excluded already', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('d1'));
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('d1'));
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            excludePublicationInProgress();

            expect(excludedIds()).toEqual(['d1', 'd0']);
            expect(appliedExcludedIds()).toEqual(['d1', 'd0']);
        });

        it('should leave a main item alone and untick the others', () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0', 'main'));

            excludePublicationInProgress();

            expect(excludedIds()).toEqual(['d0']);
            expect(appliedExcludedIds()).toEqual(['d0']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should leave a required dependency alone and untick the others', () => {
            $publicationDialog.setKey('requiredDependantIds', toIds('d0'));
            $publicationDialog.setKey('inProgressIds', toIds('d0', 'd1'));

            excludePublicationInProgress();

            expect(excludedIds()).toEqual(['d1']);
            expect(appliedExcludedIds()).toEqual(['d1']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing when none of them can be unticked', () => {
            $publicationDialog.setKey('requiredDependantIds', toIds('d0'));
            $publicationDialog.setKey('inProgressIds', toIds('d0', 'main'));

            excludePublicationInProgress();

            expect(excludedIds()).toEqual([]);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should do nothing when nothing is in progress', () => {
            excludePublicationInProgress();

            expect(mockLoad).not.toHaveBeenCalled();
        });
    });

    describe('excludePublicationInvalid', () => {
        it('should untick the invalid dependencies, apply it and load again', () => {
            $publicationDialog.setKey('invalidIds', toIds('d1'));

            excludePublicationInvalid();

            expect(excludedIds()).toEqual(['d1']);
            expect(appliedExcludedIds()).toEqual(['d1']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should untick only the invalid items that can be unticked', () => {
            $publicationDialog.setKey('invalidIds', toIds('d1', 'main'));

            excludePublicationInvalid();

            expect(excludedIds()).toEqual(['d1']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing when no invalid item can be unticked', () => {
            $publicationDialog.setKey('invalidIds', toIds('main'));

            excludePublicationInvalid();

            expect(excludedIds()).toEqual([]);
            expect(mockLoad).not.toHaveBeenCalled();
        });
    });

    describe('excludePublicationNotPublishable', () => {
        it('should untick the dependencies the user cannot publish, apply it and load again', () => {
            $publicationDialog.setKey('notPublishableIds', toIds('d2'));

            excludePublicationNotPublishable();

            expect(excludedIds()).toEqual(['d2']);
            expect(appliedExcludedIds()).toEqual(['d2']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should untick only those of them that can be unticked', () => {
            $publicationDialog.setKey('notPublishableIds', toIds('d2', 'main'));

            excludePublicationNotPublishable();

            expect(excludedIds()).toEqual(['d2']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing when none of them can be unticked', () => {
            $publicationDialog.setKey('notPublishableIds', toIds('main'));

            excludePublicationNotPublishable();

            expect(excludedIds()).toEqual([]);
            expect(mockLoad).not.toHaveBeenCalled();
        });
    });

    describe('markPublicationInProgressAsReady', () => {
        it('should start the task for the in progress items, with the items on screen', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('main', 'd0'));

            await markPublicationInProgressAsReady();

            const [ids, params] = mockStartMarkAsReadyTask.mock.calls[0];
            expect(ids.map(String)).toEqual(['main', 'd0']);
            expect(params.listed.map((item: ContentSummary) => item.getDisplayName())).toEqual(['Main']);
        });

        it('should show the dialog as loading until the task ends, then load again', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            await markPublicationInProgressAsReady();

            expect($publicationDialog.get()).toMatchObject({
                loading: true,
                markingAsReady: true,
                markAsReadyTaskId: 'task-1',
            });
            expect(mockLoad).not.toHaveBeenCalled();

            endMarkAsReadyTask();

            expect($publicationDialog.get()).toMatchObject({ markingAsReady: false, markAsReadyTaskId: undefined });
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should show as marking before the server has taken the task', () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            void markPublicationInProgressAsReady();

            expect($publicationDialog.get()).toMatchObject({ markingAsReady: true, markAsReadyTaskId: undefined });
        });

        it('should stop loading when the task cannot be started', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));
            mockStartMarkAsReadyTask.mockResolvedValue(undefined);

            await markPublicationInProgressAsReady();

            expect($publicationDialog.get()).toMatchObject({ loading: false, markingAsReady: false });
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should leave the dialog alone when it was closed before the task ended', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            await markPublicationInProgressAsReady();
            closePublicationDialog();
            endMarkAsReadyTask();

            expect($publicationDialog.get().open).toBe(false);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should leave the dialog alone when it was opened again before the task ended', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            await markPublicationInProgressAsReady();
            closePublicationDialog();
            openPublicationDialog([createItem('other', 'Other')]);
            mockLoad.mockReset();
            endMarkAsReadyTask();

            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should leave the dialog alone when it was opened again before a task that cannot be started', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));
            mockStartMarkAsReadyTask.mockResolvedValue(undefined);

            const marking = markPublicationInProgressAsReady();
            closePublicationDialog();
            openPublicationDialog([createItem('other', 'Other')]);
            $publicationDialog.setKey('loading', true);
            await marking;

            expect($publicationDialog.get().loading).toBe(true);
        });

        it('should do nothing while loading or when nothing is in progress', async () => {
            await markPublicationInProgressAsReady();

            $publicationDialog.setKey('inProgressIds', toIds('d0'));
            $publicationDialog.setKey('loading', true);
            await markPublicationInProgressAsReady();

            expect(mockStartMarkAsReadyTask).not.toHaveBeenCalled();
        });
    });
});
