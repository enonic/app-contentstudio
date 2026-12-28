// The status area over a list of items to publish: what stands in the way of publishing them,
// or the ready entry when nothing does. Decides which entries show; each one lives in its own
// file in this folder. Its owner tells the state and what each button does.

import { LoaderCircle } from 'lucide-react';
import { type ReactElement } from 'react';
import type { PublicationCheck } from '../../../../shared/lib/cms/content/publishChecks';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { PublicationApplyWarning } from './PublicationApplyWarning';
import { PublicationFailedWarning } from './PublicationFailedWarning';
import { PublicationInProgressWarning } from './PublicationInProgressWarning';
import { PublicationInvalidWarning } from './PublicationInvalidWarning';
import { PublicationNothingToPublishWarning } from './PublicationNothingToPublishWarning';
import { PublicationPermissionsWarning } from './PublicationPermissionsWarning';
import { PublicationReadyEntry } from './PublicationReadyEntry';
import { PublicationStatusEntry } from './PublicationStatusEntry';

export type PublicationStatusEntriesProps = {
    /** The dependencies are being resolved: nothing else shows. */
    loading: boolean;
    /** The dependencies could not be resolved. */
    failed: boolean;
    /** The selection on screen is the applied one. */
    synced: boolean;
    /** How many items fail each check. */
    counts: Record<PublicationCheck, number>;
    /** The checks with some item that can be unticked. */
    excludable: Record<PublicationCheck, boolean>;
    /** How many items have something to publish. None, with no failing check, is told as such. */
    publishableCount: number;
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
    excludable,
    publishableCount,
    onExclude,
    onMarkAsReady,
    markAsReadyProgress,
    onApply,
    onCancel,
    onRetry,
    onPublishNow,
}: PublicationStatusEntriesProps): ReactElement => {
    const hasInProgress = counts.inProgress > 0;
    const hasInvalid = counts.invalid > 0;
    const hasNotPublishable = counts.notPublishable > 0;
    const hasChecks = hasInProgress || hasInvalid || hasNotPublishable;

    const inProgressWarning = (
        <PublicationInProgressWarning
            count={counts.inProgress}
            excludable={excludable.inProgress}
            onExclude={() => onExclude('inProgress')}
            onMarkAsReady={onMarkAsReady}
            markAsReadyProgress={markAsReadyProgress}
        />
    );

    if (markAsReadyProgress != null) return inProgressWarning;
    if (loading) return <LoadingEntry />;
    if (failed) return <PublicationFailedWarning onRetry={onRetry} />;
    if (!synced) return <PublicationApplyWarning onApply={onApply} onCancel={onCancel} />;
    if (!hasChecks && publishableCount === 0) return <PublicationNothingToPublishWarning />;
    if (!hasChecks) return <PublicationReadyEntry publishableCount={publishableCount} onPublishNow={onPublishNow} />;

    // The checks are about different items, so they show together.
    return (
        <div data-component={PUBLICATION_STATUS_ENTRIES_NAME} className="flex flex-col gap-2">
            {hasInProgress && inProgressWarning}
            {hasInvalid && (
                <PublicationInvalidWarning
                    count={counts.invalid}
                    excludable={excludable.invalid}
                    onExclude={() => onExclude('invalid')}
                />
            )}
            {hasNotPublishable && (
                <PublicationPermissionsWarning
                    count={counts.notPublishable}
                    excludable={excludable.notPublishable}
                    onExclude={() => onExclude('notPublishable')}
                />
            )}
        </div>
    );
};

PublicationStatusEntries.displayName = PUBLICATION_STATUS_ENTRIES_NAME;

// *
// * Internal
// *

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
