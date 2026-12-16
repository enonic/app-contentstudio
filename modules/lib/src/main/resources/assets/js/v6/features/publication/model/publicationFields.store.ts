// State of the fields on the second step of the publication dialog: what the user
// entered, whether each field shows and is required, and what the dialog does as a result.
// Kept apart from the dialog store, so typing in a field does not run again what is derived
// from the items.
// The commands that change this state live in `./commands/fields`.

import { computed, map } from 'nanostores';
import { $config } from '../../../shared/config/config.store';
import type { PrincipalOption } from '../../shared/selectors/principal';
import {
    $hasPublicationFailedChecks,
    $isPublicationNextAllowed,
    $isPublicationPublishNowAllowed,
    $isPublicationSchedulable,
    $publicationCapability,
    type PublicationCapability,
} from './publicationDialog.store';

export type PublicationFieldsStore = {
    // Assign to: the user's choice to assign, kept while the field is required. Picking
    // someone while it is required counts as that choice
    assignChecked: boolean;
    assigneeIds: string[];

    // The assignees as they were picked, with their names. Set together with their keys
    assignees: PrincipalOption[];

    // Scheduled publish: the user's choice to schedule
    scheduleChecked: boolean;
    scheduleFrom: Date | undefined;
    scheduleTo: Date | undefined;

    // What the schedule inputs report about the text typed in them
    scheduleFromError: string | undefined;
    scheduleToError: string | undefined;

    // When the dates were last checked against the clock on submit
    scheduleCheckedAt: number;

    // Title and comment
    title: string;
    comment: string;
};

/** Whether a field shows, and whether it must be filled. A required checkbox field has no checkbox. */
export type PublicationFieldState = {
    visible: boolean;
    required: boolean;
};

export type PublicationFieldStates = Record<'assign' | 'schedule' | 'title' | 'comment', PublicationFieldState>;

/** What is wrong with the dates of the schedule: "online to" has passed, or is not after "online from". */
export type PublicationScheduleProblem = 'from-in-past' | 'to-in-past' | 'to-not-after-from';

/** What the dialog does with the items: publishes them now, at the dates entered, or asks someone to. */
export type PublicationAction = 'publish' | 'schedule' | 'request';

/** What the summary tells of the fields: only what is sent with the action, trimmed. */
export type PublicationSummaryDetails = {
    title: string | undefined;
    comment: string | undefined;
    assigneeNames: string[];
};

export const INITIAL_PUBLICATION_FIELDS_STATE: PublicationFieldsStore = {
    // Assign to: the user's choice to assign, kept while the field is required. Picking
    // someone while it is required counts as that choice
    assignChecked: false,
    assigneeIds: [],

    // The assignees as they were picked, with their names. Set together with their keys
    assignees: [],

    // Scheduled publish: the user's choice to schedule
    scheduleChecked: false,
    scheduleFrom: undefined,
    scheduleTo: undefined,

    // What the schedule inputs report about the text typed in them
    scheduleFromError: undefined,
    scheduleToError: undefined,

    // When the dates were last checked against the clock on submit
    scheduleCheckedAt: 0,

    // Title and comment
    title: '',
    comment: '',
};

export const $publicationFields = map<PublicationFieldsStore>({
    ...INITIAL_PUBLICATION_FIELDS_STATE,
});

/** True when the assignees are asked for: the field is required, or the user ticked it. */
export const $isPublicationAssignOpen = computed(
    [$publicationCapability, $hasPublicationFailedChecks, $publicationFields],
    (capability, hasFailedChecks, { assignChecked }): boolean =>
        isFieldOpen(getAssignFieldState(capability, hasFailedChecks), assignChecked),
);

/** True when the schedule is asked for: the field shows and the user ticked it. */
export const $isPublicationScheduleOpen = computed(
    [$isPublicationSchedulable, $publicationFields],
    (schedulable, { scheduleChecked }): boolean => isFieldOpen(getScheduleFieldState(schedulable), scheduleChecked),
);

/**
 * What is wrong with the dates entered, while the schedule is asked for.
 * Checked against the time the fields last changed, or the dialog was last submitted.
 */
export const $publicationScheduleProblem = computed(
    [$isPublicationScheduleOpen, $publicationFields],
    (isOpen, { scheduleFrom, scheduleTo }): PublicationScheduleProblem | undefined =>
        isOpen ? getScheduleProblem(scheduleFrom, scheduleTo, new Date()) : undefined,
);

/**
 * What the dialog does, following what the user ticked and what they may do. A request with
 * a schedule is still a request.
 */
export const $publicationAction = computed(
    [$isPublicationAssignOpen, $isPublicationScheduleOpen],
    (isAssignOpen, isScheduleOpen): PublicationAction => getAction(isAssignOpen, isScheduleOpen),
);

/** How long the description of a publish or a schedule can be. A request's comment has no limit. */
export const PUBLICATION_DESCRIPTION_MAX_LENGTH = 120;

/** True while the description, as it is sent, is longer than it can be. */
export const $isPublicationDescriptionTooLong = computed(
    [$publicationAction, $publicationFields],
    (action, { comment }): boolean =>
        action !== 'request' && comment.trim().replace(/\s+/g, ' ').length > PUBLICATION_DESCRIPTION_MAX_LENGTH,
);

/**
 * Whether each field shows and is required. It reads no typed value, so typing in a field
 * leaves it as it is.
 */
export const $publicationFieldStates = computed(
    [
        $publicationCapability,
        $hasPublicationFailedChecks,
        $isPublicationSchedulable,
        $isPublicationAssignOpen,
        $isPublicationScheduleOpen,
    ],
    (capability, hasFailedChecks, schedulable, isAssignOpen, isScheduleOpen): PublicationFieldStates => ({
        assign: getAssignFieldState(capability, hasFailedChecks),
        schedule: getScheduleFieldState(schedulable),
        title: getTitleFieldState(isAssignOpen),
        comment: getCommentFieldState(isAssignOpen, isScheduleOpen),
    }),
);

