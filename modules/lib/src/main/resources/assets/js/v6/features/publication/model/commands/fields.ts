// Commands that change what the user entered in the fields of the publication dialog's
// second step. They only keep the values; nothing is checked or sent here.

import type { PrincipalOption } from '../../../shared/selectors/principal';
import { $publicationFields } from '../publicationFields.store';

/** Keeps whether the user ticked "Assign to". The assignees stay as they are. */
export function setPublicationAssignChecked(checked: boolean): void {
    $publicationFields.setKey('assignChecked', checked);
}

/** Replaces the assignees with the given ones: their keys, and what they were picked with. */
export function setPublicationAssignees(assignees: readonly PrincipalOption[]): void {
    $publicationFields.set({
        ...$publicationFields.get(),
        assigneeIds: assignees.map(({ id }) => id),
        assignees: [...assignees],
    });
}

/** Keeps whether the user ticked "Scheduled publish". The dates stay as they are. */
export function setPublicationScheduleChecked(checked: boolean): void {
    $publicationFields.setKey('scheduleChecked', checked);
}

/** Sets the moment the items go online, or clears it. */
export function setPublicationScheduleFrom(from: Date | undefined): void {
    $publicationFields.setKey('scheduleFrom', from);
}

/** Sets the moment the items go offline, or clears it. */
export function setPublicationScheduleTo(to: Date | undefined): void {
    $publicationFields.setKey('scheduleTo', to);
}

/** Keeps what the "online from" input reports about the text typed in it. */
export function setPublicationScheduleFromError(error: string | undefined): void {
    $publicationFields.setKey('scheduleFromError', error);
}

/** Keeps what the "online to" input reports about the text typed in it. */
export function setPublicationScheduleToError(error: string | undefined): void {
    $publicationFields.setKey('scheduleToError', error);
}

/** Checks the dates of the schedule against the current time again. */
export function refreshPublicationScheduleCheck(): void {
    $publicationFields.setKey('scheduleCheckedAt', Date.now());
}

/** Sets the title, as typed. */
export function setPublicationTitle(title: string): void {
    $publicationFields.setKey('title', title);
}

/** Sets the comment, as typed. */
export function setPublicationComment(comment: string): void {
    $publicationFields.setKey('comment', comment);
}
