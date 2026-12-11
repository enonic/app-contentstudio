// First step of the publication dialog: the items to publish, their dependencies
// and their checks. With "Publish tree" the descendants of the items are listed under them.

import { Checkbox, Dialog, GridList } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { CornerDownRight, LoaderCircle } from 'lucide-react';
import { Fragment, type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { useItemsWithUnpublishedChildren } from '../../../../entities/content';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { useBreakpoints } from '../../../../shared/lib/hooks/useBreakpoints';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { DependantsSelectAll } from '../../../../shared/ui/dialogs/dependants/DependantsSelectAll';
import { ContentRow, DependantsSeparator, SplitList } from '../../../shared/lists';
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
    $hasPublicationExcludedDependants,
    $isPublicationSelectionSynced,
    $publicationCapability,
    $publicationDependantsSelection,
    $publicationDialog,
    $publicationPrimaryRows,
    $publicationShownDependants,
    getPublicationItemBlockers,
    type PublicationDialogStep,
} from '../../model/publicationDialog.store';
import { PublicationItemStatus } from '../items/PublicationItemStatus';
import { PublicationStatusEntry } from '../warnings/PublicationStatusEntry';
import { PublicationWarnings } from '../warnings/PublicationWarnings';

const PUBLICATION_ITEMS_STEP_NAME = 'PublicationItemsStep';

const STEP: PublicationDialogStep = 'items';

export const PublicationItemsStep = (): ReactElement => {
    const {
        tree,
        items,
        excludedItemIds,
        excludeChildrenIds,
        dependantIds,
        loading,
        excludedDependantIds,
        appliedExcludedDependantIds,
        requiredDependantIds,
        showExcluded,
        invalidIds,
        inProgressIds,
        notPublishableIds,
    } = useStore($publicationDialog, {
        keys: [
            'tree',
            'items',
            'excludedItemIds',
            'excludeChildrenIds',
            'dependantIds',
            'loading',
            'excludedDependantIds',
            'appliedExcludedDependantIds',
            'requiredDependantIds',
            'showExcluded',
            'invalidIds',
            'inProgressIds',
            'notPublishableIds',
        ],
    });
    // Asked for "Include child items" only, which "Publish tree" does not offer.
    const itemsWithUnpublishedChildren = useItemsWithUnpublishedChildren(tree ? NO_ITEMS : items);
    const primaryRows = useStore($publicationPrimaryRows);
    const hasMoreDescendants = useStore($hasMorePublicationDescendants);
    const shownDependants = useStore($publicationShownDependants);
    const hasMoreDependants = useStore($hasMorePublicationDependants);
    const hasExcludedDependants = useStore($hasPublicationExcludedDependants);
    const dependantsSelection = useStore($publicationDependantsSelection);
    const isSelectionSynced = useStore($isPublicationSelectionSynced);
    const capability = useStore($publicationCapability);

    // ? The status column says more than the badge on the content type icon, so the badge
    // ? shows only where that column is left out: below `md`.
    const { md: isStatusColumnShown } = useBreakpoints();

    const dependenciesLabel = useI18n('dialog.dependencies');
    const allExcludedMessage = useI18n('dialog.dependencies.allExcluded');

    const hasDependencies = dependantIds.length > 0;
    const isDependantStatusKnown = (item: ContentSummary): boolean =>
        !hasContentIdInIds(item.getContentId(), excludedDependantIds) &&
        !hasContentIdInIds(item.getContentId(), appliedExcludedDependantIds);
    const checks = { invalidIds, inProgressIds, notPublishableIds };
    const isOneItemIncluded = items.length - excludedItemIds.length === 1;

    // The row of a descendant or of a dependency: both are ticked, unticked and checked alike.
    const renderDependantRow = (item: ContentSummary, variant?: 'detailed'): ReactElement => (
        <ContentRow
            key={item.getId()}
            content={item}
            id={item.getId()}
            disabled={loading}
            layout="mobile-selectable-status-below"
        >
            <ContentRow.Checkbox
                checked={!hasContentIdInIds(item.getContentId(), excludedDependantIds)}
                onCheckedChange={(checked) => setPublicationDependantIncluded(item.getContentId(), checked)}
                disabled={loading || hasContentIdInIds(item.getContentId(), requiredDependantIds)}
            />
            <ContentRow.Label action="edit" variant={variant} hideStatus={isStatusColumnShown} />
            {/* Blank when unticked, and when ticked again but not applied yet. */}
            <ContentRow.Cell interactive={false} className={ITEM_STATUS_CELL_CLASS_NAME}>
                {isDependantStatusKnown(item) && (
                    <PublicationItemStatus
                        blockers={getPublicationItemBlockers(item.getContentId(), checks, capability)}
                    />
                )}
            </ContentRow.Cell>
            <ContentRow.Status className={PUBLISH_STATUS_CELL_CLASS_NAME} />
        </ContentRow>
    );

    return (
        <Dialog.StepContent step={STEP}>
            <div className="sticky -top-2 z-1 -mx-2 -mt-2 px-2 pt-2 pb-5 bg-surface-neutral">
                {loading ? <LoadingEntry /> : <PublicationWarnings />}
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
                        if (kind === 'descendant') return renderDependantRow(item, 'detailed');

                        const isIncluded = !hasContentIdInIds(item.getContentId(), excludedItemIds);

                        return (
                            <Fragment key={item.getId()}>
                                <ContentRow
                                    content={item}
                                    id={item.getId()}
                                    disabled={loading}
                                    layout="mobile-selectable-status-below"
                                >
                                    {/* The last ticked item stays so. */}
                                    <ContentRow.Checkbox
                                        checked={isIncluded}
                                        onCheckedChange={(checked) =>
                                            setPublicationItemIncluded(item.getContentId(), checked)
                                        }
                                        disabled={loading || (isIncluded && isOneItemIncluded)}
                                    />
                                    <ContentRow.Label
                                        action="edit"
                                        variant="detailed"
                                        hideStatus={isStatusColumnShown}
                                    />
                                    {/* Blank when unticked: the checks are of what is published. */}
                                    <ContentRow.Cell interactive={false} className={ITEM_STATUS_CELL_CLASS_NAME}>
                                        {isIncluded && (
                                            <PublicationItemStatus
                                                blockers={getPublicationItemBlockers(
                                                    item.getContentId(),
                                                    checks,
                                                    capability,
                                                )}
                                            />
                                        )}
                                    </ContentRow.Cell>
                                    <ContentRow.Status className={PUBLISH_STATUS_CELL_CLASS_NAME} />
                                </ContentRow>

                                {/* Offered until the lookup says every child is published already. */}
                                {/* Not with "Publish tree": the children come along by definition. */}
                                {!tree &&
                                    item.hasChildren() &&
                                    (itemsWithUnpublishedChildren?.has(item.getId()) ?? true) && (
                                        <IncludeChildrenRow
                                            item={item}
                                            included={!hasContentIdInIds(item.getContentId(), excludeChildrenIds)}
                                            disabled={loading || !isIncluded}
                                        />
                                    )}
                            </Fragment>
                        );
                    }}
                />

                {/* The toggle is offered once the exclusions are applied; a staged one is never hidden. */}
                <DependantsSeparator
                    label={dependenciesLabel}
                    hasExcluded={hasExcludedDependants && isSelectionSynced}
                    showExcluded={showExcluded}
                    onToggleExcluded={togglePublicationShowExcluded}
                    hidden={!hasDependencies}
                    disabled={loading}
                />

                {hasDependencies && (
                    <div>
                        {dependantsSelection.count > 0 && (
                            <DependantsSelectAll
                                selection={dependantsSelection}
                                onToggle={togglePublicationDependantsSelection}
                                disabled={loading}
                            />
                        )}

                        <SplitList.Secondary
                            items={shownDependants}
                            getItemId={(item) => item.getId()}
                            emptyMessage={allExcludedMessage}
                            disabled={loading}
                            loading={loading}
                            hasMore={hasMoreDependants}
                            onEndReached={loadMorePublicationDependants}
                            renderRow={(item) => renderDependantRow(item)}
                        />
                    </div>
                )}
            </SplitList>
        </Dialog.StepContent>
    );
};