/** True when everything asked for on the second step is entered, and the dates are right. */
export const $isPublicationFieldsFilled = computed(
    [
        $publicationFields,
        $publicationFieldStates,
        $isPublicationAssignOpen,
        $isPublicationScheduleOpen,
        $publicationScheduleProblem,
        $isPublicationDescriptionTooLong,
        $config,
    ],
    (
        fields,
        { title, comment },
        isAssignOpen,
        isScheduleOpen,
        scheduleProblem,
        isDescriptionTooLong,
        { requiredPublishFrom },
    ): boolean => {
        if (isDescriptionTooLong) return false;
        if (isAssignOpen && fields.assigneeIds.length === 0) return false;
        if (isScheduleOpen && !isScheduleFilled(fields, scheduleProblem, requiredPublishFrom)) return false;
        if (title.required && isBlank(fields.title)) return false;

        return !comment.required || !isBlank(fields.comment);
    },
);

/**
 * True when the dialog can be submitted: the fields are filled and the items allow the action.
 * Publishing and scheduling take what "Publish now" takes; a request takes what going on from
 * the first step takes.
 */
export const $isPublicationSubmitAllowed = computed(
    [$publicationAction, $isPublicationNextAllowed, $isPublicationPublishNowAllowed, $isPublicationFieldsFilled],
    (action, isNextAllowed, isPublishNowAllowed, isFieldsFilled): boolean =>
        isFieldsFilled && (action === 'request' ? isNextAllowed : isPublishNowAllowed),
);

/**
 * What the summary tells of the fields. A value typed in a field that no longer shows is not
 * sent, so it is not told.
 */
export const $publicationSummaryDetails = computed(
    [$publicationFields, $publicationFieldStates, $isPublicationAssignOpen],
    (fields, { title, comment }, isAssignOpen): PublicationSummaryDetails => ({
        title: title.visible ? toText(fields.title) : undefined,
        comment: comment.visible ? toText(fields.comment) : undefined,
        assigneeNames: isAssignOpen ? fields.assignees.map(({ label }) => label) : [],
    }),
);

// *
// * Internal
// *

// The three states a field can be in. Shared, so a state that did not change is the same object.
const HIDDEN_FIELD_STATE: PublicationFieldState = { visible: false, required: false };
const OPTIONAL_FIELD_STATE: PublicationFieldState = { visible: true, required: false };
const REQUIRED_FIELD_STATE: PublicationFieldState = { visible: true, required: true };

// Hidden from who cannot request. Required when requesting is all that is left: the user cannot
// publish, or a check fails.
function getAssignFieldState(capability: PublicationCapability, hasFailedChecks: boolean): PublicationFieldState {
    if (capability === 'publish' || capability === 'none') return HIDDEN_FIELD_STATE;

    return capability === 'request' || hasFailedChecks ? REQUIRED_FIELD_STATE : OPTIONAL_FIELD_STATE;
}

// Hidden while nothing to publish can be scheduled. Never required.
function getScheduleFieldState(schedulable: boolean): PublicationFieldState {
    return schedulable ? OPTIONAL_FIELD_STATE : HIDDEN_FIELD_STATE;
}

// The title of the publish request: asked for with the assignees, and never without them.
function getTitleFieldState(isAssignOpen: boolean): PublicationFieldState {
    return isAssignOpen ? REQUIRED_FIELD_STATE : HIDDEN_FIELD_STATE;
}

// Always shown. Required for a schedule, to say what it is about. A request has its title
// for that, with or without a schedule.
function getCommentFieldState(isAssignOpen: boolean, isScheduleOpen: boolean): PublicationFieldState {
    return getAction(isAssignOpen, isScheduleOpen) === 'schedule' ? REQUIRED_FIELD_STATE : OPTIONAL_FIELD_STATE;
}

// "Online from" cannot have passed. Without it the items go online now, and without
// "online to" they stay online.
function getScheduleProblem(
    from: Date | undefined,
    to: Date | undefined,
    now: Date,
): PublicationScheduleProblem | undefined {
    if (from != null && from.getTime() <= now.getTime()) return 'from-in-past';
    if (to == null) return undefined;
    if (to.getTime() <= now.getTime()) return 'to-in-past';

    return to.getTime() <= (from ?? now).getTime() ? 'to-not-after-from' : undefined;
}

// Assignees make it a request, with or without a schedule.
function getAction(isAssignOpen: boolean, isScheduleOpen: boolean): PublicationAction {
    if (isAssignOpen) return 'request';

    return isScheduleOpen ? 'schedule' : 'publish';
}

// A schedule takes a date and nothing wrong with the dates. "Online from" can be left empty,
// to go online now, unless the configuration asks for it.
function isScheduleFilled(
    { scheduleFrom, scheduleTo, scheduleFromError, scheduleToError }: PublicationFieldsStore,
    problem: PublicationScheduleProblem | undefined,
    requiredPublishFrom: boolean,
): boolean {
    if (scheduleFromError != null || scheduleToError != null || problem != null) return false;
    if (requiredPublishFrom) return scheduleFrom != null;

    return scheduleFrom != null || scheduleTo != null;
}

function isBlank(value: string): boolean {
    return value.trim().length === 0;
}

// The value as it is sent: trimmed, and nothing when blank.
function toText(value: string): string | undefined {
    return isBlank(value) ? undefined : value.trim();
}

// A hidden field is never open. A required one is open whatever the user ticked.
function isFieldOpen({ visible, required }: PublicationFieldState, checked: boolean): boolean {
    return visible && (required || checked);
}
