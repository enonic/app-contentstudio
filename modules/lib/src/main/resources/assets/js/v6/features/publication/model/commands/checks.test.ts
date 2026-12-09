import { errAsync, okAsync } from 'neverthrow';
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

const { mockLoad, mockMarkAsReady, mockNotifyInfo, mockNotifyError } = vi.hoisted(() => ({
    mockLoad: vi.fn(),
    mockMarkAsReady: vi.fn(),
    mockNotifyInfo: vi.fn(),
    mockNotifyError: vi.fn(),
}));

vi.mock('./load', () => ({ loadPublicationDialogData: mockLoad, cancelPublicationDialogLoad: vi.fn() }));

vi.mock('../../../../entities/content/api/publish.api', () => ({ markAsReady: mockMarkAsReady }));

vi.mock('../../../../shared/notifications', () => ({ notifyInfo: mockNotifyInfo, notifyError: mockNotifyError }));

vi.mock('../../../../shared/i18n', () => ({
    i18n: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}));

const createItem = (id: string, name: string): ContentSummary =>
    ({ getContentId: () => new ContentId(id), getDisplayName: () => name }) as unknown as ContentSummary;

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

const excludedIds = (): string[] => $publicationDialog.get().excludedDependantIds.map(String);

const appliedExcludedIds = (): string[] => $publicationDialog.get().appliedExcludedDependantIds.map(String);

describe('publication dialog checks commands', () => {
    beforeEach(() => {
        mockLoad.mockReset();
        mockMarkAsReady.mockReset();
        mockNotifyInfo.mockReset();
        mockNotifyError.mockReset();
        mockMarkAsReady.mockReturnValue(okAsync(undefined));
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
        it('should mark the in progress items as ready and load again', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('main', 'd0'));

            await markPublicationInProgressAsReady();

            expect(mockMarkAsReady.mock.calls[0][0].map(String)).toEqual(['main', 'd0']);
            expect(mockNotifyInfo).toHaveBeenCalledWith('notify.item.markedAsReady.multiple 2');
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should name the item when it is a single one', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('main'));

            await markPublicationInProgressAsReady();

            expect(mockNotifyInfo).toHaveBeenCalledWith('notify.item.markedAsReady Main');
        });

        it('should show the dialog as loading while the items are marked', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            const marking = markPublicationInProgressAsReady();

            expect($publicationDialog.get().loading).toBe(true);
            await marking;
        });

        it('should tell the failure and stop loading when the items cannot be marked', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));
            mockMarkAsReady.mockReturnValue(errAsync(new Error('boom')));

            await markPublicationInProgressAsReady();

            expect(mockNotifyError).toHaveBeenCalledWith('notify.item.markedAsReady.error 1');
            expect($publicationDialog.get().loading).toBe(false);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should leave the dialog alone when it was closed meanwhile', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            const marking = markPublicationInProgressAsReady();
            closePublicationDialog();
            await marking;

            expect(mockNotifyInfo).not.toHaveBeenCalled();
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should leave the dialog alone when it was opened again meanwhile', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('d0'));

            const marking = markPublicationInProgressAsReady();
            closePublicationDialog();
            openPublicationDialog([createItem('other', 'Other')]);
            mockLoad.mockReset();
            await marking;

            expect(mockNotifyInfo).not.toHaveBeenCalled();
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should still load again when the items were replaced by newer versions meanwhile', async () => {
            $publicationDialog.setKey('inProgressIds', toIds('main'));

            const marking = markPublicationInProgressAsReady();
            $publicationDialog.setKey('items', [createItem('main', 'Main')]);
            await marking;

            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing while loading or when nothing is in progress', async () => {
            await markPublicationInProgressAsReady();

            $publicationDialog.setKey('inProgressIds', toIds('d0'));
            $publicationDialog.setKey('loading', true);
            await markPublicationInProgressAsReady();

            expect(mockMarkAsReady).not.toHaveBeenCalled();
        });
    });
});
