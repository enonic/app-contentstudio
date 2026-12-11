// A stage of the publication, in the dialog's summary: when the items are online, and how
// they are sent. Its hollow dot stands for what comes later; a stage may bring its own icon.

import { type ReactElement, type ReactNode } from 'react';
import { Timeline, type TimelineEntryProps } from '../../../../shared/ui/timeline';

export type PublicationSummaryStageEntryProps = {
    label: string;
    /** Shown in place of the hollow dot. */
    icon?: ReactNode;
    children?: ReactNode;
} & TimelineEntryProps;

const PUBLICATION_SUMMARY_STAGE_ENTRY_NAME = 'PublicationSummaryStageEntry';

export const PublicationSummaryStageEntry = ({
    label,
    icon,
    children,
    'data-component': componentName = PUBLICATION_SUMMARY_STAGE_ENTRY_NAME,
    ...props
}: PublicationSummaryStageEntryProps): ReactElement => (
    <Timeline.Entry data-component={componentName} {...props}>
        <Timeline.Label className="text-sm/6 font-semibold">{label}</Timeline.Label>
        {/* ? A step smaller than the status icons above, which do not fill their box. */}
        <Timeline.Icon className="*:size-4.5">{icon ?? <Timeline.Dot />}</Timeline.Icon>
        <Timeline.Text className="text-sm/6">{children}</Timeline.Text>
    </Timeline.Entry>
);

PublicationSummaryStageEntry.displayName = PUBLICATION_SUMMARY_STAGE_ENTRY_NAME;
