// A warning of the status area over a list of items to publish: how many of them fail one
// check, and the filter that lists only those. Its owner gives what shows after the text,
// e.g. the buttons.

import { cn, IconButton } from '@enonic/ui';
import { Funnel } from 'lucide-react';
import { type MouseEvent, type ReactElement, type ReactNode } from 'react';
import type { PublicationCheck, PublishBlocker } from '../../../../shared/lib/cms/content/publishChecks';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { PublicationStatusEntry } from './PublicationStatusEntry';

export type PublicationCheckWarningProps = {
    /** The check the items fail. */
    check: PublicationCheck;
    /** How many items fail it. */
    count: number;
    /** The check the list is filtered by, if any. */
    filter?: PublicationCheck;
    /** Called with the check when the warning or its filter button is clicked. Without it there is no filter. */
    onFilterToggle?: (check: PublicationCheck) => void;
    children?: ReactNode;
};

const PUBLICATION_CHECK_WARNING_NAME = 'PublicationCheckWarning';

export const PublicationCheckWarning = ({
    check,
    count,
    filter,
    onFilterToggle,
    children,
}: PublicationCheckWarningProps): ReactElement => {
    const { name, status, textKey, className } = CHECK_LOOKS[check];
    const text = useI18n(textKey);
    const filterLabel = useI18n('dialog.publication.filter');

    const isFilterable = onFilterToggle != null;
    const isFiltered = filter === check;

    // A click anywhere on the warning toggles the filter, but on a button: that does its own.
    const handleClick = (event: MouseEvent<HTMLDivElement>): void => {
        if (event.target instanceof Element && event.target.closest('button') != null) return;

        onFilterToggle?.(check);
    };

    return (
        <PublicationStatusEntry
            data-component={name}
            className={cn(className, isFilterable && FILTERABLE_CLASS_NAME, isFiltered && FILTERED_CLASS_NAME)}
            onClick={isFilterable ? handleClick : undefined}
        >
            <StatusIcon className="size-6" status={status} />
            <span className="text-sm font-semibold">
                {text} ({count})
            </span>
            {isFilterable && (
                <IconButton
                    className={FILTER_BUTTON_CLASS_NAME}
                    size="sm"
                    icon={Funnel}
                    iconClassName={isFiltered ? 'fill-current' : undefined}
                    aria-label={filterLabel}
                    aria-pressed={isFiltered}
                    onClick={() => onFilterToggle(check)}
                />
            )}
            {children}
        </PublicationStatusEntry>
    );
};

PublicationCheckWarning.displayName = PUBLICATION_CHECK_WARNING_NAME;

// *
// * Internal
// *

// ? The filter button ends the first row below `md`, and the whole warning from there up.
const FILTERABLE_CLASS_NAME = 'grid-cols-[max-content_1fr_max-content] cursor-pointer';

const FILTERED_CLASS_NAME = 'outline-2 -outline-offset-2 outline-bdr-strong';

// ? As high as the buttons of the entry, and see-through as they are: the warning has a colour.
const FILTER_BUTTON_CLASS_NAME = 'size-8 md:order-last bg-transparent hover:bg-btn-primary-hover/50';

type CheckLook = {
    /** Told as `data-component`: the UI tests find the warning by it. */
    name: string;
    status: PublishBlocker;
    textKey: string;
    /** The background, and the same colour around the focus ring of what is inside. */
    className: string;
};

const CHECK_LOOKS: Record<PublicationCheck, CheckLook> = {
    inProgress: {
        name: 'PublicationInProgressWarning',
        status: 'in-progress',
        textKey: 'dialog.publication.item.inProgress',
        className: 'bg-surface-warn [--color-ring-offset:var(--color-surface-warn)]',
    },
    invalid: {
        name: 'PublicationInvalidWarning',
        status: 'invalid',
        textKey: 'dialog.publication.item.invalid',
        className: 'bg-surface-error [--color-ring-offset:var(--color-surface-error)]',
    },
    notPublishable: {
        name: 'PublicationPermissionsWarning',
        status: 'no-permission',
        textKey: 'dialog.publication.item.noPermission',
        className: 'bg-surface-primary [--color-ring-offset:var(--color-surface-primary)]',
    },
};
