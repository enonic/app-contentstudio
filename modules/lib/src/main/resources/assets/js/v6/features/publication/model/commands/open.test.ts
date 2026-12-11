import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import {
    $publicationFields,
    INITIAL_PUBLICATION_FIELDS_STATE,
    type PublicationFieldsStore,
} from '../publicationFields.store';
import { closePublicationDialog, getPublicationDialogSessionId, openPublicationDialog } from './open';

const { mockLoad, mockCancelLoad } = vi.hoisted(() => ({
    mockLoad: vi.fn(),
    mockCancelLoad: vi.fn(),
}));

vi.mock('./load', () => ({
    loadPublicationDialogData: mockLoad,
    cancelPublicationDialogLoad: mockCancelLoad,
}));

const createItem = (id: string): ContentSummary =>
    ({ getId: () => id, getContentId: () => new ContentId(id) }) as unknown as ContentSummary;

const excludeChildrenIds = (): string[] => $publicationDialog.get().excludeChildrenIds.map(String);

const FILLED_FIELDS: PublicationFieldsStore = {
    assignChecked: true,
    assigneeIds: ['user:system:a'],
    assignees: [{ id: 'user:system:a', label: 'User A' }],
    scheduleChecked: true,
    scheduleFrom: new Date('2030-01-01T08:00:00Z'),
    scheduleTo: new Date('2030-02-01T08:00:00Z'),
    scheduleFromError: 'Bad from',
    scheduleToError: 'Bad to',
    scheduleCheckedAt: 1,
    title: 'Title',
    comment: 'Comment',
};

describe('publication dialog open commands', () => {
    beforeEach(() => {
        mockLoad.mockReset();
        mockCancelLoad.mockReset();
        $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE });
        $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('openPublicationDialog', () => {
        it('should open the dialog on the first step with the given items', () => {
            const items = [createItem('a'), createItem('b')];

            openPublicationDialog(items);

            expect($publicationDialog.get()).toMatchObject({ open: true, step: 'items', items });
        });

        it('should leave out the children of every item by default', () => {
            openPublicationDialog([createItem('a'), createItem('b')]);

            expect(excludeChildrenIds()).toEqual(['a', 'b']);
        });

        it('should leave out no children when asked to include them', () => {
            openPublicationDialog([createItem('a'), createItem('b')], true);

            expect(excludeChildrenIds()).toEqual([]);
            expect($publicationDialog.get().tree).toBe(true);
        });

        it('should keep its own copy of the items', () => {
            const items = [createItem('a')];

            openPublicationDialog(items);
            items.push(createItem('b'));

            expect($publicationDialog.get().items).toHaveLength(1);
        });

        it('should drop the state of an earlier run', () => {
            $publicationDialog.set({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                step: 'publishing',
                items: [createItem('a')],
                dependants: [createItem('d')],
                failed: true,
            });
            const items = [createItem('b')];

            openPublicationDialog(items);

            expect($publicationDialog.get()).toEqual({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                open: true,
                items,
                excludeChildrenIds: [new ContentId('b')],
            });
        });

        it('should empty the fields of an earlier run', () => {
            $publicationFields.set({ ...FILLED_FIELDS });

            openPublicationDialog([createItem('a')]);

            expect($publicationFields.get()).toEqual(INITIAL_PUBLICATION_FIELDS_STATE);
        });

        it('should do nothing without items', () => {
            openPublicationDialog([]);

            expect($publicationDialog.get().open).toBe(false);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should do nothing while the dialog is open', () => {
            const items = [createItem('a')];
            openPublicationDialog(items);

            openPublicationDialog([createItem('b')]);

            expect($publicationDialog.get().items).toEqual(items);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should load the dependencies of the items', () => {
            openPublicationDialog([createItem('a')]);

            expect(mockLoad).toHaveBeenCalledOnce();
        });
    });

    describe('closePublicationDialog', () => {
        it('should close the dialog and reset its state', () => {
            $publicationDialog.set({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                open: true,
                step: 'publishing',
                items: [createItem('a')],
                dependants: [createItem('d')],
            });

            closePublicationDialog();

            expect($publicationDialog.get()).toEqual(INITIAL_PUBLICATION_DIALOG_STATE);
        });

        it('should empty the fields', () => {
            $publicationFields.set({ ...FILLED_FIELDS });

            closePublicationDialog();

            expect($publicationFields.get()).toEqual(INITIAL_PUBLICATION_FIELDS_STATE);
        });

        it('should drop a load that is still running', () => {
            closePublicationDialog();

            expect(mockCancelLoad).toHaveBeenCalledOnce();
        });
    });

    describe('getPublicationDialogSessionId', () => {
        it('should change when the dialog is opened and when it is closed', () => {
            const initial = getPublicationDialogSessionId();

            openPublicationDialog([createItem('a')]);
            const opened = getPublicationDialogSessionId();
            closePublicationDialog();
            const closed = getPublicationDialogSessionId();

            expect(new Set([initial, opened, closed]).size).toBe(3);
        });
    });
});
