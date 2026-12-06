import { Button, type ButtonProps, cn } from '@enonic/ui';
import type { ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { EditContentEvent } from '../../../../../app/event/EditContentEvent';
import { ContentLabel, type ContentLabelProps, type ContentLabelVariant } from './ContentLabel';

const CONTENT_BUTTON_NAME = 'ContentButton';

export type ContentButtonProps = {
    content: ContentSummary;
    fallbackLanguage?: ContentLabelProps['fallbackLanguage'];
    labelVariant?: ContentLabelVariant;
    /** Hide the workflow status icon of the label. @default false */
    hideStatus?: boolean;
} & Omit<ButtonProps, 'onClick' | 'children'>;

export const ContentButton = ({
    content,
    fallbackLanguage,
    labelVariant,
    hideStatus,
    className,
    ...rest
}: ContentButtonProps): ReactElement => {
    const variant = labelVariant ?? 'compact';
    const isCompact = variant === 'compact';

    const handleClick = () => {
        new EditContentEvent([content]).fire();
    };

    return (
        <Button
            data-component={CONTENT_BUTTON_NAME}
            className={cn('box-content justify-start flex-1 h-6 p-1 -ml-1', !isCompact && 'h-8', className)}
            onClick={handleClick}
            {...rest}
        >
            <ContentLabel
                content={content}
                fallbackLanguage={fallbackLanguage}
                variant={variant}
                hideStatus={hideStatus}
            />
        </Button>
    );
};

ContentButton.displayName = CONTENT_BUTTON_NAME;
