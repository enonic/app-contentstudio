// First step of the publication dialog: the items to publish, their dependencies
// and their checks. With "Publish tree" the descendants of the items are listed under them.

import { Dialog } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useEffect, useRef } from 'react';
import type { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { useItemsWithUnpublishedChildren } from '../../../../entities/content';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { useBreakpoints } from '../../../../shared/lib/hooks/useBreakpoints';
import { ContentRow, SplitList } from '../../../shared/lists';
import { PublicationDependantRow } from '../../../shared/publication/items/PublicationDependantRow';
import { PublicationDependants } from '../../../shared/publication/items/PublicationDependants';
import { PublicationIncludeChildrenRow } from '../../../shared/publication/items/PublicationIncludeChildrenRow';
import {
    PublicationItemStatusCell,
    PublicationPublishStatusCell,
} from '../../../shared/publication/items/PublicationItemCells';
import { setPublicationItemChildrenIncluded, setPublicationItemIncluded } from '../../model/commands/items';
import { loadMorePublicationDependants, loadMorePublicationDescendants } from '../../model/commands/load';
import {
    setPublicationDependantIncluded,
    togglePublicationDependantsSelection,
    togglePublicationShowExcluded,
} from '../../model/commands/selection';
import {
    $hasMorePublicationDependants,
    $hasMorePublicationDescendants,
    $hasPublicationDependants,
    $hasPublicationExcludedDependants,
    $isPublicationSelectionSynced,
    $publicationCapability,
    $publicationDependantsSelection,
    $publicationDialog,
    $publicationPrimaryRows,
    $publicationShownDependants,
    getPublicationItemBlockers,
    type PublicationDialogStep,
    type PublicationItemBlocker,
} from '../../model/publicationDialog.store';
import { PublicationWarnings } from '../warnings/PublicationWarnings';

const PUBLICATION_ITEMS_STEP_NAME = 'PublicationItemsStep';

const STEP: PublicationDialogStep = 'items';

export const PublicationItemsStep = (): ReactElement => {
    const {
        tree,
        items,
        excludedItemIds,
        excludeChildrenIds,
        loading,
        excludedDependantIds,
        requiredDependantIds,
        showExcluded,
        rowChecks,
    } = useStore($publicationDialog, {
        keys: [
            'tree',
            'items',
            'excludedItemIds',
            'excludeChildrenIds',
            'loading',
            'excludedDependantIds',
            'requiredDependantIds',
            'showExcluded',
            'rowChecks',
        ],
    });
    // Asked for "Include child items" only, which "Publish tree" does not offer.
    const itemsWithUnpublishedChildren = useItemsWithUnpublishedChildren(tree ? NO_ITEMS : items);
    const primaryRows = useStore($publicationPrimaryRows);
    const hasMoreDescendants = useStore($hasMorePublicationDescendants);
    const shownDependants = useStore($publicationShownDependants);
    const hasDependants = useStore($hasPublicationDependants);
    const hasMoreDependants = useStore($hasMorePublicationDependants);
    const hasExcludedDependants = useStore($hasPublicationExcludedDependants);
    const dependantsSelection = useStore($publicationDependantsSelection);
    const isSelectionSynced = useStore($isPublicationSelectionSynced);
    const capability = useStore($publicationCapability);

    // ? The status column says more than the badge on the content type icon, so the badge
    // ? shows only where that column is left out: below `md`.
    const { md: isStatusColumnShown } = useBreakpoints();

    const statusRef = useRef<HTMLDivElement>(null);

    // A button of the warnings goes while the list loads, and the focus it had with it.
    useEffect(() => {
        if (document.activeElement === document.body) statusRef.current?.focus();
    }, [loading]);

    const isOneItemIncluded = items.length - excludedItemIds.length === 1;

    const getBlockers = (id: ContentId): PublicationItemBlocker[] =>
        getPublicationItemBlockers(id, rowChecks, capability);

    return (
        <Dialog.StepContent step={STEP}>
            <div ref={statusRef} tabIndex={-1} className={STATUS_AREA_CLASS_NAME}>
                <PublicationWarnings />
            </div>

            <SplitList>
                <SplitList.Primary
                    items={primaryRows}
                    getItemId={({ content }) => content.getId()}
                    disabled={loading}
                    loading={loading}
                    hasMore={hasMoreDescendants}
                    onEndReached={loadMorePublicationDescendants}
                    renderRow={({ kind, content: item }) => {
                        const id = item.getContentId();

                        if (kind === 'item') {
                            return (
                                <ItemRow
                                    key={item.getId()}
                                    item={item}
                                    included={!hasContentIdInIds(id, excludedItemIds)}
                                    locked={isOneItemIncluded}
                                    loading={loading}
                                    blockers={getBlockers(id)}
                                    badgeHidden={isStatusColumnShown}
                                    childrenOffered={isChildrenOffered(item, tree, itemsWithUnpublishedChildren)}
                                    childrenIncluded={!hasContentIdInIds(id, excludeChildrenIds)}
                                />
                            );
                        }

                        // A descendant is ticked, unticked and checked as a dependency is.
                        return (
                            <PublicationDependantRow
                                key={item.getId()}
                                item={item}
                                included={!hasContentIdInIds(id, excludedDependantIds)}
                                required={hasContentIdInIds(id, requiredDependantIds)}
                                disabled={loading}
                                blockers={getBlockers(id)}
                                badgeHidden={isStatusColumnShown}
                                variant="detailed"
                                onIncludedChange={(included) => setPublicationDependantIncluded(id, included)}
                            />
                        );
                    }}
                />

                {/* The toggle is offered once the exclusions are applied; a staged one is never hidden. */}
                <PublicationDependants
                    items={shownDependants}
                    hasDependencies={hasDependants}
                    excludedIds={excludedDependantIds}
                    requiredIds={requiredDependantIds}
                    selection={dependantsSelection}
                    hasExcluded={hasExcludedDependants && isSelectionSynced}
                    showExcluded={showExcluded}
                    loading={loading}
                    hasMore={hasMoreDependants}
                    getBlockers={getBlockers}
                    onIncludedChange={setPublicationDependantIncluded}
                    onToggleAll={togglePublicationDependantsSelection}
                    onToggleExcluded={togglePublicationShowExcluded}
                    onEndReached={loadMorePublicationDependants}
                />
            </SplitList>
        </Dialog.StepContent>
    );
};

PublicationItemsStep.displayName = PUBLICATION_ITEMS_STEP_NAME;

// *
// * Internal
// *

const NO_ITEMS: readonly ContentSummary[] = [];

// Takes the focus when a button in it goes, so it shows no ring of its own.
const STATUS_AREA_CLASS_NAME = 'sticky -top-2 z-1 -mx-2 -mt-2 px-2 pt-2 pb-5 bg-surface-neutral outline-none';

type ItemRowProps = {
    /** One of the items the dialog was opened with. */
    item: ContentSummary;
    /** Ticked: it is published. */
    included: boolean;
    /** True when a single item is ticked: that one stays so. */
    locked: boolean;
    /** The dependencies are being resolved: nothing can be changed meanwhile. */
    loading: boolean;
    /** In the order they are shown. */
    blockers: readonly PublicationItemBlocker[];
    /** True where the status column shows: it says more than the badge on the icon, which goes. */
    badgeHidden: boolean;
    /** True when "Include child items" shows under the item. */
    childrenOffered: boolean;
    /** State of "Include child items". */
    childrenIncluded: boolean;
};

// The row of an item the dialog was opened with, and under it whether its children come along.
function ItemRow({
    item,
    included,
    locked,
    loading,
    blockers,
    badgeHidden,
    childrenOffered,
    childrenIncluded,
}: ItemRowProps): ReactElement {
    const id = item.getContentId();

    return (
        <>
            <ContentRow content={item} id={item.getId()} disabled={loading} layout="mobile-selectable-status-below">
                <ContentRow.Checkbox
                    checked={included}
                    onCheckedChange={(checked) => setPublicationItemIncluded(id, checked)}
                    disabled={loading || (included && locked)}
                />
                <ContentRow.Label action="edit" variant="detailed" hideStatus={badgeHidden} />
                <PublicationItemStatusCell blockers={blockers} />
                <PublicationPublishStatusCell />
            </ContentRow>

            {childrenOffered && (
                <PublicationIncludeChildrenRow
                    itemId={item.getId()}
                    included={childrenIncluded}
                    disabled={loading || !included}
                    indented
                    onIncludedChange={(isIncluded) => setPublicationItemChildrenIncluded(id, isIncluded)}
                />
            )}
        </>
    );
}

// "Include child items" is offered until the lookup says every child is published already.
// Not with "Publish tree": the children come along by definition.
function isChildrenOffered(item: ContentSummary, tree: boolean, withUnpublishedChildren: Set<string> | null): boolean {
    return !tree && item.hasChildren() && (withUnpublishedChildren?.has(item.getId()) ?? true);
}
