// Second entry of the publication dialog's summary: what is sent of the second step besides
// the title. A group with the dates suggested by a request, who it is assigned to and the
// comment, in the order of that step. Each row hides itself; the group goes when none shows.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { Timeline } from '../../../../shared/ui/timeline';
import { $publicationSummaryDetails } from '../../model/publicationFields.store';
import { PublicationSummaryAssignEntry } from './PublicationSummaryAssignEntry';
import { PublicationSummaryCommentEntry } from './PublicationSummaryCommentEntry';
import { PublicationSummaryOnlineEntry } from './PublicationSummaryOnlineEntry';

const PUBLICATION_SUMMARY_INFO_ENTRY_NAME = 'PublicationSummaryInfoEntry';

export const PublicationSummaryInfoEntry = (): ReactElement | null => {
    const { comment, assigneeNames } = useStore($publicationSummaryDetails);

    const hasInfo = comment != null || assigneeNames.length > 0;
    if (!hasInfo) return null;

    return (
        // ? The padding sets the group apart from the entries below.
        <Timeline.Group data-component={PUBLICATION_SUMMARY_INFO_ENTRY_NAME} className="pb-4">
            <PublicationSummaryOnlineEntry placement="details" />
            <PublicationSummaryAssignEntry />
            <PublicationSummaryCommentEntry />
        </Timeline.Group>
    );
};

PublicationSummaryInfoEntry.displayName = PUBLICATION_SUMMARY_INFO_ENTRY_NAME;
