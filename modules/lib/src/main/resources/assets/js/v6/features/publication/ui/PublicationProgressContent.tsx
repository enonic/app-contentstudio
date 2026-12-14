// What the publication dialog shows while a publish or a schedule runs: the progress
// of its task. Takes the place of the steps; closing is off until the task ends.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useTaskProgress } from '../../../entities/task/useTaskProgress';
import { useAnimatedEllipsis } from '../../../shared/lib/hooks/useAnimatedEllipsis';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { ProgressDialogContent } from '../../../shared/ui/dialogs/ProgressDialogContent';
import { $publicationDialog, $publicationPublishableCount } from '../model/publicationDialog.store';

const PUBLICATION_PROGRESS_CONTENT_NAME = 'PublicationProgressContent';

export const PublicationProgressContent = (): ReactElement => {
    const { taskId, submitting } = useStore($publicationDialog, { keys: ['taskId', 'submitting'] });
    const publishableCount = useStore($publicationPublishableCount);

    // Without a phase the server is still resolving what to publish, and there is nothing to count.
    const { progress, phase, phaseTotal } = useTaskProgress(taskId);
    const isResolving = phase == null;
    const total = phaseTotal ?? Math.max(1, publishableCount);

    const title = useI18n('action.publish');
    const resolvingDescription = useAnimatedEllipsis(useI18n('dialog.statusBar.loading'), isResolving);
    const progressKey = submitting === 'schedule' ? 'dialog.publication.scheduling' : 'dialog.publish.beingPublished';
    const progressDescription = useI18n(progressKey, total);

    return (
        <ProgressDialogContent
            data-component={PUBLICATION_PROGRESS_CONTENT_NAME}
            title={title}
            description={isResolving ? resolvingDescription : progressDescription}
            progress={isResolving ? undefined : progress}
        />
    );
};

PublicationProgressContent.displayName = PUBLICATION_PROGRESS_CONTENT_NAME;
