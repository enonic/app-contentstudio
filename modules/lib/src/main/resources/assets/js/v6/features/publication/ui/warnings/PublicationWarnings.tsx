// The warnings of the publication dialog's first step, or the ready entry when there
// is none. Decides which ones show; each one lives in its own file in this folder.

import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import {
    $isPublicationSelectionSynced,
    $publicationCapability,
    $publicationDialog,
    $publicationPublishableCount,
} from '../../model/publicationDialog.store';
import { PublicationApplyWarning } from './PublicationApplyWarning';
import { PublicationFailedWarning } from './PublicationFailedWarning';
import { PublicationInProgressWarning } from './PublicationInProgressWarning';
import { PublicationInvalidWarning } from './PublicationInvalidWarning';
import { PublicationNothingToPublishWarning } from './PublicationNothingToPublishWarning';
import { PublicationPermissionsWarning } from './PublicationPermissionsWarning';
import { PublicationReadyEntry } from './PublicationReadyEntry';

const PUBLICATION_WARNINGS_NAME = 'PublicationWarnings';

export const PublicationWarnings = (): ReactElement => {
    const { failed, inProgressIds, invalidIds, notPublishableIds } = useStore($publicationDialog, {
        keys: ['failed', 'inProgressIds', 'invalidIds', 'notPublishableIds'],
    });
    const capability = useStore($publicationCapability);
    const isSelectionSynced = useStore($isPublicationSelectionSynced);
    const publishableCount = useStore($publicationPublishableCount);

    const hasInProgress = inProgressIds.length > 0;
    const hasInvalid = invalidIds.length > 0;
    // A user who can only request publishing is not held back by what they cannot publish.
    const hasNotPublishable = notPublishableIds.length > 0 && capability !== 'request';
    const hasChecks = hasInProgress || hasInvalid || hasNotPublishable;

    if (failed) return <PublicationFailedWarning />;
    if (!isSelectionSynced) return <PublicationApplyWarning />;
    if (!hasChecks && publishableCount === 0) return <PublicationNothingToPublishWarning />;
    if (!hasChecks) return <PublicationReadyEntry />;

    // The checks are about different items, so they show together.
    return (
        <div data-component={PUBLICATION_WARNINGS_NAME} className="flex flex-col gap-2">
            {hasInProgress && <PublicationInProgressWarning />}
            {hasInvalid && <PublicationInvalidWarning />}
            {hasNotPublishable && <PublicationPermissionsWarning />}
        </div>
    );
};

PublicationWarnings.displayName = PUBLICATION_WARNINGS_NAME;
