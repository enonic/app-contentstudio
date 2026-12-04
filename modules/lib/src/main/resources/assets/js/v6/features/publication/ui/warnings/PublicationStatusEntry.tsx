// The rows of the status area on the first step of the publication dialog: the shared
// status bar entry and its button, both lower, so the items keep their room.

import { cn } from '@enonic/ui';
import { type ReactElement } from 'react';
import { StatusBarEntry, type StatusBarEntryProps } from '../../../../shared/ui/dialogs/status-bar/StatusBarEntry';
import {
    StatusBarEntryButton,
    type StatusBarEntryButtonProps,
} from '../../../../shared/ui/dialogs/status-bar/StatusBarEntryButton';

const PUBLICATION_STATUS_ENTRY_NAME = 'PublicationStatusEntry';
const PUBLICATION_STATUS_ENTRY_BUTTON_NAME = 'PublicationStatusEntryButton';

export const PublicationStatusEntry = ({ className, ...props }: StatusBarEntryProps): ReactElement => (
    // ? The minimum height is that of a row with a button, so a row without one is as high.
    <StatusBarEntry className={cn('md:min-h-13 px-4 py-2.5', className)} {...props} />
);

PublicationStatusEntry.displayName = PUBLICATION_STATUS_ENTRY_NAME;

export const PublicationStatusEntryButton = ({ className, ...props }: StatusBarEntryButtonProps): ReactElement => (
    <StatusBarEntryButton className={cn('h-8', className)} {...props} />
);

PublicationStatusEntryButton.displayName = PUBLICATION_STATUS_ENTRY_BUTTON_NAME;
