// The status area over a list of items to publish: what stands in the way of publishing them,
// or the ready entry when nothing does. Decides which entries show, and where the buttons of
// the checks go; each entry lives in its own file in this folder. Its owner tells the state
// and what each button does.

import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { LoaderCircle } from 'lucide-react';
import { type ReactElement } from 'react';
import { $config } from '../../../../shared/config';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { ProgressBar } from '../../../../shared/ui/primitives/ProgressBar';
import { PublicationApplyWarning } from './PublicationApplyWarning';
import { PublicationCheckWarning } from './PublicationCheckWarning';
import { PublicationFailedWarning } from './PublicationFailedWarning';
import { PublicationNothingToPublishWarning } from './PublicationNothingToPublishWarning';
import { PublicationReadyEntry } from './PublicationReadyEntry';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

export type PublicationStatusEntriesProps = {
    /** The dependencies are being resolved: nothing else shows. */
    loading: boolean;
    /** The dependencies could not be resolved. */
    failed: boolean;
    /** The selection on screen is the applied one. */
    synced: boolean;
    /** How many items fail each check. */
    counts: Record<PublicationCheck, number>;
    /** How many of the items failing each check can be unticked. */
    excludableCounts: Record<PublicationCheck, number>;
    /** How many items have something to publish. None, with no failing check, is told as such. */
    publishableCount: number;
    /** The check the list is filtered by, if any. */
    filter?: PublicationCheck;
    /** Called with the check of a warning to filter by it, or to end its filter. Without it there is no filter. */
    onFilterToggle?: (check: PublicationCheck) => void;
    /** Unticks the items failing the given check that can be unticked. */
    onExclude: (check: PublicationCheck) => void;
    /** Marks the in progress items as ready. */
    onMarkAsReady: () => void;
    /**
     * How far the task that marks the in progress items as ready has got, 0 to 100. While given,
     * only their entry shows, whatever else is told.
     */
    markAsReadyProgress?: number;
    /** Applies the selection on screen. */
    onApply: () => void;
    /** Puts the selection on screen back to the applied one. */
    onCancel: () => void;
    /** Resolves the dependencies again. */
    onRetry: () => void;
    /** Publishes right away. Without it the ready entry has no button. */
    onPublishNow?: () => void;
};

const PUBLICATION_STATUS_ENTRIES_NAME = 'PublicationStatusEntries';

export const PublicationStatusEntries = ({
    loading,
    failed,
    synced,
    counts,
    excludableCounts,
    publishableCount,
    filter,
    onFilterToggle,
    onExclude,
    onMarkAsReady,
    markAsReadyProgress,
    onApply,
    onCancel,
    onRetry,
    onPublishNow,
}: PublicationStatusEntriesProps): ReactElement => {
    const failingChecks = CHECKS.filter((check) => counts[check] > 0);
    const hasChecks = failingChecks.length > 0;
    const isFilterable = onFilterToggle != null;
    const isActionsBelow = isFilterable && failingChecks.length > 1;
    const actionsProps = { counts, excludableCounts, onExclude, onMarkAsReady };

    if (markAsReadyProgress != null) {
        return <MarkingAsReadyWarning count={counts.inProgress} progress={markAsReadyProgress} />;
    }
    if (loading) return <LoadingEntry />;
    if (failed) return <PublicationFailedWarning onRetry={onRetry} />;
    if (!synced) return <PublicationApplyWarning onApply={onApply} onCancel={onCancel} />;
    if (!hasChecks && publishableCount === 0) return <PublicationNothingToPublishWarning />;
    if (!hasChecks) return <PublicationReadyEntry publishableCount={publishableCount} onPublishNow={onPublishNow} />;

    // The checks are about different items, so they show together: with a filter, side by side
    // from `md` up. Several of them leave their buttons out, and those of the filter show below.
    return (
        <div data-component={PUBLICATION_STATUS_ENTRIES_NAME} className="flex flex-col gap-2">
            <div className={cn('grid gap-2', isFilterable && 'md:grid-flow-col md:auto-cols-fr')}>
                {failingChecks.map((check) => (
                    <PublicationCheckWarning
                        key={check}
                        check={check}
                        count={counts[check]}
                        filter={filter}
                        onFilterToggle={onFilterToggle}
                    >
                        {!isActionsBelow && <CheckActions check={check} {...actionsProps} />}
                    </PublicationCheckWarning>
                ))}
            </div>
            {isActionsBelow && filter != null && (
                <div className="flex justify-end gap-2 empty:hidden">
                    <CheckActions check={filter} {...actionsProps} />
                </div>
            )}
        </div>
    );
};

PublicationStatusEntries.displayName = PUBLICATION_STATUS_ENTRIES_NAME;

// *
// * Internal
// *

// The checks, in the order their warnings show.
const CHECKS: PublicationCheck[] = ['inProgress', 'invalid', 'notPublishable'];

type MarkingAsReadyWarningProps = {
    /** How many items are in progress. */
    count: number;
    /** How far the task has got, 0 to 100. */
    progress: number;
};

// The in progress warning while its items are being marked as ready: the progress of the
// task takes the place of the buttons and of the filter.
function MarkingAsReadyWarning({ count, progress }: MarkingAsReadyWarningProps): ReactElement {
    const label = useI18n('action.markAsReady');

    return (
        <PublicationCheckWarning check="inProgress" count={count}>
            <ProgressBar className="col-span-full md:col-auto h-3 md:w-48" value={progress} aria-label={label} />
        </PublicationCheckWarning>
    );
}

type CheckActionsProps = {
    check: PublicationCheck;
} & Pick<PublicationStatusEntriesProps, 'counts' | 'excludableCounts' | 'onExclude' | 'onMarkAsReady'>;

// The buttons of a check, each with how many items it acts on: "Exclude" when some of its
// items can be unticked, and "Mark as ready" for the in progress ones.
function CheckActions({ check, counts, excludableCounts, onExclude, onMarkAsReady }: CheckActionsProps): ReactElement {
    const { allowContentUpdate } = useStore($config, { keys: ['allowContentUpdate'] });
    const excludeLabel = useI18n('action.exclude');
    const markAsReadyLabel = useI18n('action.markAsReady');

    return (
        <>
            {excludableCounts[check] > 0 && (
                <PublicationStatusEntryButton onClick={() => onExclude(check)}>
                    {excludeLabel} ({excludableCounts[check]})
                </PublicationStatusEntryButton>
            )}
            {check === 'inProgress' && allowContentUpdate && (
                <PublicationStatusEntryButton onClick={onMarkAsReady}>
                    {markAsReadyLabel} ({counts.inProgress})
                </PublicationStatusEntryButton>
            )}
        </>
    );
}

// Shown in place of the entries while the dependencies are resolved.
function LoadingEntry(): ReactElement {
    const label = useI18n('dialog.statusBar.loading');

    return (
        <PublicationStatusEntry>
            <LoaderCircle className="size-6 animate-spin text-subtle" />
            <span className="text-sm font-semibold">{label}</span>
        </PublicationStatusEntry>
    );
}
