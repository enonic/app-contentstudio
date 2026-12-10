import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { resolveDisplayName, resolveListTitle, resolvePath } from '../../../../shared/lib/cms/content/prettify';
import { calcContentState } from '../../../../shared/lib/cms/content/workflow';
import { resolveContentLanguage } from '../../../../shared/lib/cms/content/language';
import { ItemLabel, type ItemLabelProps } from '../../../../shared/ui/ItemLabel';
import { WorkflowContentIcon } from '../../../../shared/ui/icons/WorkflowContentIcon';
import { $activeProject } from '../../../project/activeProject.store';

const CONTENT_LABEL_NAME = 'ContentLabel';

export type ContentLabelVariant = 'compact' | 'normal' | 'detailed';

export type ContentLabelProps = {
    content: ContentSummary;
    /** Omitted uses the active project's language; null disables the fallback. */
    fallbackLanguage?: string | null;
    /**
     * Display variant:
     * - `compact` - Single line showing full path (for list items, space-constrained contexts)
     * - `normal` - Display name with short path below (default)
     * - `detailed` - Display name with full path below (when hierarchy context matters)
     */
    variant?: ContentLabelVariant;
    /** Hide the workflow status icon. @default false */
    hideStatus?: boolean;
    titleSource?: 'display-name' | 'list';
} & Omit<ItemLabelProps, 'icon' | 'primary' | 'secondary'>;

export const ContentLabel = ({
    content,
    fallbackLanguage,
    variant = 'normal',
    hideStatus = false,
    titleSource = 'display-name',
    'data-component': dataComponent = CONTENT_LABEL_NAME,
    ...props
}: ContentLabelProps): ReactElement => {
    const isCompact = variant === 'compact';
    const showFullPath = variant === 'compact' || variant === 'detailed';

    const statusHidden = hideStatus || !!content.getPublishTime();
    const status = statusHidden ? null : calcContentState(content);
    const activeProject = useStore($activeProject);
    const projectLanguage = fallbackLanguage === undefined ? activeProject?.getLanguage() : fallbackLanguage;

    const Icon = (
        <WorkflowContentIcon
            key={content.getId()}
            status={status}
            contentType={content.getType().toString()}
            url={content.getIconUrl()}
            hasThumbnail={content.hasThumbnail()}
        />
    );

    const pathStr = resolvePath(content, showFullPath);

    const titleText = titleSource === 'list' ? resolveListTitle(content) : resolveDisplayName(content);
    const contentTitle = titleSource === 'list' ? content.getListTitle() : content.getDisplayName();
    const language =
        !isCompact && contentTitle ? resolveContentLanguage(content.getLanguage(), projectLanguage) : undefined;
    const primaryText = isCompact ? pathStr : titleText;
    const secondaryText = isCompact ? undefined : pathStr;

    return (
        <ItemLabel
            data-component={dataComponent}
            icon={Icon}
            primary={primaryText}
            secondary={secondaryText}
            language={language}
            {...props}
        />
    );
};

ContentLabel.displayName = CONTENT_LABEL_NAME;
