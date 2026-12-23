// The dependencies of a list of items to publish, under the main items of a split list: the
// header with the toggle of the excluded ones, "All (N)" and the rows.

import { type ReactElement } from 'react';
import type { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import type { DependantsSelection } from '../../../../shared/lib/cms/content/dependantsSelection';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import type { PublishBlocker } from '../../../../shared/lib/cms/content/publishChecks';
import { useBreakpoints } from '../../../../shared/lib/hooks/useBreakpoints';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { DependantsSelectAll } from '../../../../shared/ui/dialogs/dependants/DependantsSelectAll';
import { DependantsSeparator, SplitList } from '../../lists';
import { PublicationDependantRow } from './PublicationDependantRow';

export type PublicationDependantsProps = {
    /** The loaded dependencies to list. */
    items: ContentSummary[];
    /** True when there is any dependency, listed or not. Without one nothing shows. */
    hasDependencies: boolean;
    /** The unticked ones, applied or not: their rows show unticked. */
    excludedIds: ContentId[];
    /** The ones something ticked cannot be published without: they cannot be unticked. */
    requiredIds: ContentId[];
    /** State of "All (N)". */
    selection: DependantsSelection;
    /** True when the toggle of the excluded ones is offered. */
    hasExcluded: boolean;
    /** True when the excluded ones are listed: the toggle then offers to hide them. */
    showExcluded: boolean;
    /** The dependencies are being resolved: nothing can be changed meanwhile. */
    loading: boolean;
    /** Nothing can be ticked or unticked, e.g. the selection is not the user's to change. */
    disabled?: boolean;
    /** More dependencies can be loaded past the listed ones. */
    hasMore: boolean;
    /** What stands in the way of publishing a dependency. Left out, the rows have no status column. */
    getBlockers?: (id: ContentId) => readonly PublishBlocker[];
    /** Called with the dependency and its new state when its checkbox is ticked or unticked. */
    onIncludedChange: (id: ContentId, included: boolean) => void;
    /** Called when "All (N)" is ticked or unticked. */
    onToggleAll: () => void;
    /** Called when the toggle of the excluded ones is clicked. */
    onToggleExcluded: () => void;
    /** Called when the list is scrolled to its end, to load more. */
    onEndReached: () => void;
};

const PUBLICATION_DEPENDANTS_NAME = 'PublicationDependants';

export const PublicationDependants = ({
    items,
    hasDependencies,
    excludedIds,
    requiredIds,
    selection,
    hasExcluded,
    showExcluded,
    loading,
    disabled = false,
    hasMore,
    getBlockers,
    onIncludedChange,
    onToggleAll,
    onToggleExcluded,
    onEndReached,
}: PublicationDependantsProps): ReactElement => {
    const { md: isStatusColumnShown } = useBreakpoints();

    const label = useI18n('dialog.dependencies');
    const allExcludedMessage = useI18n('dialog.dependencies.allExcluded');

    const isDisabled = disabled || loading;

    return (
        <>
            <DependantsSeparator
                label={label}
                hasExcluded={hasExcluded}
                showExcluded={showExcluded}
                onToggleExcluded={onToggleExcluded}
                hidden={!hasDependencies}
                disabled={isDisabled}
            />

            {hasDependencies && (
                <div>
                    {selection.count > 0 && (
                        <DependantsSelectAll selection={selection} onToggle={onToggleAll} disabled={isDisabled} />
                    )}

                    <SplitList.Secondary
                        items={items}
                        getItemId={(item) => item.getId()}
                        emptyMessage={allExcludedMessage}
                        disabled={isDisabled}
                        loading={loading}
                        hasMore={hasMore}
                        onEndReached={onEndReached}
                        renderRow={(item) => (
                            <PublicationDependantRow
                                key={item.getId()}
                                item={item}
                                included={!hasContentIdInIds(item.getContentId(), excludedIds)}
                                required={hasContentIdInIds(item.getContentId(), requiredIds)}
                                disabled={isDisabled}
                                blockers={getBlockers?.(item.getContentId())}
                                badgeHidden={isStatusColumnShown}
                                onIncludedChange={(included) => onIncludedChange(item.getContentId(), included)}
                            />
                        )}
                    />
                </div>
            )}
        </>
    );
};

PublicationDependants.displayName = PUBLICATION_DEPENDANTS_NAME;
