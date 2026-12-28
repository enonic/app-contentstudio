import { Button, Checkbox, IconButton, Input, RadioGroup, RequiredFieldIndicator } from '@enonic/ui';
import { notifyError } from '../../../../shared/notifications';
import { UploadIcon, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { fetchNearestSite } from '../../../../entities/content';
import { type UploadMediaSuccess } from '../../../../entities/content/api/uploadMedia.api';
import { type UploadError } from '../../../../shared/api';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { isBlank } from '../../../../shared/lib/format/isBlank';
import { useUploadMedia } from '../../../../entities/content/lib/useUploadMedia';
import { type MediaOption, useHtmlAreaLinkDialogContext } from './HtmlAreaLinkDialogContext';
import { ContentSelector } from '../../../shared/selectors/content';
import { resolveAllowedContentPaths } from './resolveAllowedContentPaths';

const COMPONENT_NAME = 'ContentTabPanel';

export const ContentTabPanel = (): ReactElement => {
    const {
        state: {
            selectedContentId,
            selectedContent,
            mediaOption,
            showAllContent,
            contentTarget,
            fragment,
            fragmentVisible,
            queryParams,
            contentSummary,
            project,
        },
        validationErrors: errors,
        selectContentById,
        deselectContent,
        setMediaOption,
        setShowAllContent,
        setContentTarget,
        setFragment,
        toggleFragmentVisible,
        addQueryParam,
        removeQueryParam,
        setQueryParamKey,
        setQueryParamValue,
    } = useHtmlAreaLinkDialogContext();

    const contentLabel = useI18n('field.content');
    const showAllLabel = useI18n('dialog.link.formitem.showallcontent');
    const openLabel = useI18n('dialog.link.radio.options.open');
    const downloadLabel = useI18n('dialog.link.radio.options.download');
    const linkLabel = useI18n('dialog.link.radio.options.link');
    const openInNewTabLabel = useI18n('dialog.link.formitem.openinnewtab');
    const fragmentLabel = useI18n('dialog.link.fragment');
    const paramsLabel = useI18n('dialog.link.parameters');
    const paramNameLabel = useI18n('dialog.link.parameters.name');
    const removeLabel = useI18n('action.remove');
    const paramValueLabel = useI18n('dialog.link.parameters.value');
    const addLabel = useI18n('action.add');
    const uploadMediaLabel = useI18n('tooltip.button.uploadMedia');

    const [isInSite, setIsInSite] = useState(false);

    useEffect(() => {
        const contentId = contentSummary?.getContentId();
        if (!contentId) {
            setIsInSite(false);
            return;
        }
        fetchNearestSite(contentId, project?.getName()).match(
            (site) => {
                setIsInSite(!!site);
            },
            () => {
                setIsInSite(false);
            },
        );
    }, [contentSummary, project]);

    const selection = selectedContentId ? [selectedContentId] : [];
    const isMedia = selectedContent?.getType()?.isDescendantOfMedia() ?? false;
    const showMediaOptions = !!selectedContent && isMedia;
    const showNonMediaOptions = !!selectedContent && !isMedia;
    const showTargetCheckbox = showNonMediaOptions || (showMediaOptions && mediaOption !== 'download');

    const handleSelectionChange = useCallback(
        (newSelection: readonly string[]) => {
            if (newSelection.length === 0) {
                deselectContent();
            } else {
                selectContentById(newSelection[0]);
            }
        },
        [deselectContent, selectContentById],
    );

    const allowedContentPaths = useMemo(
        () => resolveAllowedContentPaths({ isInSite, showAllContent }),
        [isInSite, showAllContent],
    );

    // Media upload
    const fileInputRef = useRef<HTMLInputElement>(null);

    const onUploadComplete = useCallback(
        (success: UploadMediaSuccess) => {
            handleSelectionChange([success.content.getId()]);
        },
        [handleSelectionChange],
    );

    const onUploadError = useCallback((error: UploadError) => {
        notifyError(useI18n('notify.upload.error', error.mediaIdentifier, error.message));
    }, []);

    const { handleInputChange } = useUploadMedia({
        parentContent: contentSummary,
        projectName: project?.getName(),
        onUploadComplete,
        onUploadError,
    });

    const handleUploadClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    // Uploads need a parent, so no upload without content
    const showUpload = !selectedContentId && contentSummary != null;

    return (
        <div data-component={COMPONENT_NAME} className="flex flex-col gap-4 pt-4">
            <div className="flex flex-col gap-2.5">
                {contentLabel && (
                    <div className="text-md font-semibold [overflow-wrap:anywhere]">
                        {contentLabel}
                        <RequiredFieldIndicator />
                    </div>
                )}
                <div className="flex items-center">
                    <ContentSelector
                        aria-label={contentLabel}
                        aria-required={true}
                        selection={selection}
                        onSelectionChange={handleSelectionChange}
                        selectionMode="single"
                        allowedContentPaths={allowedContentPaths}
                        contextContent={contentSummary}
                        error={!!errors.content}
                        closeOnBlur
                        className="flex-1 focus-within:z-10"
                        withRightButton={showUpload}
                    />
                    {showUpload && (
                        <>
                            <input
                                tabIndex={-1}
                                ref={fileInputRef}
                                type="file"
                                aria-label={uploadMediaLabel}
                                onChange={handleInputChange}
                                className="sr-only"
                            />
                            <Button
                                onClick={handleUploadClick}
                                variant="solid"
                                aria-label={uploadMediaLabel}
                                className="relative h-12 rounded-none border border-bdr-subtle rounded-tr rounded-br bg-surface-selected focus-within:ring-3 focus-within:ring-ring focus-within:ring-offset-3 focus-within:ring-offset-ring-offset transition-highlight"
                            >
                                <UploadIcon size={20} absoluteStrokeWidth />
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {isInSite && !selectedContent && (
                <Checkbox
                    checked={showAllContent}
                    onCheckedChange={(checked) => setShowAllContent(checked === true)}
                    label={showAllLabel}
                />
            )}

            {showMediaOptions && (
                <RadioGroup.Root
                    name="mediaOption"
                    value={mediaOption}
                    onValueChange={(val) => setMediaOption(val as MediaOption)}
                    className="rounded-md"
                >
                    <RadioGroup.Item value="open">
                        <RadioGroup.Indicator />
                        {openLabel}
                    </RadioGroup.Item>
                    <RadioGroup.Item value="download">
                        <RadioGroup.Indicator />
                        {downloadLabel}
                    </RadioGroup.Item>
                    <RadioGroup.Item value="link">
                        <RadioGroup.Indicator />
                        {linkLabel}
                    </RadioGroup.Item>
                </RadioGroup.Root>
            )}

            {showTargetCheckbox && (
                <Checkbox
                    checked={contentTarget}
                    onCheckedChange={(checked) => setContentTarget(checked === true)}
                    label={openInNewTabLabel}
                />
            )}

            {showNonMediaOptions && (
                <>
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{fragmentLabel}</span>
                            {!fragmentVisible && (
                                <Button size="sm" variant="text" label={addLabel} onClick={toggleFragmentVisible} />
                            )}
                            {fragmentVisible && (
                                <IconButton
                                    aria-label={removeLabel}
                                    size="sm"
                                    variant="text"
                                    icon={X}
                                    onClick={toggleFragmentVisible}
                                />
                            )}
                        </div>
                        {fragmentVisible && (
                            <Input
                                value={fragment}
                                onChange={(e) => setFragment((e.target as HTMLInputElement).value)}
                            />
                        )}
                    </div>

                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{paramsLabel}</span>
                            <Button size="sm" variant="text" label={addLabel} onClick={addQueryParam} />
                        </div>
                        {errors.queryParams && (
                            <span className="text-sm text-enonic-red-500">{errors.queryParams}</span>
                        )}
                        {queryParams.map((param, index) => (
                            <div key={index} className="flex items-start gap-2">
                                <Input
                                    label={paramNameLabel}
                                    aria-required={true}
                                    placeholder={paramNameLabel}
                                    value={param.key}
                                    error={isBlank(param.key) ? errors.queryParams : undefined}
                                    onChange={(e) => setQueryParamKey(index, (e.target as HTMLInputElement).value)}
                                    className="flex-1"
                                />
                                <Input
                                    label={paramValueLabel}
                                    placeholder={paramValueLabel}
                                    value={param.value}
                                    onChange={(e) => setQueryParamValue(index, (e.target as HTMLInputElement).value)}
                                    className="flex-1"
                                />
                                <IconButton
                                    aria-label={removeLabel}
                                    className="my-1.5"
                                    size="sm"
                                    variant="text"
                                    icon={X}
                                    onClick={() => removeQueryParam(index)}
                                />
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

ContentTabPanel.displayName = COMPONENT_NAME;
