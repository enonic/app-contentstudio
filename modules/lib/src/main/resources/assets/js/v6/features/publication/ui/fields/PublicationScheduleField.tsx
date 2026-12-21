// Scheduled publish field of the publication dialog's second step: a checkbox that,
// once ticked, asks for when the items go online and when they go offline.
// Its help line follows what the dialog does.

import { Checkbox } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useEffect, useId } from 'react';
import { $config } from '../../../../shared/config/config.store';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { DateTimeSelector } from '../../../shared/selectors/date/DateTimeSelector';
import {
    setPublicationScheduleChecked,
    setPublicationScheduleFrom,
    setPublicationScheduleFromError,
    setPublicationScheduleTo,
    setPublicationScheduleToError,
} from '../../model/commands/fields';
import {
    $isPublicationScheduleOpen,
    $publicationAction,
    $publicationFields,
    $publicationScheduleProblem,
    type PublicationAction,
    type PublicationScheduleProblem,
} from '../../model/publicationFields.store';

const PUBLICATION_SCHEDULE_FIELD_NAME = 'PublicationScheduleField';

export const PublicationScheduleField = (): ReactElement => {
    const { scheduleChecked } = useStore($publicationFields, { keys: ['scheduleChecked'] });
    const isOpen = useStore($isPublicationScheduleOpen);
    const action = useStore($publicationAction);

    const helpId = useId();

    const label = useI18n('dialog.publication.schedule');
    const helpText = useI18n(HELP_KEYS[action]);

    return (
        <div data-component={PUBLICATION_SCHEDULE_FIELD_NAME} className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
                <Checkbox
                    className="font-semibold"
                    checked={scheduleChecked}
                    onCheckedChange={(checked) => setPublicationScheduleChecked(checked === true)}
                    label={label}
                    aria-describedby={helpId}
                />
                {/* ? Indented by the box of the checkbox and the gap after it, as the inputs below. */}
                <p id={helpId} className="pl-6 text-sm text-subtle">
                    {helpText}
                </p>
            </div>

            {isOpen && <ScheduleInputs />}
        </div>
    );
};

PublicationScheduleField.displayName = PUBLICATION_SCHEDULE_FIELD_NAME;

// *
// * Internal
// *

// On a request the dates are a suggestion to whoever publishes; otherwise they are applied.
const HELP_KEYS: Record<PublicationAction, string> = {
    publish: 'dialog.publication.schedule.help.publish',
    schedule: 'dialog.publication.schedule.help.publish',
    request: 'dialog.publication.schedule.help.request',
};

// The two date inputs. They keep their own text, and start from the dates last entered.
function ScheduleInputs(): ReactElement {
    const { scheduleFrom, scheduleTo, scheduleFromError, scheduleToError } = useStore($publicationFields, {
        keys: ['scheduleFrom', 'scheduleTo', 'scheduleFromError', 'scheduleToError'],
    });
    const problem = useStore($publicationScheduleProblem);
    const { defaultPublishFromTime, requiredPublishFrom } = useStore($config, {
        keys: ['defaultPublishFromTime', 'requiredPublishFrom'],
    });

    const onlineFromLabel = useI18n('field.onlineFrom');
    const expiresLabel = useI18n('field.expires');
    const nowLabel = useI18n('text.now');
    const fromInPastError = useI18n('field.schedule.invalid.from.past');
    const toInPastError = useI18n('dialog.publication.schedule.invalid.past');
    const toNotAfterFromError = useI18n('dialog.publication.schedule.invalid');

    // The errors are about the text typed in the inputs, so they go when the inputs go.
    useEffect(() => {
        return () => {
            setPublicationScheduleFromError(undefined);
            setPublicationScheduleToError(undefined);
        };
    }, []);

    // What an input says about its own text comes first. The order of the two dates is told
    // under "online from", as in the publish dialog.
    const fromProblemErrors: Partial<Record<PublicationScheduleProblem, string>> = {
        'from-in-past': fromInPastError,
        'to-not-after-from': toNotAfterFromError,
    };
    const fromError = scheduleFromError ?? (problem && fromProblemErrors[problem]);
    const toError = scheduleToError ?? (problem === 'to-in-past' ? toInPastError : undefined);

    return (
        <div className="flex flex-wrap gap-x-6 gap-y-2 pl-6 md:gap-y-4">
            <DateTimeSelector
                label={onlineFromLabel}
                placeholder={requiredPublishFrom ? undefined : nowLabel}
                initialValue={scheduleFrom}
                onChange={setPublicationScheduleFrom}
                onError={setPublicationScheduleFromError}
                error={fromError}
                defaultTimeValue={defaultPublishFromTime}
            />
            <DateTimeSelector
                label={expiresLabel}
                initialValue={scheduleTo}
                onChange={setPublicationScheduleTo}
                onError={setPublicationScheduleToError}
                error={toError}
                defaultTimeValue={defaultPublishFromTime}
            />
        </div>
    );
}
