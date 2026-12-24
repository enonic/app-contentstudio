import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { $config } from '../../../shared/config/config.store';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from './publicationDialog.store';
import {
    $isPublicationAssignOpen,
    $isPublicationDescriptionTooLong,
    $isPublicationFieldsFilled,
    $isPublicationScheduleOpen,
    $isPublicationSubmitAllowed,
    $publicationAction,
    $publicationFieldStates,
    $publicationFields,
    $publicationScheduleProblem,
    $publicationSummaryDetails,
    INITIAL_PUBLICATION_FIELDS_STATE,
} from './publicationFields.store';

const { mockCanRequestPublish } = vi.hoisted(() => ({ mockCanRequestPublish: vi.fn() }));

vi.mock('../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: mockCanRequestPublish },
}));

const HIDDEN = { visible: false, required: false };
const OPTIONAL = { visible: true, required: false };
const REQUIRED = { visible: true, required: true };

const NOW = new Date('2030-01-10T12:00:00Z');
const YESTERDAY = new Date('2030-01-09T12:00:00Z');
const TOMORROW = new Date('2030-01-11T12:00:00Z');
const NEXT_WEEK = new Date('2030-01-17T12:00:00Z');

const USER_A = { id: 'user:system:a', label: 'User A' };

const MAIN_ITEM = { getId: () => 'main', getContentId: () => new ContentId('main') } as unknown as ContentSummary;

// One main item that can be scheduled, and what the user cannot publish. The role is read
// when the dialog state changes, so it is set before the state.
const setDialog = (canRequest: boolean, blocked: string[] = []): void => {
    mockCanRequestPublish.mockReturnValue(canRequest);
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        items: [MAIN_ITEM],
        notPublishableIds: blocked.map((id) => new ContentId(id)),
        schedulable: true,
    });
};

// What a request asks for, on top of what is already entered.
const fillRequest = (): void => {
    $publicationFields.set({
        ...$publicationFields.get(),
        assignChecked: true,
        assigneeIds: ['user:system:a'],
        assignees: [USER_A],
        title: 'Title',
        comment: 'Comment',
    });
};

// What a schedule asks for, on top of what is already entered. The dates are far ahead.
const fillSchedule = (): void => {
    $publicationFields.set({
        ...$publicationFields.get(),
        scheduleChecked: true,
        scheduleFrom: TOMORROW,
        comment: 'Comment',
    });
};

