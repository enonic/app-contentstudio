// The row of an item that comes along with the main ones in a list of items to publish, a
// dependency or a descendant: ticked or unticked, with what stands in the way of publishing it.

import { type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import type { PublishBlocker } from '../../../../shared/lib/cms/content/publishChecks';
import { ContentRow } from '../../lists';
import { PublicationItemStatusCell, PublicationPublishStatusCell } from './PublicationItemCells';

export type PublicationDependantRowProps = {
    item: ContentSummary;
    included: boolean;
    /** Cannot be unticked. */
    required: boolean;
    disabled: boolean;
    /** In the order they are shown. Left out, the row has no status column. */
    blockers?: readonly PublishBlocker[];
    /** True where the status column shows: it says more than the badge on the icon, which goes. */
    badgeHidden?: boolean;
    variant?: 'detailed';
    onIncludedChange: (included: boolean) => void;
};

const PUBLICATION_DEPENDANT_ROW_NAME = 'PublicationDependantRow';

export const PublicationDependantRow = ({
    item,
    included,
    required,
    disabled,
    blockers,
    badgeHidden,
    variant,
    onIncludedChange,
}: PublicationDependantRowProps): ReactElement => (
    <ContentRow content={item} id={item.getId()} disabled={disabled} layout="mobile-selectable-status-below">
        <ContentRow.Checkbox checked={included} onCheckedChange={onIncludedChange} disabled={disabled || required} />
        <ContentRow.Label action="edit" variant={variant} hideStatus={blockers != null && badgeHidden} />
        {blockers != null && <PublicationItemStatusCell blockers={blockers} />}
        <PublicationPublishStatusCell />
    </ContentRow>
);

PublicationDependantRow.displayName = PUBLICATION_DEPENDANT_ROW_NAME;
