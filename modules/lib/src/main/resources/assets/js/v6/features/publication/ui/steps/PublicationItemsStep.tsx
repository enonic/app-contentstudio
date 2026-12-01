// First step of the publication dialog: the items to publish, their dependencies
// and their checks.

import { Checkbox, Dialog, GridList } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { CornerDownRight, LoaderCircle } from 'lucide-react';
import { Fragment, type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { useItemsWithUnpublishedChildren } from '../../../../entities/content';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { DependantsSelectAll } from '../../../../shared/ui/dialogs/dependants/DependantsSelectAll';
import { ContentRow, DependantsSeparator, SplitList } from '../../../shared/lists';
import { removePublicationItem, setPublicationItemChildrenIncluded } from '../../model/commands/items';
import { loadMorePublicationDependants } from '../../model/commands/load';
import {
    setPublicationDependantIncluded,
    togglePublicationDependantsSelection,
    togglePublicationShowExcluded,
} from '../../model/commands/selection';
import {
    $hasMorePublicationDependants,
    $hasPublicationExcludedDependants,
    $isPublicationSelectionSynced,
    $publicationDependantsSelection,
    $publicationDialog,
    $publicationShownDependants,
    type PublicationDialogStep,
} from '../../model/publicationDialog.store';
import { PublicationStatusEntry } from '../warnings/PublicationStatusEntry';
import { PublicationWarnings } from '../warnings/PublicationWarnings';

const PUBLICATION_ITEMS_STEP_NAME = 'PublicationItemsStep';

const STEP: PublicationDialogStep = 'items';

export const PublicationItemsStep = (): ReactElement => {
    const {
        items,
        excludeChildrenIds,
        dependantIds,
        loading,
        excludedDependantIds,
        requiredDependantIds,
        showExcluded,
    } = useStore($publicationDialog, {
        keys: [
            'items',
            'excludeChildrenIds',
            'dependantIds',
            'loading',
            'excludedDependantIds',
            'requiredDependantIds',
            'showExcluded',
        ],
    });
    const itemsWithUnpublishedChildren = useItemsWithUnpublishedChildren(items);
    const shownDependants = useStore($publicationShownDependants);
    const hasMoreDependants = useStore($hasMorePublicationDependants);
    const hasExcludedDependants = useStore($hasPublicationExcludedDependants);
    const dependantsSelection = useStore($publicationDependantsSelection);
    const isSelectionSynced = useStore($isPublicationSelectionSynced);

    const dependenciesLabel = useI18n('dialog.dependencies');
    const allExcludedMessage = useI18n('dialog.dependencies.allExcluded');

    const hasDependencies = dependantIds.length > 0;

    return (
        <Dialog.StepContent step={STEP}>
            <div className="sticky -top-2 z-1 -mx-2 -mt-2 px-2 pt-2 pb-5 bg-surface-neutral">
                {loading ? <LoadingEntry /> : <PublicationWarnings />}
            </div>

            <SplitList>
                <SplitList.Primary
                    items={items}
                    getItemId={(item) => item.getId()}
                    disabled={loading}
                    renderRow={(item) => (
                        <Fragment key={item.getId()}>
                            <ContentRow
                                content={item}
                                id={item.getId()}
                                disabled={loading}
                                layout="mobile-status-below"
                            >
                                <ContentRow.Label action="edit" variant="detailed" />
                                <ContentRow.Status />
                                <ContentRow.RemoveButton
                                    onRemove={() => removePublicationItem(item.getContentId())}
                                    disabled={loading || items.length === 1}
                                />
                            </ContentRow>

                            {/* Offered until the lookup says every child is published already. */}
                            {item.hasChildren() && (itemsWithUnpublishedChildren?.has(item.getId()) ?? true) && (
                                <IncludeChildrenRow
                                    item={item}
                                    included={!hasContentIdInIds(item.getContentId(), excludeChildrenIds)}
                                    disabled={loading}
                                />
                            )}
                        </Fragment>
                    )}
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
                            renderRow={(item) => (
                                <ContentRow
                                    key={item.getId()}
                                    content={item}
                                    id={item.getId()}
                                    disabled={loading}
                                    layout="mobile-selectable-status-below"
                                >
                                    <ContentRow.Checkbox
                                        checked={!hasContentIdInIds(item.getContentId(), excludedDependantIds)}
                                        onCheckedChange={(checked) =>
                                            setPublicationDependantIncluded(item.getContentId(), checked)
                                        }
                                        disabled={
                                            loading || hasContentIdInIds(item.getContentId(), requiredDependantIds)
                                        }
                                    />
                                    <ContentRow.Label action="edit" />
                                    <ContentRow.Status />
                                </ContentRow>
                            )}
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

type IncludeChildrenRowProps = {
    item: ContentSummary;
    included: boolean;
    disabled: boolean;
};

// Row under a main item: whether its children come along as dependencies.
function IncludeChildrenRow({ item, included, disabled }: IncludeChildrenRowProps): ReactElement {
    const label = useI18n('dialog.includeChildren');

    return (
        <GridList.Row id={`${item.getId()}-children`} disabled={disabled} className="gap-3 px-2.5 -mt-1">
            <GridList.Cell className="flex items-center gap-2.5 ps-2.5">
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
