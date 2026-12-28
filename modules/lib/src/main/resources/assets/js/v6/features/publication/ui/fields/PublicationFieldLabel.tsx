// Label of a field on the publication dialog's second step: its name, a required indicator
// when it must be filled, and its help line. For the fields that can be required.

import { RequiredFieldIndicator } from '@enonic/ui';
import { type ReactElement } from 'react';

export type PublicationFieldLabelProps = {
    label: string;
    helpText: string;
    required: boolean;
    /** Id of the control the label names. Without it the name is plain text. */
    htmlFor?: string;
    /** Id given to the help line, for the control to point at with `aria-describedby`. */
    helpId?: string;
};

const PUBLICATION_FIELD_LABEL_NAME = 'PublicationFieldLabel';

const NAME_CLASS_NAME = 'block text-base font-semibold text-main [overflow-wrap:anywhere]';

export const PublicationFieldLabel = ({
    label,
    helpText,
    required,
    htmlFor,
    helpId,
}: PublicationFieldLabelProps): ReactElement => {
    const mark = required && <RequiredFieldIndicator />;

    return (
        <div data-component={PUBLICATION_FIELD_LABEL_NAME}>
            {htmlFor ? (
                <label htmlFor={htmlFor} className={NAME_CLASS_NAME}>
                    {label}
                    {mark}
                </label>
            ) : (
                <span className={NAME_CLASS_NAME}>
                    {label}
                    {mark}
                </span>
            )}
            <p id={helpId} className="text-sm text-subtle">
                {helpText}
            </p>
        </div>
    );
};

PublicationFieldLabel.displayName = PUBLICATION_FIELD_LABEL_NAME;
