// Comment field of the publication dialog's second step. Its name, control and help line
// follow what the dialog does:
// - A publish: "Description", on one line, kept with the versions of the items.
// - A request: "Comment", in a text area, the first one of its conversation.

import { Input, TextArea, usePrefixedId } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { setPublicationComment } from '../../model/commands/fields';
import {
    $isPublicationDescriptionTooLong,
    $publicationAction,
    $publicationFieldStates,
    $publicationFields,
    PUBLICATION_DESCRIPTION_MAX_LENGTH,
    type PublicationAction,
} from '../../model/publicationFields.store';
import { PublicationFieldLabel } from './PublicationFieldLabel';

const PUBLICATION_COMMENT_FIELD_NAME = 'PublicationCommentField';

export const PublicationCommentField = (): ReactElement => {
    const { comment } = useStore($publicationFields, { keys: ['comment'] });
    const { comment: state } = useStore($publicationFieldStates);
    const action = useStore($publicationAction);
    const isTooLong = useStore($isPublicationDescriptionTooLong);

    const baseId = useId();
    const controlBaseId = `${PUBLICATION_COMMENT_FIELD_NAME}-${baseId}-control`;
    const helpId = `${PUBLICATION_COMMENT_FIELD_NAME}-${baseId}-help`;
    // ? The control prefixes the id it is given, so the label points at the prefixed one.
    const controlId = usePrefixedId(controlBaseId);

    const isRequest = action === 'request';

    const commentLabel = useI18n('field.comment.label');
    const descriptionLabel = useI18n('field.description');
    const helpText = useI18n(HELP_KEYS[action]);
    const placeholder = useI18n('field.comment.aria.label');
    const tooLongError = useI18n('dialog.publication.description.tooLong', PUBLICATION_DESCRIPTION_MAX_LENGTH);

    return (
        <div data-component={PUBLICATION_COMMENT_FIELD_NAME} className="flex flex-col gap-2">
            <PublicationFieldLabel
                label={isRequest ? commentLabel : descriptionLabel}
                helpText={helpText}
                required={state.required}
                htmlFor={controlId}
                helpId={helpId}
            />
            {isRequest ? (
                <TextArea
                    id={controlBaseId}
                    placeholder={placeholder}
                    value={comment}
                    onInput={(event) => setPublicationComment(event.currentTarget.value)}
                    rows={2}
                    autoSize
                    aria-describedby={helpId}
                    aria-required={state.required}
                />
            ) : (
                <Input
                    id={controlBaseId}
                    value={comment}
                    onInput={(event) => setPublicationComment(event.currentTarget.value)}
                    error={isTooLong ? tooLongError : undefined}
                    aria-describedby={helpId}
                    aria-required={state.required}
                />
            )}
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
