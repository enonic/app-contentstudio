// A vertical list of entries along a line: each entry has a label on the left of the line,
// an icon on it, and a text on its right. Every part is a node, laid out by the timeline.
// On a narrow screen the line moves to the left, and the label sits on top of the text.
//
// What the layout takes from who uses it:
// - Space the entries with padding, never margin: each entry draws its own piece of the line.
// - Icons are opaque: the line runs behind them.
// - Size an icon on its slot (`*:size-10`), not on the icon: the slot gives them all one size.
// - The parts align by their first line, so keep one line height across an entry (`text-sm/6`).
// - Tie a run of entries together with a group. Pad it to set it apart from the entry above:
//   the line runs through the padding.

import { cn } from '@enonic/ui';
import { type ComponentPropsWithoutRef, type ReactElement } from 'react';

//
// * TimelineRoot
//

export type TimelineProps = ComponentPropsWithoutRef<'ol'> & {
    'data-component'?: string;
};

const TIMELINE_NAME = 'Timeline';

// ? The label and icon columns are as wide as their widest content, shared by every entry.
const TimelineRoot = ({
    className,
    'data-component': componentName = TIMELINE_NAME,
    ...props
}: TimelineProps): ReactElement => (
    <ol
        data-component={componentName}
        className={cn('grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 sm:grid-cols-[auto_auto_minmax(0,1fr)]', className)}
        {...props}
    />
);

TimelineRoot.displayName = TIMELINE_NAME;

//
// * TimelineEntry
//

export type TimelineEntryProps = ComponentPropsWithoutRef<'li'> & {
    'data-component'?: string;
};

const TIMELINE_ENTRY_NAME = 'Timeline.Entry';

// ? The line is placed in the icon column and spans the padding of what draws it, so the
// ? pieces of two entries meet.
const LINE_CLASS_NAME = cn(
    'before:absolute before:inset-0 before:col-start-1 before:col-end-2',
    'before:mx-auto before:w-0.5 before:bg-bdr-soft',
    'sm:before:col-start-2 sm:before:col-end-3',
);

// ? On the first entry the line starts at the middle of the first line.
const ENTRY_LINE_CLASS_NAME = cn(LINE_CLASS_NAME, 'first:before:top-[0.5lh]');

const TimelineEntry = ({
    className,
    'data-component': componentName = TIMELINE_ENTRY_NAME,
    ...props
}: TimelineEntryProps): ReactElement => (
    <li
        data-component={componentName}
        className={cn(
            'relative col-span-full grid grid-cols-subgrid items-start py-2 first:pt-0',
            ENTRY_LINE_CLASS_NAME,
            className,
        )}
        {...props}
    />
);

TimelineEntry.displayName = TIMELINE_ENTRY_NAME;

//
// * TimelineGroup
//

export type TimelineGroupProps = ComponentPropsWithoutRef<'li'> & {
    'data-component'?: string;
};

const TIMELINE_GROUP_NAME = 'Timeline.Group';

// ? Draws the line over its whole box, padding included. Its first entry starts its own piece
// ? half a line down, as the first of a list, and the line of the group fills that in.
const TimelineGroup = ({
    className,
    children,
    'data-component': componentName = TIMELINE_GROUP_NAME,
    ...props
}: TimelineGroupProps): ReactElement => (
    <li
        data-component={componentName}
        className={cn('relative col-span-full grid grid-cols-subgrid', LINE_CLASS_NAME, className)}
        {...props}
    >
        <ol className="col-span-full grid grid-cols-subgrid">{children}</ol>
    </li>
);

TimelineGroup.displayName = TIMELINE_GROUP_NAME;

//
// * TimelineLabel
//

export type TimelineLabelProps = ComponentPropsWithoutRef<'span'> & {
    'data-component'?: string;
};

const TIMELINE_LABEL_NAME = 'Timeline.Label';

const TimelineLabel = ({
    className,
    'data-component': componentName = TIMELINE_LABEL_NAME,
    ...props
}: TimelineLabelProps): ReactElement => (
    <span
        data-component={componentName}
        className={cn('col-start-2 row-start-1 sm:col-start-1 sm:justify-self-end sm:text-end', className)}
        {...props}
    />
);

TimelineLabel.displayName = TIMELINE_LABEL_NAME;

//
// * TimelineIcon
//

export type TimelineIconProps = ComponentPropsWithoutRef<'span'> & {
    'data-component'?: string;
};

const TIMELINE_ICON_NAME = 'Timeline.Icon';

// ? At least one line of text high, so an icon smaller than a line sits on the first one.
// ? Beside the label and the text when they are stacked, so a tall icon does not part them.
const ICON_CLASS_NAME = cn(
    'z-1 col-start-1 row-start-1 row-end-3 flex min-h-[1lh] items-center justify-self-center *:size-4',
    'sm:col-start-2 sm:row-end-2',
);

// Hidden from screen readers: the text says what the icon shows.
const TimelineIcon = ({
    className,
    'data-component': componentName = TIMELINE_ICON_NAME,
    ...props
}: TimelineIconProps): ReactElement => (
    <span aria-hidden data-component={componentName} className={cn(ICON_CLASS_NAME, className)} {...props} />
);

TimelineIcon.displayName = TIMELINE_ICON_NAME;

//
// * TimelineDot
//

export type TimelineDotProps = ComponentPropsWithoutRef<'span'> & {
    /** A stage that is reached. Without it the dot is hollow. */
    filled?: boolean;
    'data-component'?: string;
};

const TIMELINE_DOT_NAME = 'Timeline.Dot';

// The icon of a stage: filled once it is reached, hollow in the colour of the line until then.
// Goes in the icon slot.
const TimelineDot = ({
    filled = false,
    className,
    'data-component': componentName = TIMELINE_DOT_NAME,
    ...props
}: TimelineDotProps): ReactElement => (
    <span
        data-component={componentName}
        className={cn(
            'rounded-full',
            filled ? 'bg-btn-tertiary' : 'border-2 border-bdr-soft bg-surface-neutral',
            className,
        )}
        {...props}
    />
);

TimelineDot.displayName = TIMELINE_DOT_NAME;

//
// * TimelineText
//

export type TimelineTextProps = ComponentPropsWithoutRef<'div'> & {
    'data-component'?: string;
};

const TIMELINE_TEXT_NAME = 'Timeline.Text';

const TimelineText = ({
    className,
    'data-component': componentName = TIMELINE_TEXT_NAME,
    ...props
}: TimelineTextProps): ReactElement => (
    <div
        data-component={componentName}
        className={cn('col-start-2 row-start-2 min-w-0 sm:col-start-3 sm:row-start-1', className)}
        {...props}
    />
);

TimelineText.displayName = TIMELINE_TEXT_NAME;

//
// * Timeline
//

export const Timeline = Object.assign(TimelineRoot, {
    Entry: TimelineEntry,
    Group: TimelineGroup,
    Label: TimelineLabel,
    Icon: TimelineIcon,
    Dot: TimelineDot,
    Text: TimelineText,
});
