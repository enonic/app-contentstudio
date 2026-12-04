// Last entry of the publication dialog's summary: what is sent of the second step besides the
// dates. A group with a row for the title, the comment and the assignees. Each row hides
// itself; the group goes when none shows.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationSummaryDetails } from '../../model/publicationFields.store';
import { PublicationSummaryAssigneesEntry } from './PublicationSummaryAssigneesEntry';
import { PublicationSummaryCommentEntry } from './PublicationSummaryCommentEntry';
import { PublicationSummaryTitleEntry } from './PublicationSummaryTitleEntry';

const PUBLICATION_SUMMARY_INFO_ENTRY_NAME = 'PublicationSummaryInfoEntry';

export const PublicationSummaryInfoEntry = (): ReactElement | null => {
    const { title, comment, assigneeNames } = useStore($publicationSummaryDetails);

    const hasInfo = title != null || comment != null || assigneeNames.length > 0;
    if (!hasInfo) return null;

    return (
        // ? The padding sets the group apart from the entries above.
        <Timeline.Group data-component={PUBLICATION_SUMMARY_INFO_ENTRY_NAME} className="pt-10">
            <PublicationSummaryTitleEntry />
            <PublicationSummaryCommentEntry />
            <PublicationSummaryAssigneesEntry />
        </Timeline.Group>
    );
};

PublicationSummaryInfoEntry.displayName = PUBLICATION_SUMMARY_INFO_ENTRY_NAME;
