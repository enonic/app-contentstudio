// State of the fields on the second step of the publish or request dialog: what the user
// entered, whether each field shows and is required, and what the dialog does as a result.
// Kept apart from the dialog store, so typing in a field does not run again what is derived
// from the items.
// The commands that change this state live in `./commands/fields`.

import { computed, map } from 'nanostores';
import { $config } from '../../../shared/config/config.store';
import {
    $hasPublishOrRequestFailedChecks,
    $isPublishOrRequestNextAllowed,
    $isPublishOrRequestPublishNowAllowed,
    $isPublishOrRequestSchedulable,
    $publishOrRequestCapability,
    type PublishOrRequestCapability,
} from './publishOrRequestDialog.store';

export type PublishOrRequestFieldsStore = {
    // Assign to: the user's choice to assign, kept while the field is required
    assignChecked: boolean;
    assigneeIds: string[];

    // Scheduled publish: the user's choice to schedule
    scheduleChecked: boolean;
    scheduleFrom: Date | undefined;
    scheduleTo: Date | undefined;

    // What the schedule inputs report about the text typed in them
    scheduleFromError: string | undefined;
    scheduleToError: string | undefined;

    // Title and comment
    title: string;
    comment: string;
};

/** Whether a field shows, and whether it must be filled. A required checkbox field has no checkbox. */
export type PublishOrRequestFieldState = {
    visible: boolean;
    required: boolean;
};

export type PublishOrRequestFieldStates = Record<
    'assign' | 'schedule' | 'title' | 'comment',
    PublishOrRequestFieldState
>;

/** What is wrong with the dates of the schedule: "online to" has passed, or is not after "online from". */
export type PublishOrRequestScheduleProblem = 'to-in-past' | 'to-not-after-from';

/** What the dialog does with the items: publishes them now, at the dates entered, or asks someone to. */
export type PublishOrRequestAction = 'publish' | 'schedule' | 'request';

export const INITIAL_PUBLISH_OR_REQUEST_FIELDS_STATE: PublishOrRequestFieldsStore = {
    // Assign to: the user's choice to assign, kept while the field is required
    assignChecked: false,
    assigneeIds: [],

    // Scheduled publish: the user's choice to schedule
    scheduleChecked: false,
    scheduleFrom: undefined,
    scheduleTo: undefined,

    // What the schedule inputs report about the text typed in them
    scheduleFromError: undefined,
    scheduleToError: undefined,

    // Title and comment
    title: '',
    comment: '',
};

export const $publishOrRequestFields = map<PublishOrRequestFieldsStore>({
    ...INITIAL_PUBLISH_OR_REQUEST_FIELDS_STATE,
});

/** True when the assignees are asked for: the field is required, or the user ticked it. */
export const $isPublishOrRequestAssignOpen = computed(
    [$publishOrRequestCapability, $hasPublishOrRequestFailedChecks, $publishOrRequestFields],
    (capability, hasFailedChecks, { assignChecked }): boolean =>
        isFieldOpen(getAssignFieldState(capability, hasFailedChecks), assignChecked),
);

/** True when the schedule is asked for: the field shows and the user ticked it. */
export const $isPublishOrRequestScheduleOpen = computed(
    [$isPublishOrRequestSchedulable, $publishOrRequestFields],
    (schedulable, { scheduleChecked }): boolean => isFieldOpen(getScheduleFieldState(schedulable), scheduleChecked),
);

/**
 * What is wrong with the dates entered, while the schedule is asked for.
 * Checked against the time the fields last changed.
 */
export const $publishOrRequestScheduleProblem = computed(
    [$isPublishOrRequestScheduleOpen, $publishOrRequestFields],
    (isOpen, { scheduleFrom, scheduleTo }): PublishOrRequestScheduleProblem | undefined =>
        isOpen ? getScheduleProblem(scheduleFrom, scheduleTo, new Date()) : undefined,
);

/**
 * What the dialog does, following what the user ticked and what they may do. A request with
 * a schedule is still a request.
 */
export const $publishOrRequestAction = computed(
    [$isPublishOrRequestAssignOpen, $isPublishOrRequestScheduleOpen],
    (isAssignOpen, isScheduleOpen): PublishOrRequestAction => getAction(isAssignOpen, isScheduleOpen),
);

/**
 * Whether each field shows and is required. It reads no typed value, so typing in a field
 * leaves it as it is.
 */
export const $publishOrRequestFieldStates = computed(
    [
        $publishOrRequestCapability,
        $hasPublishOrRequestFailedChecks,
        $isPublishOrRequestSchedulable,
        $isPublishOrRequestAssignOpen,
        $isPublishOrRequestScheduleOpen,
    ],
    (capability, hasFailedChecks, schedulable, isAssignOpen, isScheduleOpen): PublishOrRequestFieldStates => ({
        assign: getAssignFieldState(capability, hasFailedChecks),
        schedule: getScheduleFieldState(schedulable),
        title: getTitleFieldState(isAssignOpen),
        comment: getCommentFieldState(isAssignOpen, isScheduleOpen),
    }),
);

