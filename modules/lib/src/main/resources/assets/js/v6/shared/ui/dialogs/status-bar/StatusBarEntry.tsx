import { cn } from '@enonic/ui';

export type StatusBarEntryProps = {
    className?: string;
    children: React.ReactNode;
    'data-component'?: string;
    onClick?: React.MouseEventHandler<HTMLDivElement>;
};

const STATUS_BAR_ENTRY_NAME = 'StatusBarEntry';

export const StatusBarEntry = ({
    className,
    children,
    'data-component': dataComponent = STATUS_BAR_ENTRY_NAME,
    onClick,
}: StatusBarEntryProps): React.ReactElement => {
    return (
        <div
            data-component={dataComponent}
            onClick={onClick}
            className={cn(
                'grid grid-cols-[max-content_1fr] md:grid-flow-col md:auto-cols-max items-center gap-2 md:min-h-19 p-5 rounded-lg',
                className,
            )}
        >
            {children}
        </div>
    );
};

StatusBarEntry.displayName = STATUS_BAR_ENTRY_NAME;
