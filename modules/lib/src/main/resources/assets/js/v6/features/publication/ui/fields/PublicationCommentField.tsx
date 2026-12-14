// Comment field of the publication dialog's second step: the publish message,
// or the description of the publish request. Its help line follows what the dialog does.

import { TextArea, usePrefixedId } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { setPublicationComment } from '../../model/commands/fields';
import {
    $publicationAction,
    $publicationFieldStates,
    $publicationFields,
    type PublicationAction,
} from '../../model/publicationFields.store';
import { PublicationFieldLabel } from './PublicationFieldLabel';

const PUBLICATION_COMMENT_FIELD_NAME = 'PublicationCommentField';

export const PublicationCommentField = (): ReactElement => {
    const { comment } = useStore($publicationFields, { keys: ['comment'] });
    const { comment: state } = useStore($publicationFieldStates);
    const action = useStore($publicationAction);

    const baseId = useId();
    const textAreaBaseId = `${PUBLICATION_COMMENT_FIELD_NAME}-${baseId}-textarea`;
    const helpId = `${PUBLICATION_COMMENT_FIELD_NAME}-${baseId}-help`;
    // ? The text area prefixes the id it is given, so the label points at the prefixed one.
    const textAreaId = usePrefixedId(textAreaBaseId);

    const label = useI18n('field.comment.label');
    const helpText = useI18n(HELP_KEYS[action]);
    const placeholder = useI18n('field.comment.aria.label');

    return (
        <div data-component={PUBLICATION_COMMENT_FIELD_NAME} className="flex flex-col gap-2">
            <PublicationFieldLabel
                label={label}
                helpText={helpText}
                required={state.required}
                htmlFor={textAreaId}
                helpId={helpId}
            />
            <TextArea
                id={textAreaBaseId}
                placeholder={placeholder}
                value={comment}
                onInput={(event) => setPublicationComment(event.currentTarget.value)}
                rows={2}
                autoSize
                aria-describedby={helpId}
                aria-required={state.required}
            />
        </div>
    );
};

PublicationCommentField.displayName = PUBLICATION_COMMENT_FIELD_NAME;

// *
// * Internal
// *

// A publish keeps the comment with the versions; a request shows it in its conversation.
const HELP_KEYS: Record<PublicationAction, string> = {
    publish: 'dialog.publication.comment.help.publish',
    schedule: 'dialog.publication.comment.help.publish',
    request: 'dialog.publication.comment.help.request',
};