/** True when everything asked for on the second step is entered, and the dates are right. */
export const $isPublishOrRequestFieldsFilled = computed(
    [
        $publishOrRequestFields,
        $publishOrRequestFieldStates,
        $isPublishOrRequestAssignOpen,
        $isPublishOrRequestScheduleOpen,
        $publishOrRequestScheduleProblem,
        $config,
    ],
    (fields, { title, comment }, isAssignOpen, isScheduleOpen, scheduleProblem, { requiredPublishFrom }): boolean => {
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
export const $isPublishOrRequestSubmitAllowed = computed(
    [
        $publishOrRequestAction,
        $isPublishOrRequestNextAllowed,
        $isPublishOrRequestPublishNowAllowed,
        $isPublishOrRequestFieldsFilled,
    ],
    (action, isNextAllowed, isPublishNowAllowed, isFieldsFilled): boolean =>
        isFieldsFilled && (action === 'request' ? isNextAllowed : isPublishNowAllowed),
);

// *
// * Internal
// *

// The three states a field can be in. Shared, so a state that did not change is the same object.
const HIDDEN_FIELD_STATE: PublishOrRequestFieldState = { visible: false, required: false };
const OPTIONAL_FIELD_STATE: PublishOrRequestFieldState = { visible: true, required: false };
const REQUIRED_FIELD_STATE: PublishOrRequestFieldState = { visible: true, required: true };

// Hidden from who cannot request. Required when requesting is all that is left: the user cannot
// publish, or a check fails.
function getAssignFieldState(
    capability: PublishOrRequestCapability,
    hasFailedChecks: boolean,
): PublishOrRequestFieldState {
    if (capability === 'publish' || capability === 'none') return HIDDEN_FIELD_STATE;

    return capability === 'request' || hasFailedChecks ? REQUIRED_FIELD_STATE : OPTIONAL_FIELD_STATE;
}

// Hidden while nothing to publish can be scheduled. Never required.
function getScheduleFieldState(schedulable: boolean): PublishOrRequestFieldState {
    return schedulable ? OPTIONAL_FIELD_STATE : HIDDEN_FIELD_STATE;
}

// The title of the publish request: asked for with the assignees, and never without them.
function getTitleFieldState(isAssignOpen: boolean): PublishOrRequestFieldState {
    return isAssignOpen ? REQUIRED_FIELD_STATE : HIDDEN_FIELD_STATE;
}

// Always shown. Required for a schedule, to say what it is about. A request has its title
// for that, with or without a schedule.
function getCommentFieldState(isAssignOpen: boolean, isScheduleOpen: boolean): PublishOrRequestFieldState {
    return getAction(isAssignOpen, isScheduleOpen) === 'schedule' ? REQUIRED_FIELD_STATE : OPTIONAL_FIELD_STATE;
}

// Without "online to" the items stay online, so nothing can be wrong. Without "online from"
// they go online now.
function getScheduleProblem(
    from: Date | undefined,
    to: Date | undefined,
    now: Date,
): PublishOrRequestScheduleProblem | undefined {
    if (to == null) return undefined;
    if (to.getTime() <= now.getTime()) return 'to-in-past';

    return to.getTime() <= (from ?? now).getTime() ? 'to-not-after-from' : undefined;
}

// Assignees make it a request, with or without a schedule.
function getAction(isAssignOpen: boolean, isScheduleOpen: boolean): PublishOrRequestAction {
    if (isAssignOpen) return 'request';

    return isScheduleOpen ? 'schedule' : 'publish';
}

// A schedule takes a date and nothing wrong with the dates. "Online from" can be left empty,
// to go online now, unless the configuration asks for it.
function isScheduleFilled(
    { scheduleFrom, scheduleTo, scheduleFromError, scheduleToError }: PublishOrRequestFieldsStore,
    problem: PublishOrRequestScheduleProblem | undefined,
    requiredPublishFrom: boolean,
): boolean {
    if (scheduleFromError != null || scheduleToError != null || problem != null) return false;
    if (requiredPublishFrom) return scheduleFrom != null;

    return scheduleFrom != null || scheduleTo != null;
}

function isBlank(value: string): boolean {
    return value.trim().length === 0;
}

// A hidden field is never open. A required one is open whatever the user ticked.
function isFieldOpen({ visible, required }: PublishOrRequestFieldState, checked: boolean): boolean {
    return visible && (required || checked);
}
