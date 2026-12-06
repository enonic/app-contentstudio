import { GridList } from '@enonic/ui';
import type { ReactElement } from 'react';
import { ContentLabel } from '../../../../entities/content/ui/content/ContentLabel';
import { ContentButton } from '../../../../entities/content/ui/content/ContentButton';
import { useContentRow } from './ContentRowContext';
import type { ContentRowLabelProps } from './types';

const CONTENT_ROW_LABEL_NAME = 'ContentRowLabel';

export const ContentRowLabel = ({
    action = 'none',
    variant = 'compact',
    hideStatus,
    className,
}: ContentRowLabelProps): ReactElement => {
    const { content, disabled } = useContentRow();
    const labelVariant = variant === 'default' ? 'normal' : variant;

    return (
        <GridList.Cell
            data-component={CONTENT_ROW_LABEL_NAME}
            data-slot="label"
            className={className ?? 'flex-1 min-w-0'}
        >
            {action === 'edit' ? (
                <GridList.Action>
                    <ContentButton
                        content={content}
                        disabled={disabled}
                        labelVariant={labelVariant}
                        hideStatus={hideStatus}
                    />
                </GridList.Action>
            ) : (
                <ContentLabel content={content} variant={labelVariant} hideStatus={hideStatus} />
            )}
        </GridList.Cell>
    );
};

ContentRowLabel.displayName = CONTENT_ROW_LABEL_NAME;
