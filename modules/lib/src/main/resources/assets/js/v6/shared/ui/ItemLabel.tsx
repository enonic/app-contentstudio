import { cn } from '@enonic/ui';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';
import { getLanguageAttributes } from '../lib/dom/getLanguageAttributes';

const ITEM_LABEL_NAME = 'ItemLabel';

export type ItemLabelProps = {
    icon: ReactNode;
    primary: ReactNode;
    secondary?: ReactNode;
    language?: string;
    'data-component'?: string;
} & ComponentPropsWithoutRef<'div'>;

export const ItemLabel = ({
    icon,
    primary,
    secondary,
    language,
    className,
    'data-component': dataComponent = ITEM_LABEL_NAME,
    ...props
}: ItemLabelProps): ReactElement => {
    return (
        <div
            data-component={dataComponent}
            className={cn('grid gap-2.5 items-center', icon ? 'grid-cols-[auto_1fr]' : 'grid-cols-1', className)}
            {...props}
        >
            {icon && (
                <div
                    className={cn(
                        'flex items-center justify-center shrink-0 group-data-[tone=inverse]:text-alt size-6',
                    )}
                >
                    {icon}
                </div>
            )}

            <div className="flex flex-col text-left overflow-hidden">
                <span
                    {...getLanguageAttributes(language)}
                    className="font-semibold leading-5.5 truncate w-full group-data-[tone=inverse]:text-alt"
                >
                    {primary}
                </span>

                {secondary && (
                    <small className="text-sm leading-4.5 text-subtle truncate w-full group-data-[tone=inverse]:text-alt">
                        {secondary}
                    </small>
                )}
            </div>
        </div>
    );
};

ItemLabel.displayName = ITEM_LABEL_NAME;
