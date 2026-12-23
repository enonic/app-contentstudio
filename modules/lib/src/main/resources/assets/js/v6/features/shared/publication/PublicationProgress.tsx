// What a dialog shows while a publish or a schedule runs: the progress of its task, in place
// of its content.

import { type ReactElement } from 'react';
import { useTaskProgress } from '../../../entities/task/useTaskProgress';
import { useAnimatedEllipsis } from '../../../shared/lib/hooks/useAnimatedEllipsis';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { ProgressDialogContent } from '../../../shared/ui/dialogs/ProgressDialogContent';

export type PublicationProgressProps = {
    /** The task that publishes. Nothing until it has started. */
    taskId: string | undefined;
    /** The items go online at a date, not now: the text says scheduling. */
    scheduled: boolean;
    /** How many items have something to publish: told until the task counts them itself. */
    publishableCount: number;
    /** The name the dialog knows its progress by. */
    'data-component'?: string;
};

const PUBLICATION_PROGRESS_NAME = 'PublicationProgress';

export const PublicationProgress = ({
    taskId,
    scheduled,
    publishableCount,
    'data-component': componentName = PUBLICATION_PROGRESS_NAME,
}: PublicationProgressProps): ReactElement => {
    // Without a phase the server is still resolving what to publish, and there is nothing to count.
    const { progress, phase, phaseTotal } = useTaskProgress(taskId);
    const isResolving = phase == null;
    const total = phaseTotal ?? Math.max(1, publishableCount);

    const title = useI18n('action.publish');
    const resolvingDescription = useAnimatedEllipsis(useI18n('dialog.statusBar.loading'), isResolving);
    const progressKey = scheduled ? 'dialog.publication.scheduling' : 'dialog.publish.beingPublished';
    const progressDescription = useI18n(progressKey, total);

    return (
        <ProgressDialogContent
            data-component={componentName}
            title={title}
            description={isResolving ? resolvingDescription : progressDescription}
            progress={isResolving ? undefined : progress}
        />
    );
};

PublicationProgress.displayName = PUBLICATION_PROGRESS_NAME;
