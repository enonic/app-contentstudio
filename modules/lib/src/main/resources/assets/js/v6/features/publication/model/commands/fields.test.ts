import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $publicationFields, INITIAL_PUBLICATION_FIELDS_STATE } from '../publicationFields.store';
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

const FROM = new Date('2030-01-01T08:00:00Z');
const TO = new Date('2030-02-01T08:00:00Z');

describe('publication dialog fields commands', () => {
    beforeEach(() => {
        $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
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
            setPublicationAssignees(['user:system:a']);

            setPublicationAssignChecked(false);

            expect($publicationFields.get()).toMatchObject({
                assignChecked: false,
                assigneeIds: ['user:system:a'],
            });
        });

        it('should replace the assignees', () => {
            setPublicationAssignees(['user:system:a']);

            setPublicationAssignees(['user:system:b', 'user:system:c']);

            expect($publicationFields.get().assigneeIds).toEqual(['user:system:b', 'user:system:c']);
        });

        it('should keep its own copy of the assignees', () => {
            const assigneeIds = ['user:system:a'];

            setPublicationAssignees(assigneeIds);
            assigneeIds.push('user:system:b');

            expect($publicationFields.get().assigneeIds).toEqual(['user:system:a']);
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