PublicationItemsStep.displayName = PUBLICATION_ITEMS_STEP_NAME;

// *
// * Internal
// *

// ? The rows of both lists have the same columns: checkbox, label, status, publish status.
// ? The last two have one width each, so they line up down the items and the dependencies.

const NO_ITEMS: readonly ContentSummary[] = [];

// Left out where the dialog is as wide as the screen: it has its own width from `md` up.
const ITEM_STATUS_CELL_CLASS_NAME = 'w-32 shrink-0 max-md:hidden';

// Its text keeps to the end of the row, so a short one leaves no gap there.
const PUBLISH_STATUS_CELL_CLASS_NAME = 'shrink-0 sm:flex sm:w-40 sm:justify-end';

type IncludeChildrenRowProps = {
    item: ContentSummary;
    included: boolean;
    disabled: boolean;
};

// Row under a main item: whether its children come along as dependencies.
// It starts a step in from the label of the item, past the checkbox.
function IncludeChildrenRow({ item, included, disabled }: IncludeChildrenRowProps): ReactElement {
    const label = useI18n('dialog.includeChildren');

    return (
        <GridList.Row id={`${item.getId()}-children`} disabled={disabled} className="gap-3 px-2.5 -mt-1">
            <GridList.Cell className="flex items-center gap-2.5 ps-9.5">
                <CornerDownRight className="size-4 shrink-0" />
                <GridList.Action>
                    <Checkbox
                        className="font-semibold"
                        checked={included}
                        onCheckedChange={(checked) =>
                            setPublicationItemChildrenIncluded(item.getContentId(), checked === true)
                        }
                        disabled={disabled}
                        label={label}
                    />
                </GridList.Action>
            </GridList.Cell>
        </GridList.Row>
    );
}

// Shown in place of the warnings while the dependencies are resolved.
function LoadingEntry(): ReactElement {
    const label = useI18n('dialog.statusBar.loading');

    return (
        <PublicationStatusEntry>
            <LoaderCircle className="size-6 animate-spin text-subtle" />
            <span className="text-sm font-semibold">{label}</span>
        </PublicationStatusEntry>
    );
}
