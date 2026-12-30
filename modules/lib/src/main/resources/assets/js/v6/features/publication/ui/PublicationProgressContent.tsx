// What the publication dialog shows while a publish or a schedule runs: the shared
// progress, told the task of the dialog. Takes the place of the steps; closing is off until
// the task ends.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { PublicationProgress } from '../../shared/publication/PublicationProgress';
import { $publicationDialog, $publicationPublishableCount } from '../model/publicationDialog.store';

const PUBLICATION_PROGRESS_CONTENT_NAME = 'PublicationProgressContent';

export const PublicationProgressContent = (): ReactElement => {
    const { taskId, submitting } = useStore($publicationDialog, { keys: ['taskId', 'submitting'] });
    const publishableCount = useStore($publicationPublishableCount);

    return (
        <PublicationProgress
            data-component={PUBLICATION_PROGRESS_CONTENT_NAME}
            taskId={taskId}
            scheduled={submitting === 'schedule'}
            publishableCount={publishableCount}
        />
    );
};

PublicationProgressContent.displayName = PUBLICATION_PROGRESS_CONTENT_NAME;
