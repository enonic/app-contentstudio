import { Tooltip } from '@enonic/ui';
import { type ReactElement } from 'react';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { buildImagePreviewUrl } from '../../../../shared/lib/url/images';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { useFormScope } from '../../form/FormScopeContext';
import { calcTreePublishStatus } from '../../../../shared/lib/cms/content/status';
import { resolveContentLanguage } from '../../../../shared/lib/cms/content/language';
import { getLanguageAttributes } from '../../../../shared/lib/dom/getLanguageAttributes';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { getMediaSelectorStatus } from '../media/media-selector.utils';
import { StatusBadge } from '../../status/StatusBadge';

export type ImageSelectorItemViewProps = {
    /** The content to display */
    content: ContentSummary;
    /** Whether to hide the status */
    hideStatus?: boolean;
    tooltipTabIndex?: 0 | -1;
};

const IMAGE_SELECTOR_ITEM_VIEW = 'ImageSelectorItemView';

// Gets an image content and renders its image within a box, with its name and path to the side of the box.
// The box width is 36% of the element's width (capped at 240px) and its height follows the image's aspect ratio,
// clamped to the box width so vertical images stay within a square. For that, add @container class to the element you want to use as reference for the box size.
export const ImageSelectorItemView = ({
    content,
    hideStatus = false,
    tooltipTabIndex = 0,
}: ImageSelectorItemViewProps): ReactElement => {
    const imageNotAvailableLabel = useI18n('text.image.notavailable');
    const { project } = useFormScope();

    // Content without a path is considered removed (deleted or archived)
    const isRemoved = !content.getPath();

    const contentId = content.getId();
    const status = getMediaSelectorStatus(content, hideStatus);

    if (isRemoved) {
        return (
            <div data-component={IMAGE_SELECTOR_ITEM_VIEW} className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-[36cqw] max-w-[240px] aspect-square flex items-center justify-center shrink-0 border border-error">
                    <span className="text-sm text-error text-center m-1">{imageNotAvailableLabel}</span>
                </div>
                <div className="min-w-0">
                    <span className="font-semibold text-base block whitespace-nowrap overflow-hidden text-ellipsis">
                        {contentId}
                    </span>
                </div>
            </div>
        );
    }

    const displayName = content.getDisplayName() || content.getType()?.getLocalName();
    const language = content.getDisplayName()
        ? resolveContentLanguage(content.getLanguage(), project?.getLanguage())
        : undefined;
    const subName = content.getPath() ? content.getPath().toString() : '';
    const iconUrl = buildImagePreviewUrl({
        contentId: content.getContentId().toString(),
        projectName: project?.getName(),
        timestamp: content.getModifiedTime() ?? undefined,
        size: 480,
        crop: false,
    });

    return (
        <div data-component={IMAGE_SELECTOR_ITEM_VIEW} className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-[36cqw] max-w-[240px] self-stretch flex items-center justify-center shrink-0">
                <img
                    src={iconUrl}
                    alt={displayName}
                    {...getLanguageAttributes(language)}
                    className="object-contain object-center w-full max-h-[min(36cqw,240px)]"
                />
            </div>

            <div className="min-w-0">
                <span
                    {...getLanguageAttributes(language)}
                    className="font-semibold text-base block whitespace-nowrap overflow-hidden text-ellipsis"
                >
                    {displayName}
                </span>
                <Tooltip delay={300} value={subName}>
                    <span
                        tabIndex={tooltipTabIndex}
                        dir="rtl"
                        className="text-subtle text-sm block whitespace-nowrap overflow-hidden text-ellipsis text-left group-data-[tone=inverse]:text-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                        <bdi>{subName}</bdi>
                    </span>
                </Tooltip>

                {!hideStatus && (
                    <div className="mt-2 flex items-center gap-1.5">
                        {status && <StatusIcon status={status} withTooltip />}
                        <StatusBadge status={calcTreePublishStatus(content)} />
                    </div>
                )}
            </div>
        </div>
    );
};

ImageSelectorItemView.displayName = IMAGE_SELECTOR_ITEM_VIEW;
