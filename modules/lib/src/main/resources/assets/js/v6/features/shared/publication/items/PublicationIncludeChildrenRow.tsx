// Row under a main item in a list of items to publish: whether its children come along as
// dependencies.

import { Checkbox, cn, GridList } from '@enonic/ui';
import { CornerDownRight } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';

export type PublicationIncludeChildrenRowProps = {
    /** Id of the item the row is under. */
    itemId: string;
    /** Ticked: the children of the item come along. */
    included: boolean;
    /** The checkbox cannot be changed, e.g. while the item itself is unticked. */
    disabled: boolean;
    /** True when the row of the item starts with a checkbox: this one then starts past it. */
    indented?: boolean;
    /** Called with the new state when the checkbox is ticked or unticked. */
    onIncludedChange: (included: boolean) => void;
};

const PUBLICATION_INCLUDE_CHILDREN_ROW_NAME = 'PublicationIncludeChildrenRow';

export const PublicationIncludeChildrenRow = ({
    itemId,
    included,
    disabled,
    indented = false,
    onIncludedChange,
}: PublicationIncludeChildrenRowProps): ReactElement => {
    const label = useI18n('dialog.includeChildren');

    return (
        <GridList.Row id={`${itemId}-children`} disabled={disabled} className="gap-3 px-2.5 -mt-1">
            <GridList.Cell className={cn('flex items-center gap-2.5', indented ? 'ps-9.5' : 'ps-2.5')}>
                <CornerDownRight className="size-4 shrink-0" />
                <GridList.Action>
                    <Checkbox
                        className="font-semibold"
                        checked={included}
                        onCheckedChange={(checked) => onIncludedChange(checked === true)}
                        disabled={disabled}
                        label={label}
                    />
                </GridList.Action>
            </GridList.Cell>
        </GridList.Row>
    );
};

PublicationIncludeChildrenRow.displayName = PUBLICATION_INCLUDE_CHILDREN_ROW_NAME;
