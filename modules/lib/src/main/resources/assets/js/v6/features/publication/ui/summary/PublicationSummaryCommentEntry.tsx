// The comment, among the details of the publication dialog's summary: on one paragraph, and
// cut when long. Shown whenever something is typed: every action sends it. Named as on the
// second step: "Description" for a publish, "Comment" for a request.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationAction, $publicationSummaryDetails } from '../../model/publicationFields.store';

const PUBLICATION_SUMMARY_COMMENT_ENTRY_NAME = 'PublicationSummaryCommentEntry';

export const PublicationSummaryCommentEntry = (): ReactElement | null => {
    const { comment } = useStore($publicationSummaryDetails);
    const action = useStore($publicationAction);

    const commentLabel = useI18n('field.comment.label');
    const descriptionLabel = useI18n('field.description');

    if (comment == null) return null;

    return (
        <Timeline.Entry data-component={PUBLICATION_SUMMARY_COMMENT_ENTRY_NAME} className="py-1">
            <Timeline.Label className="text-sm/6 text-subtle">
                {action === 'request' ? commentLabel : descriptionLabel}
            </Timeline.Label>
            <Timeline.Text className="text-sm/6 break-words">{shortenComment(comment)}</Timeline.Text>
        </Timeline.Entry>
    );
};

PublicationSummaryCommentEntry.displayName = PUBLICATION_SUMMARY_COMMENT_ENTRY_NAME;

// *
// * Internal
// *

// How many characters of the comment the summary shows.
const COMMENT_MAX_LENGTH = 120;

// Line breaks and runs of spaces become one space; what goes past the limit becomes "…".
function shortenComment(comment: string): string {
    const text = comment.replace(/\s+/g, ' ');

    return text.length > COMMENT_MAX_LENGTH ? `${text.slice(0, COMMENT_MAX_LENGTH).trimEnd()}…` : text;
}
