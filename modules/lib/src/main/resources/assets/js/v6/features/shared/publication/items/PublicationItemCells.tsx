// The two cells a row of a list of items to publish ends with: what stands in the way of
// publishing the item, and its publish status. One width each, so they line up down the
// main items and the dependencies.

import { type ReactElement } from 'react';
import type { PublishBlocker } from '../../../../shared/lib/cms/content/publishChecks';
import { ContentRow } from '../../lists';
import { PublicationItemStatus } from './PublicationItemStatus';

export type PublicationItemStatusCellProps = {
    /** In the order they are shown. */
    blockers: readonly PublishBlocker[];
};

const PUBLICATION_ITEM_STATUS_CELL_NAME = 'PublicationItemStatusCell';
const PUBLICATION_PUBLISH_STATUS_CELL_NAME = 'PublicationPublishStatusCell';

/** Left out where the dialog is as wide as the screen: it has its own width from `md` up. */
export const PublicationItemStatusCell = ({ blockers }: PublicationItemStatusCellProps): ReactElement => (
    <ContentRow.Cell interactive={false} className="w-32 shrink-0 max-md:hidden">
        <PublicationItemStatus blockers={blockers} />
    </ContentRow.Cell>
);

PublicationItemStatusCell.displayName = PUBLICATION_ITEM_STATUS_CELL_NAME;

/** Its text keeps to the end of the row, so a short one leaves no gap there. */
export const PublicationPublishStatusCell = (): ReactElement => (
    <ContentRow.Status className="shrink-0 sm:flex sm:w-40 sm:justify-end" />
);

PublicationPublishStatusCell.displayName = PUBLICATION_PUBLISH_STATUS_CELL_NAME;
