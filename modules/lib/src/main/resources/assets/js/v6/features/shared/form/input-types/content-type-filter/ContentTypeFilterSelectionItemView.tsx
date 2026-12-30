import { type SortableGridListItemContext } from '@enonic/input-types';
import { type ContentTypeSummary } from '../../../../../entities/schema';
import { cn, IconButton } from '@enonic/ui';
import { X } from 'lucide-react';
import { type ReactElement } from 'react';
import { useI18n } from '../../../../../shared/lib/hooks/useI18n';
import { ContentTypeFilterItemView } from './ContentTypeFilterItemView';

type ContentTypeFilterSelectionItemViewProps = {
    context: SortableGridListItemContext<ContentTypeSummary>;
    onRemove: (index: number) => void;
    disabled: boolean;
    className?: string;
};

const COMPONENT_NAME = 'ContentTypeFilterSelectionItemView';

export const ContentTypeFilterSelectionItemView = ({
    context,
    onRemove,
    disabled,
    className,
}: ContentTypeFilterSelectionItemViewProps): ReactElement => {
    const removeLabel = useI18n('action.remove');
    const { index, item: contentType } = context;

    return (
        <div className={cn('flex items-center gap-2.5 w-full', className)}>
            <ContentTypeFilterItemView contentType={contentType} />
            <IconButton
                aria-label={removeLabel}
                icon={X}
                onClick={() => onRemove(index)}
                disabled={disabled}
                className="shrink-0"
            />
        </div>
    );
};

ContentTypeFilterSelectionItemView.displayName = COMPONENT_NAME;
