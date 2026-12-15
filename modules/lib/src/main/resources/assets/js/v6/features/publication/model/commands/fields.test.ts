import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import {
    $publicationAction,
    $publicationFields,
    $publicationSummaryDetails,
    INITIAL_PUBLICATION_FIELDS_STATE,
} from '../publicationFields.store';
import {
    setPublicationAssignChecked,
    setPublicationAssignees,
    setPublicationComment,
    setPublicationScheduleChecked,
    setPublicationScheduleFrom,
    setPublicationScheduleFromError,
    setPublicationScheduleTo,
    setPublicationScheduleToError,
    setPublicationTitle,
} from './fields';

const { mockCanRequestPublish } = vi.hoisted(() => ({ mockCanRequestPublish: vi.fn() }));

vi.mock('../../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: mockCanRequestPublish },
}));

const USER_A = { id: 'user:system:a', label: 'User A' };
const USER_B = { id: 'user:system:b', label: 'User B' };
const USER_C = { id: 'user:system:c', label: 'User C' };

const FROM = new Date('2030-01-01T08:00:00Z');
const TO = new Date('2030-02-01T08:00:00Z');

const MAIN_ITEM = { getId: () => 'main', getContentId: () => new ContentId('main') } as unknown as ContentSummary;

// One main item of a user who can publish and request. In progress, "Assign to" is required.
const setDialog = (inProgress = false): void => {
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        items: [MAIN_ITEM],
        inProgressIds: inProgress ? [new ContentId('main')] : [],
    });
};

describe('publication dialog fields commands', () => {
    beforeEach(() => {
        mockCanRequestPublish.mockReturnValue(true);
        $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
        setDialog();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('assign to', () => {
        it('should keep whether the field is ticked', () => {
            setPublicationAssignChecked(true);

            expect($publicationFields.get().assignChecked).toBe(true);
        });

        it('should keep the assignees when the field is unticked', () => {
            setPublicationAssignChecked(true);
            setPublicationAssignees([USER_A]);

            setPublicationAssignChecked(false);

            expect($publicationFields.get()).toMatchObject({
                assignChecked: false,
                assigneeIds: ['user:system:a'],
                assignees: [USER_A],
            });
        });

        it('should replace the assignees', () => {
            setPublicationAssignees([USER_A]);

            setPublicationAssignees([USER_B, USER_C]);

            expect($publicationFields.get()).toMatchObject({
                assigneeIds: ['user:system:b', 'user:system:c'],
                assignees: [USER_B, USER_C],
            });
        });

        it('should keep its own copy of the assignees', () => {
            const assignees = [USER_A];

            setPublicationAssignees(assignees);
            assignees.push(USER_B);

            expect($publicationFields.get().assignees).toEqual([USER_A]);
        });

        it('should leave the field unticked when someone is picked while it is optional', () => {
            setPublicationAssignees([USER_A]);

            expect($publicationFields.get().assignChecked).toBe(false);
        });

        it('should keep the field ticked when everyone is removed while it is optional', () => {
            setPublicationAssignChecked(true);
            setPublicationAssignees([USER_A]);

            setPublicationAssignees([]);

            expect($publicationFields.get().assignChecked).toBe(true);
        });

        describe('while the field is required', () => {
            beforeEach(() => {
                setDialog(true);
            });

            it('should tick the field when someone is picked', () => {
                setPublicationAssignees([USER_A]);

                expect($publicationFields.get().assignChecked).toBe(true);
            });

            it('should leave the field unticked while nobody is picked', () => {
                setPublicationAssignees([]);

                expect($publicationFields.get().assignChecked).toBe(false);
            });

            it('should keep the field ticked when everyone is removed again', () => {
                setPublicationAssignees([USER_A]);

                setPublicationAssignees([]);

                expect($publicationFields.get().assignChecked).toBe(true);
            });

            it('should stay a request to the assignees once the checks pass', () => {
                setPublicationAssignees([USER_A]);

                setDialog();

                expect($publicationAction.get()).toBe('request');
                expect($publicationSummaryDetails.get().assigneeNames).toEqual(['User A']);
            });

            it('should be a publish again once the user unticks the field after the checks pass', () => {
                setPublicationAssignees([USER_A]);
                setDialog();

                setPublicationAssignChecked(false);

                expect($publicationAction.get()).toBe('publish');
            });

            it('should be a publish once the checks pass when nobody was picked', () => {
                setDialog();

                expect($publicationAction.get()).toBe('publish');
            });
        });
    });

    describe('scheduled publish', () => {
        it('should keep whether the field is ticked', () => {
            setPublicationScheduleChecked(true);

            expect($publicationFields.get().scheduleChecked).toBe(true);
        });

        it('should keep the dates when the field is unticked', () => {
            setPublicationScheduleChecked(true);
            setPublicationScheduleFrom(FROM);
            setPublicationScheduleTo(TO);

            setPublicationScheduleChecked(false);

            expect($publicationFields.get()).toMatchObject({
                scheduleChecked: false,
                scheduleFrom: FROM,
                scheduleTo: TO,
            });
        });

        it('should clear a date', () => {
            setPublicationScheduleFrom(FROM);
            setPublicationScheduleTo(TO);

            setPublicationScheduleFrom(undefined);
            setPublicationScheduleTo(undefined);

            expect($publicationFields.get().scheduleFrom).toBeUndefined();
            expect($publicationFields.get().scheduleTo).toBeUndefined();
        });

        it('should keep what each input reports, one apart from the other', () => {
            setPublicationScheduleFromError('Bad from');
            setPublicationScheduleToError('Bad to');

            setPublicationScheduleFromError(undefined);

            expect($publicationFields.get().scheduleFromError).toBeUndefined();
            expect($publicationFields.get().scheduleToError).toBe('Bad to');
        });
    });

    describe('title and comment', () => {
        it('should set the title as typed', () => {
            setPublicationTitle(' Spring campaign ');

            expect($publicationFields.get().title).toBe(' Spring campaign ');
        });

        it('should set the comment as typed', () => {
            setPublicationComment('Ready to go\n');

            expect($publicationFields.get().comment).toBe('Ready to go\n');
        });
    });

    it('should leave the other fields as they are', () => {
        setPublicationTitle('Title');

        setPublicationComment('Comment');

        expect($publicationFields.get()).toEqual({
            ...INITIAL_PUBLICATION_FIELDS_STATE,
            title: 'Title',
            comment: 'Comment',
        });
    });
});
