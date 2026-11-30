// The rows of the status area on the first step of the publish or request dialog: the shared
// status bar entry and its button, both lower, so the items keep their room.

import { cn } from '@enonic/ui';
import { type ReactElement } from 'react';
import { StatusBarEntry, type StatusBarEntryProps } from '../../../../shared/ui/dialogs/status-bar/StatusBarEntry';
import {
    StatusBarEntryButton,
    type StatusBarEntryButtonProps,
} from '../../../../shared/ui/dialogs/status-bar/StatusBarEntryButton';

const PUBLISH_OR_REQUEST_STATUS_ENTRY_NAME = 'PublishOrRequestStatusEntry';
const PUBLISH_OR_REQUEST_STATUS_ENTRY_BUTTON_NAME = 'PublishOrRequestStatusEntryButton';

export const PublishOrRequestStatusEntry = ({ className, ...props }: StatusBarEntryProps): ReactElement => (
    // ? The minimum height is that of a row with a button, so a row without one is as high.
    <StatusBarEntry className={cn('md:min-h-13 px-4 py-2.5', className)} {...props} />
);

PublishOrRequestStatusEntry.displayName = PUBLISH_OR_REQUEST_STATUS_ENTRY_NAME;

export const PublishOrRequestStatusEntryButton = ({ className, ...props }: StatusBarEntryButtonProps): ReactElement => (
    <StatusBarEntryButton className={cn('h-8', className)} {...props} />
);

PublishOrRequestStatusEntryButton.displayName = PUBLISH_OR_REQUEST_STATUS_ENTRY_BUTTON_NAME;
