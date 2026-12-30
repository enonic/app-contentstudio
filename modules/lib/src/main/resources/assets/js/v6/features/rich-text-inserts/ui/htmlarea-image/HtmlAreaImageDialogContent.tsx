import { IconButton, Input, RequiredFieldIndicator, Tooltip } from '@enonic/ui';
import { PenIcon, XIcon } from 'lucide-react';
import { type ReactElement, useCallback, useMemo } from 'react';
import { openEditContentTab } from '../../../../shared/lib/url/navigation';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { ImageSelector } from '../../../shared/selectors/image';
import { useHtmlAreaImageDialogContext } from './HtmlAreaImageDialogContext';
import { ImageAccessibilityField } from './ImageAccessibilityField';
import { ImagePreview } from './ImagePreview';
import { ImageToolbar } from './ImageToolbar';
import { ImageUploadZone } from './ImageUploadZone';

export const HtmlAreaImageDialogContent = (): ReactElement => {
    const {
        state: { selectedImageId, selectedImageContent, caption, project, parentContent },
        deselectImage,
        selectImageById,
        setCaption,
    } = useHtmlAreaImageDialogContext();

    const captionLabel = useI18n('dialog.image.formitem.caption');
    const imageLabel = useI18n('dialog.image.formitem.image');
    const editLabel = useI18n('dialog.image.edit');
    const deselectLabel = useI18n('dialog.image.deselect');

    const hasImage = selectedImageId != null;
    const selection = useMemo(() => (selectedImageId ? [selectedImageId] : []), [selectedImageId]);

    const handleSelectionChange = useCallback(
        (newSelection: readonly string[]) => {
            if (newSelection.length > 0) {
                selectImageById(newSelection[0]);
            } else {
                deselectImage();
            }
        },
        [selectImageById, deselectImage],
    );

    const handleEdit = useCallback(() => {
        if (selectedImageContent) {
            openEditContentTab(selectedImageContent.getId(), { project: project?.getName() });
        }
    }, [selectedImageContent, project]);

    return (
        <div className="flex flex-col gap-5">
            {!hasImage && (
                <>
                    <div className="flex flex-col gap-2.5">
                        <div className="text-md font-semibold [overflow-wrap:anywhere]">
                            {imageLabel}
                            <RequiredFieldIndicator />
                        </div>
                        <ImageSelector
                            selection={selection}
                            onSelectionChange={handleSelectionChange}
                            selectionMode="single"
                            listMode="flat"
                            aria-label={imageLabel}
                            aria-required={true}
                            disabled={!project}
                            withUpload
                        />
                    </div>
                    {project && parentContent && <ImageUploadZone />}
                </>
            )}

            {hasImage && selectedImageContent && (
                <>
                    <div className="flex flex-col gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="min-w-0 flex-1">
                                <span className="font-semibold text-base block whitespace-nowrap overflow-hidden text-ellipsis">
                                    {selectedImageContent.getDisplayName() ||
                                        selectedImageContent.getType()?.getLocalName()}
                                </span>
                                <span className="text-subtle text-sm block whitespace-nowrap overflow-hidden text-ellipsis">
                                    {selectedImageContent.getPath()?.toString() ?? ''}
                                </span>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                                <Tooltip delay={300} value={editLabel} asChild>
                                    <IconButton icon={PenIcon} onClick={handleEdit} aria-label={editLabel} />
                                </Tooltip>
                                <Tooltip delay={300} value={deselectLabel} asChild>
                                    <IconButton icon={XIcon} onClick={deselectImage} aria-label={deselectLabel} />
                                </Tooltip>
                            </div>
                        </div>
                    </div>
                    <ImageToolbar />
                    <ImagePreview />
                    <Input
                        label={captionLabel}
                        value={caption}
                        onChange={(event) => setCaption(event.currentTarget.value)}
                    />
                    <ImageAccessibilityField />
                </>
            )}
        </div>
    );
};

HtmlAreaImageDialogContent.displayName = 'HtmlAreaImageDialogContent';