describe('publication fields store', () => {
    beforeEach(() => {
        $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });
        // A user who can publish everything listed and can request too.
        setDialog(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('$publicationFields', () => {
        it('should start with nothing ticked and nothing entered', () => {
            expect($publicationFields.get()).toEqual({
                assignChecked: false,
                assigneeIds: [],
                assignees: [],
                scheduleChecked: false,
                scheduleFrom: undefined,
                scheduleTo: undefined,
                scheduleFromError: undefined,
                scheduleToError: undefined,
                scheduleCheckedAt: 0,
                title: '',
                comment: '',
            });
        });
    });

    describe('$publicationFieldStates', () => {
        it('should stay the same value while the user types', () => {
            const before = $publicationFieldStates.get();

            $publicationFields.setKey('title', 'Typed');
            $publicationFields.setKey('comment', 'Typed');

            expect($publicationFieldStates.get()).toBe(before);
        });

        it('should stay the same value while the user picks assignees and dates', () => {
            $publicationFields.setKey('assignChecked', true);
            $publicationFields.setKey('scheduleChecked', true);
            const before = $publicationFieldStates.get();

            $publicationFields.setKey('assigneeIds', ['user:system:a']);
            $publicationFields.setKey('scheduleFrom', TOMORROW);
            $publicationFields.setKey('scheduleTo', NEXT_WEEK);

            expect($publicationFieldStates.get()).toBe(before);
        });

        describe('assign', () => {
            it('should be optional for a user who can publish everything listed and can request', () => {
                expect($publicationFieldStates.get().assign).toEqual(OPTIONAL);
            });

            it('should be required for a user who can only request', () => {
                setDialog(true, ['main']);

                expect($publicationFieldStates.get().assign).toEqual(REQUIRED);
            });

            it('should be required while a dependency the user cannot publish is listed', () => {
                setDialog(true, ['dependency']);

                expect($publicationFieldStates.get().assign).toEqual(REQUIRED);
            });

            it('should be optional again once that dependency is gone', () => {
                setDialog(true, ['dependency']);

                $publicationDialog.setKey('notPublishableIds', []);

                expect($publicationFieldStates.get().assign).toEqual(OPTIONAL);
            });

            it.each(['inProgressIds', 'invalidIds'] as const)(
                'should be required while an item is listed in %s, and optional again once it is not',
                (key) => {
                    $publicationDialog.setKey(key, [new ContentId('main')]);
                    expect($publicationFieldStates.get().assign).toEqual(REQUIRED);

                    $publicationDialog.setKey(key, []);
                    expect($publicationFieldStates.get().assign).toEqual(OPTIONAL);
                },
            );

            it('should be hidden for a user who can only publish', () => {
                setDialog(false);

                expect($publicationFieldStates.get().assign).toEqual(HIDDEN);
            });

            it('should stay hidden for that user while an item is in progress', () => {
                setDialog(false);
                $publicationDialog.setKey('inProgressIds', [new ContentId('main')]);

                expect($publicationFieldStates.get().assign).toEqual(HIDDEN);
            });

            it('should stay hidden for that user while a dependency they cannot publish is listed', () => {
                setDialog(false, ['dependency']);

                expect($publicationFieldStates.get().assign).toEqual(HIDDEN);
            });

            it('should be hidden for a user who can neither publish nor request', () => {
                setDialog(false, ['main']);

                expect($publicationFieldStates.get().assign).toEqual(HIDDEN);
            });
        });

        describe('schedule', () => {
            it('should be optional while something to publish can be scheduled', () => {
                expect($publicationFieldStates.get().schedule).toEqual(OPTIONAL);
            });

            it('should be hidden while nothing to publish can be scheduled', () => {
                $publicationDialog.setKey('schedulable', false);

                expect($publicationFieldStates.get().schedule).toEqual(HIDDEN);
            });

            it('should be optional for a user who can only request', () => {
                setDialog(true, ['main']);

                expect($publicationFieldStates.get().schedule).toEqual(OPTIONAL);
            });
        });

        describe('title', () => {
            it('should be hidden while "Assign to" is unticked', () => {
                expect($publicationFieldStates.get().title).toEqual(HIDDEN);
            });

            it('should be required once "Assign to" is ticked', () => {
                $publicationFields.setKey('assignChecked', true);

                expect($publicationFieldStates.get().title).toEqual(REQUIRED);
            });

            it('should be hidden again once "Assign to" is unticked', () => {
                $publicationFields.setKey('assignChecked', true);

                $publicationFields.setKey('assignChecked', false);

                expect($publicationFieldStates.get().title).toEqual(HIDDEN);
            });

            it('should be required while "Assign to" is required, ticked or not', () => {
                setDialog(true, ['main']);

                expect($publicationFieldStates.get().title).toEqual(REQUIRED);
            });

            it('should be hidden while "Assign to" is hidden, even if ticked', () => {
                $publicationFields.setKey('assignChecked', true);

                setDialog(false);

                expect($publicationFieldStates.get().title).toEqual(HIDDEN);
            });

            it('should not follow the schedule checkbox', () => {
                $publicationFields.setKey('scheduleChecked', true);

                expect($publicationFieldStates.get().title).toEqual(HIDDEN);
            });
        });

        describe('comment', () => {
            it('should be optional while neither "Assign to" nor "Scheduled publish" is ticked', () => {
                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });

            it('should stay optional once "Assign to" is ticked', () => {
                $publicationFields.setKey('assignChecked', true);

                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });

            it('should be required once "Scheduled publish" is ticked', () => {
                $publicationFields.setKey('scheduleChecked', true);

                expect($publicationFieldStates.get().comment).toEqual(REQUIRED);
            });

            it('should be optional with both ticked: a request with a schedule is a request', () => {
                $publicationFields.setKey('assignChecked', true);
                $publicationFields.setKey('scheduleChecked', true);

                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });

            it('should be required again once "Assign to" is unticked and the schedule stays', () => {
                $publicationFields.setKey('assignChecked', true);
                $publicationFields.setKey('scheduleChecked', true);

                $publicationFields.setKey('assignChecked', false);

                expect($publicationFieldStates.get().comment).toEqual(REQUIRED);
            });

            it('should be optional again once both are unticked', () => {
                $publicationFields.setKey('assignChecked', true);
                $publicationFields.setKey('scheduleChecked', true);

                $publicationFields.setKey('assignChecked', false);
                $publicationFields.setKey('scheduleChecked', false);

                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });

            it('should be optional while "Assign to" is required, even with a schedule', () => {
                $publicationFields.setKey('scheduleChecked', true);

                setDialog(true, ['main']);

                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });

            it('should be optional while both are hidden, even if ticked', () => {
                $publicationFields.setKey('assignChecked', true);
                $publicationFields.setKey('scheduleChecked', true);

                setDialog(false);
                $publicationDialog.setKey('schedulable', false);

                expect($publicationFieldStates.get().comment).toEqual(OPTIONAL);
            });
        });
    });

    describe('$isPublicationAssignOpen', () => {
        it('should be false while the user has not ticked the field', () => {
            expect($isPublicationAssignOpen.get()).toBe(false);
        });

        it('should be true once the user ticks the field', () => {
            $publicationFields.setKey('assignChecked', true);

            expect($isPublicationAssignOpen.get()).toBe(true);
        });

        it('should not follow the schedule checkbox', () => {
            $publicationFields.setKey('scheduleChecked', true);

            expect($isPublicationAssignOpen.get()).toBe(false);
        });

        it('should be true while the field is required, ticked or not', () => {
            setDialog(true, ['dependency']);

            expect($isPublicationAssignOpen.get()).toBe(true);
        });

        it.each(['inProgressIds', 'invalidIds'] as const)(
            'should be true while an item is listed in %s, ticked or not',
            (key) => {
                $publicationDialog.setKey(key, [new ContentId('main')]);

                expect($isPublicationAssignOpen.get()).toBe(true);
                expect($publicationAction.get()).toBe('request');
            },
        );

        it('should be false while the field is hidden, even if ticked', () => {
            $publicationFields.setKey('assignChecked', true);

            setDialog(false);

            expect($isPublicationAssignOpen.get()).toBe(false);
        });

        it('should go back to a ticked field once it is no longer required', () => {
            $publicationFields.setKey('assignChecked', true);
            setDialog(true, ['dependency']);

            $publicationDialog.setKey('notPublishableIds', []);

            expect($publicationFields.get().assignChecked).toBe(true);
            expect($isPublicationAssignOpen.get()).toBe(true);
        });

        it('should go back to an unticked field once it is no longer required', () => {
            setDialog(true, ['dependency']);

            $publicationDialog.setKey('notPublishableIds', []);

            expect($publicationFields.get().assignChecked).toBe(false);
            expect($isPublicationAssignOpen.get()).toBe(false);
        });
    });

    describe('$isPublicationScheduleOpen', () => {
        it('should be false while the user has not ticked the field', () => {
            expect($isPublicationScheduleOpen.get()).toBe(false);
        });

        it('should be true once the user ticks the field', () => {
            $publicationFields.setKey('scheduleChecked', true);

            expect($isPublicationScheduleOpen.get()).toBe(true);
        });

        it('should not follow the assign checkbox', () => {
            $publicationFields.setKey('assignChecked', true);

            expect($isPublicationScheduleOpen.get()).toBe(false);
        });

        it('should be false while the field is hidden, even if ticked', () => {
            $publicationFields.setKey('scheduleChecked', true);

            $publicationDialog.setKey('schedulable', false);

            expect($isPublicationScheduleOpen.get()).toBe(false);
        });

        it('should go back to a ticked field once it shows again', () => {
            $publicationFields.setKey('scheduleChecked', true);
            $publicationDialog.setKey('schedulable', false);

            $publicationDialog.setKey('schedulable', true);

            expect($publicationFields.get().scheduleChecked).toBe(true);
            expect($isPublicationScheduleOpen.get()).toBe(true);
        });
    });

    describe('$publicationAction', () => {
        it('should be publish while nothing is ticked', () => {
            expect($publicationAction.get()).toBe('publish');
        });

        it('should be schedule once "Scheduled publish" is ticked', () => {
            $publicationFields.setKey('scheduleChecked', true);

            expect($publicationAction.get()).toBe('schedule');
        });

        it('should be request once "Assign to" is ticked', () => {
            $publicationFields.setKey('assignChecked', true);

            expect($publicationAction.get()).toBe('request');
        });

        it('should be request while both are ticked', () => {
            $publicationFields.setKey('assignChecked', true);
            $publicationFields.setKey('scheduleChecked', true);

            expect($publicationAction.get()).toBe('request');
        });

        it('should go back to schedule once "Assign to" is unticked', () => {
            $publicationFields.setKey('assignChecked', true);
            $publicationFields.setKey('scheduleChecked', true);

            $publicationFields.setKey('assignChecked', false);

            expect($publicationAction.get()).toBe('schedule');
        });

        it('should be request for a user who can only request, ticked or not', () => {
            setDialog(true, ['main']);

            expect($publicationAction.get()).toBe('request');
        });

        it('should be request while a dependency the user cannot publish is listed', () => {
            setDialog(true, ['dependency']);

            expect($publicationAction.get()).toBe('request');
        });

        it('should be publish for a user who can only publish, even with "Assign to" ticked', () => {
            $publicationFields.setKey('assignChecked', true);

            setDialog(false);

            expect($publicationAction.get()).toBe('publish');
        });

        it('should be publish while nothing can be scheduled, even with "Scheduled publish" ticked', () => {
            $publicationFields.setKey('scheduleChecked', true);

            $publicationDialog.setKey('schedulable', false);

            expect($publicationAction.get()).toBe('publish');
        });

        it('should not follow what the user types and picks', () => {
            $publicationFields.setKey('title', 'Typed');
            $publicationFields.setKey('comment', 'Typed');
            $publicationFields.setKey('assigneeIds', ['user:system:a']);
            $publicationFields.setKey('scheduleFrom', TOMORROW);

            expect($publicationAction.get()).toBe('publish');
        });
    });

    describe('$isPublicationFieldsFilled', () => {
        afterEach(() => {
            $config.setKey('requiredPublishFrom', false);
        });

        it('should be true while nothing is asked for', () => {
            expect($isPublicationFieldsFilled.get()).toBe(true);
        });

        it('should not mind what is entered in a field that is not asked for', () => {
            $publicationFields.setKey('scheduleTo', YESTERDAY);
            $publicationFields.setKey('scheduleFromError', 'Bad text');

            expect($isPublicationFieldsFilled.get()).toBe(true);
        });

        it('should be true with a description as long as it can be, spaces around it left out', () => {
            $publicationFields.setKey('comment', `  ${'a'.repeat(120)}  `);

            expect($isPublicationDescriptionTooLong.get()).toBe(false);
            expect($isPublicationFieldsFilled.get()).toBe(true);
        });

        it('should be false with a description longer than it can be', () => {
            $publicationFields.setKey('comment', 'a'.repeat(121));

            expect($isPublicationDescriptionTooLong.get()).toBe(true);
            expect($isPublicationFieldsFilled.get()).toBe(false);
        });

        describe('with "Assign to" on', () => {
            beforeEach(fillRequest);

            it('should take a comment of any length, as a request has no limit', () => {
                $publicationFields.setKey('comment', 'a'.repeat(500));

                expect($isPublicationDescriptionTooLong.get()).toBe(false);
                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be true once assignees and title are entered', () => {
                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be false without assignees', () => {
                $publicationFields.setKey('assigneeIds', []);

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it.each(['', '   '])('should be false with the title "%s"', (title) => {
                $publicationFields.setKey('title', title);

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it.each(['', ' \n '])('should be true with the comment "%s"', (comment) => {
                $publicationFields.setKey('comment', comment);

                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be true without a comment when a schedule is set too', () => {
                $publicationFields.set({
                    ...$publicationFields.get(),
                    scheduleChecked: true,
                    scheduleFrom: TOMORROW,
                    comment: '',
                });

                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be false while "Assign to" is required and nothing is entered', () => {
                $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE });

                setDialog(true, ['main']);

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it('should be true again once "Assign to" is unticked, whatever is empty', () => {
                $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE, assignChecked: true });

                $publicationFields.setKey('assignChecked', false);

                expect($isPublicationFieldsFilled.get()).toBe(true);
            });
        });

        describe('with "Scheduled publish" on', () => {
            beforeEach(() => {
                vi.useFakeTimers();
                vi.setSystemTime(NOW);
                fillSchedule();
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it('should be true with "online from" and a comment', () => {
                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be true with "online to" alone', () => {
                $publicationFields.set({
                    ...$publicationFields.get(),
                    scheduleFrom: undefined,
                    scheduleTo: TOMORROW,
                });

                expect($isPublicationFieldsFilled.get()).toBe(true);
            });

            it('should be false without a date', () => {
                $publicationFields.setKey('scheduleFrom', undefined);

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it('should be false with "online to" alone when "online from" is asked for', () => {
                $config.setKey('requiredPublishFrom', true);

                $publicationFields.set({
                    ...$publicationFields.get(),
                    scheduleFrom: undefined,
                    scheduleTo: TOMORROW,
                });

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it('should be false while the dates are wrong', () => {
                $publicationFields.setKey('scheduleTo', YESTERDAY);

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it.each(['scheduleFromError', 'scheduleToError'] as const)('should be false while %s is set', (key) => {
                $publicationFields.setKey(key, 'Bad text');

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it('should be false without a comment', () => {
                $publicationFields.setKey('comment', '');

                expect($isPublicationFieldsFilled.get()).toBe(false);
            });

            it('should be true again once nothing can be scheduled, whatever the dates', () => {
                $publicationFields.setKey('scheduleTo', YESTERDAY);
                $publicationFields.setKey('comment', '');

                $publicationDialog.setKey('schedulable', false);

                expect($isPublicationFieldsFilled.get()).toBe(true);
            });
        });
    });

    describe('$isPublicationSubmitAllowed', () => {
        // The main item has something to publish, on top of what `setDialog` sets.
        const setPublishableDialog = (canRequest: boolean, blocked: string[] = []): void => {
            setDialog(canRequest, blocked);
            $publicationDialog.setKey('publishableIds', [new ContentId('main')]);
        };

        beforeEach(() => {
            setPublishableDialog(true);
        });

        it('should be true to publish once the items are ready', () => {
            expect($isPublicationSubmitAllowed.get()).toBe(true);
        });

        it('should be true to schedule and to request too, once their fields are filled', () => {
            fillSchedule();
            expect($isPublicationSubmitAllowed.get()).toBe(true);

            fillRequest();
            expect($isPublicationSubmitAllowed.get()).toBe(true);
        });

        it('should be false while a field that is asked for is empty', () => {
            $publicationFields.setKey('scheduleChecked', true);
            expect($isPublicationSubmitAllowed.get()).toBe(false);

            fillSchedule();
            $publicationFields.setKey('assignChecked', true);
            expect($isPublicationSubmitAllowed.get()).toBe(false);
        });

        it.each([
            { name: 'the dependencies load', patch: { loading: true } },
            { name: 'the load failed', patch: { failed: true } },
            { name: 'the selection is not applied', patch: { excludedDependantIds: [new ContentId('dependency')] } },
            { name: 'there is nothing to publish', patch: { publishableIds: [] } },
        ])('should be false for every action while $name', ({ patch }) => {
            $publicationDialog.set({ ...$publicationDialog.get(), ...patch });
            expect($isPublicationSubmitAllowed.get()).toBe(false);

            fillRequest();
            expect($isPublicationSubmitAllowed.get()).toBe(false);
        });

        // A check that fails on the main item: publishing is out, requesting is all that is left.
        const FAILED_CHECKS = [
            { name: 'an item is in progress', patch: { inProgressIds: [new ContentId('main')] } },
            { name: 'an item is invalid', patch: { invalidIds: [new ContentId('main')] } },
        ];

        it.each(FAILED_CHECKS)('should be true only to request while $name', ({ patch }) => {
            $publicationDialog.set({ ...$publicationDialog.get(), ...patch });
            expect($publicationAction.get()).toBe('request');
            expect($isPublicationSubmitAllowed.get()).toBe(false);

            fillRequest();
            expect($isPublicationSubmitAllowed.get()).toBe(true);
        });

        it.each(FAILED_CHECKS)('should be false for a user who can only publish while $name', ({ patch }) => {
            setPublishableDialog(false);
            $publicationDialog.set({ ...$publicationDialog.get(), ...patch });

            expect($publicationAction.get()).toBe('publish');
            expect($isPublicationSubmitAllowed.get()).toBe(false);
        });

        it('should be true to request while a dependency the user cannot publish is listed', () => {
            setPublishableDialog(true, ['dependency']);
            fillRequest();

            expect($publicationAction.get()).toBe('request');
            expect($isPublicationSubmitAllowed.get()).toBe(true);
        });

        it('should be true for a user who can only request', () => {
            setPublishableDialog(true, ['main']);
            fillRequest();

            expect($isPublicationSubmitAllowed.get()).toBe(true);
        });

        it('should be false to publish while a dependency the user cannot publish is listed', () => {
            setPublishableDialog(false, ['dependency']);

            expect($publicationAction.get()).toBe('publish');
            expect($isPublicationSubmitAllowed.get()).toBe(false);
        });

        it('should be false for a user who can neither publish nor request', () => {
            setPublishableDialog(false, ['main']);

            expect($isPublicationSubmitAllowed.get()).toBe(false);
        });
    });

    describe('$publicationScheduleProblem', () => {
        const setSchedule = (from: Date | undefined, to: Date | undefined): void => {
            $publicationFields.set({
                ...$publicationFields.get(),
                scheduleChecked: true,
                scheduleFrom: from,
                scheduleTo: to,
            });
        };

        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(NOW);
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should find nothing wrong while no date is entered', () => {
            setSchedule(undefined, undefined);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should find nothing wrong with "online to" after "online from"', () => {
            setSchedule(TOMORROW, NEXT_WEEK);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should find nothing wrong with a coming "online to" alone', () => {
            setSchedule(undefined, TOMORROW);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should find nothing wrong with a coming "online from" alone', () => {
            setSchedule(TOMORROW, undefined);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should tell when "online from" has passed', () => {
            setSchedule(YESTERDAY, undefined);

            expect($publicationScheduleProblem.get()).toBe('from-in-past');
        });

        it('should tell when "online from" is now', () => {
            setSchedule(NOW, TOMORROW);

            expect($publicationScheduleProblem.get()).toBe('from-in-past');
        });

        it('should tell that "online from" has passed when both dates have', () => {
            setSchedule(YESTERDAY, YESTERDAY);

            expect($publicationScheduleProblem.get()).toBe('from-in-past');
        });

        it('should tell when "online to" has passed', () => {
            setSchedule(undefined, YESTERDAY);

            expect($publicationScheduleProblem.get()).toBe('to-in-past');
        });

        it('should tell when "online to" is now', () => {
            setSchedule(undefined, NOW);

            expect($publicationScheduleProblem.get()).toBe('to-in-past');
        });

        it('should tell that "online to" has passed rather than that it is before "online from"', () => {
            setSchedule(TOMORROW, YESTERDAY);

            expect($publicationScheduleProblem.get()).toBe('to-in-past');
        });

        it('should tell when "online to" is before "online from"', () => {
            setSchedule(NEXT_WEEK, TOMORROW);

            expect($publicationScheduleProblem.get()).toBe('to-not-after-from');
        });

        it('should tell when "online to" is "online from"', () => {
            setSchedule(TOMORROW, TOMORROW);

            expect($publicationScheduleProblem.get()).toBe('to-not-after-from');
        });

        it('should find nothing wrong while the field is unticked', () => {
            setSchedule(NEXT_WEEK, TOMORROW);

            $publicationFields.setKey('scheduleChecked', false);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should find nothing wrong while the field is hidden', () => {
            setSchedule(NEXT_WEEK, TOMORROW);

            $publicationDialog.setKey('schedulable', false);

            expect($publicationScheduleProblem.get()).toBeUndefined();
        });

        it('should tell again once the field is ticked again', () => {
            setSchedule(NEXT_WEEK, TOMORROW);
            $publicationFields.setKey('scheduleChecked', false);

            $publicationFields.setKey('scheduleChecked', true);

            expect($publicationScheduleProblem.get()).toBe('to-not-after-from');
        });
    });

    describe('$publicationSummaryDetails', () => {
        describe('title', () => {
            it('should be the title of a request, trimmed', () => {
                fillRequest();
                $publicationFields.setKey('title', '  Terms and pricing ');

                expect($publicationSummaryDetails.get().title).toBe('Terms and pricing');
            });

            it('should be nothing while blank', () => {
                fillRequest();
                $publicationFields.setKey('title', '   ');

                expect($publicationSummaryDetails.get().title).toBeUndefined();
            });

            it('should be nothing once "Assign to" is unticked, though still typed', () => {
                fillRequest();

                $publicationFields.setKey('assignChecked', false);

                expect($publicationSummaryDetails.get().title).toBeUndefined();
            });
        });

        describe('comment', () => {
            it('should be the comment, trimmed, with its line breaks', () => {
                $publicationFields.setKey('comment', '  First line\nSecond line \n');

                expect($publicationSummaryDetails.get().comment).toBe('First line\nSecond line');
            });

            it('should be nothing while blank', () => {
                $publicationFields.setKey('comment', ' \n ');

                expect($publicationSummaryDetails.get().comment).toBeUndefined();
            });

            it.each([
                { name: 'a publish', fill: (): void => undefined },
                { name: 'a schedule', fill: fillSchedule },
                { name: 'a request', fill: fillRequest },
            ])('should be told on $name', ({ fill }) => {
                fill();
                $publicationFields.setKey('comment', 'Comment');

                expect($publicationSummaryDetails.get().comment).toBe('Comment');
            });
        });

        describe('assignees', () => {
            it('should be the names of the assignees of a request', () => {
                fillRequest();

                expect($publicationSummaryDetails.get().assigneeNames).toEqual(['User A']);
            });

            it('should be no one once "Assign to" is unticked, though still picked', () => {
                fillRequest();

                $publicationFields.setKey('assignChecked', false);

                expect($publicationSummaryDetails.get().assigneeNames).toEqual([]);
            });

            it('should be told without the tick for a user who can only request', () => {
                setDialog(true, ['main']);

                $publicationFields.setKey('assignees', [USER_A]);

                expect($publicationSummaryDetails.get().assigneeNames).toEqual(['User A']);
            });

            it('should be no one for a user who cannot request', () => {
                setDialog(false);

                fillRequest();

                expect($publicationSummaryDetails.get().assigneeNames).toEqual([]);
            });
        });
    });
});
