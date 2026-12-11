// Title field of the publication dialog's second step: the title of the publish request.

import { Input, usePrefixedId } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { setPublicationTitle } from '../../model/commands/fields';
import { $publicationFieldStates, $publicationFields } from '../../model/publicationFields.store';
import { PublicationFieldLabel } from './PublicationFieldLabel';

const PUBLICATION_TITLE_FIELD_NAME = 'PublicationTitleField';

export const PublicationTitleField = (): ReactElement => {
    const { title } = useStore($publicationFields, { keys: ['title'] });
    const { title: state } = useStore($publicationFieldStates);

    const baseId = useId();
    const inputBaseId = `${PUBLICATION_TITLE_FIELD_NAME}-${baseId}-input`;
    const helpId = `${PUBLICATION_TITLE_FIELD_NAME}-${baseId}-help`;
    // ? The input prefixes the id it is given, so the label points at the prefixed one.
    const inputId = usePrefixedId(inputBaseId);

    const label = useI18n('field.title');
    const helpText = useI18n('dialog.publication.title.help');

    return (
        <div data-component={PUBLICATION_TITLE_FIELD_NAME} className="flex flex-col gap-2">
            <PublicationFieldLabel
                label={label}
                helpText={helpText}
                required={state.required}
                htmlFor={inputId}
                helpId={helpId}
            />
            <Input
                id={inputBaseId}
                value={title}
                onInput={(event) => setPublicationTitle(event.currentTarget.value)}
                aria-describedby={helpId}
                aria-required={state.required}
            />
        </div>
    );
};

PublicationTitleField.displayName = PUBLICATION_TITLE_FIELD_NAME;
