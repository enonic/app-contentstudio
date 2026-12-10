import { Tooltip } from '@enonic/ui';
import { type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { getMediaSelectorStatus } from './media-selector.utils';
import { calcTreePublishStatus } from '../../../../shared/lib/cms/content/status';
import { resolveContentLanguage } from '../../../../shared/lib/cms/content/language';
import { getLanguageAttributes } from '../../../../shared/lib/dom/getLanguageAttributes';
import { useFormScope } from '../../form/FormScopeContext';
import { WorkflowContentIcon } from '../../../../shared/ui/icons/WorkflowContentIcon';
import { StatusBadge } from '../../status/StatusBadge';
import { ContentNotAvailable } from '../content/selection';

export type MediaSelectorItemViewProps = {
    /** The content to display */
    content: ContentSummary;
    /** Whether to hide the status */
    hideStatus?: boolean;
};

const MEDIA_SELECTOR_ITEM_VIEW = 'MediaSelectorItemView';

// Gets an image content and render its image within a squared box, with its name and path to the side of the box.
// The squared box adjusts its size to be 36% of the element's width. For that, add @container class to the element you want to use as reference for the box size.
export const MediaSelectorItemView = ({ content, hideStatus = false }: MediaSelectorItemViewProps): ReactElement => {
    const { project } = useFormScope();
    // Content without a path is considered removed (deleted or archived)
    const isRemoved = !content.getPath();

    const contentId = content.getId();
    const displayName = content.getDisplayName() || content.getType()?.getLocalName();
    const subName = content.getPath() ? content.getPath().toString() : '';
    const status = getMediaSelectorStatus(content, hideStatus);

    if (isRemoved) {
        return <ContentNotAvailable contentId={contentId} />;
    }

    const language = content.getDisplayName()
        ? resolveContentLanguage(content.getLanguage(), project?.getLanguage())
        : undefined;

    return (
        <div data-component={MEDIA_SELECTOR_ITEM_VIEW} className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0">
                <WorkflowContentIcon
                    status={status}
                    contentType={content.getType().toString()}
                    url={content.getIconUrl()}
                />
            </div>
            <div className="min-w-0 w-full">
                <span
                    {...getLanguageAttributes(language)}
                    className="font-semibold text-base block whitespace-nowrap overflow-hidden text-ellipsis"
                >
                    {displayName}
                </span>
                <Tooltip delay={300} value={subName}>
                    <span
                        tabIndex={0}
                        dir="rtl"
                        className="text-subtle text-sm block whitespace-nowrap overflow-hidden text-ellipsis text-left group-data-[tone=inverse]:text-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                        <bdi>{subName}</bdi>
                    </span>
                </Tooltip>
            </div>

            {!hideStatus && <StatusBadge status={calcTreePublishStatus(content)} className="@max-[360px]:hidden" />}
        </div>
    );
};

MediaSelectorItemView.displayName = MEDIA_SELECTOR_ITEM_VIEW;
