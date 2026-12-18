import { type ReactElement } from 'react';
import { cn } from '@enonic/ui';
import { type ImageSelectorFilterOptions, type ImageSelectorMode } from './image-selector.types';
import { ContentCombobox } from '../content';
import { SelectorUploadButton, useSelectorUpload } from '../shared/upload';
import { SelectorSelection, SelectorSelectionItem } from '../shared/selection';
import { useFormScope } from '../../form/FormScopeContext';
import { ContentRow, type ContentRowProps } from '../shared/combobox/ContentRow';
import { ImageSelectorItemView } from './ImageSelectorItemView';
import { getMediaSelectorStatus } from '../media/media-selector.utils';
import { useAcceptMimeTypes } from '../../../../entities/schema';
import { CONTENT_TYPE } from '../../../../shared/lib/cms/schema/contentTypeName';

export type ImageSelectorProps = {
    /** Selected content IDs */
    selection: readonly string[];
    /** Callback when selection changes */
    onSelectionChange: (selection: readonly string[]) => void;
    /** Whether the selector can add more items */
    canAdd?: boolean;
    /** Selection mode */
    selectionMode?: ImageSelectorMode;
    /** List mode */
    listMode?: 'tree' | 'flat';
    /** Whether to close the combobox when the input is blurred */
    closeOnBlur?: boolean;
    /** Whether the selector is disabled */
    disabled?: boolean;
    /** Label for the selector */
    label?: string;
    /** Placeholder text for the search input */
    placeholder?: string;
    /** Text shown when no results found */
    emptyLabel?: string;
    /** Additional CSS class for the wrapper */
    className?: string;
    /** Whether to hide the toggle icon */
    hideToggleIcon?: boolean;
    /** Whether the selector has an error */
    error?: boolean;
    /** Aria label for accessibility */
    'aria-label'?: string;
    /** ID of the field label for accessibility */
    'aria-labelledby'?: string;
    /** Whether to show the upload button */
    withUpload?: boolean;
} & ImageSelectorFilterOptions;

const IMAGE_SELECTOR_NAME = 'ImageSelector';
const IMAGE_SELECTOR_CONTENT_TYPE_NAMES = [CONTENT_TYPE.MEDIA_IMAGE, CONTENT_TYPE.MEDIA_VECTOR];

export const ImageSelector = ({
    selection,
    onSelectionChange,
    canAdd = true,
    selectionMode = 'multiple',
    listMode,
    closeOnBlur = false,
    disabled = false,
    label,
    placeholder,
    emptyLabel,
    className,
    error = false,
    hideToggleIcon = false,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    withUpload = false,
    allowedContentPaths,
    contextContent,
    applicationKey,
}: ImageSelectorProps): ReactElement => {
    const { project } = useFormScope();
    const projectName = project?.getName();
    const acceptMimeTypes = useAcceptMimeTypes(IMAGE_SELECTOR_CONTENT_TYPE_NAMES);
    const accept = acceptMimeTypes ?? 'image/*';

    const { canUpload, handleFiles, progress, isUploading, dragProps } = useSelectorUpload({
        selection,
        onSelectionChange,
        accept,
        multiple: selectionMode === 'multiple',
        disabled: disabled || !withUpload,
    });

    return (
        <div data-component={IMAGE_SELECTOR_NAME} className={cn('flex flex-col gap-2.5', className)}>
            {/* TODO: Add htmlFor to associate label with combobox input */}
            {label && <label className="text-md font-semibold">{label}</label>}

            {canAdd && (
                <div
                    className={cn(
                        'flex items-center rounded transition-highlight',
                        dragProps.isDragging && 'ring-3 ring-ring ring-offset-3 ring-offset-ring-offset',
                    )}
                    onDragOver={dragProps.onDragOver}
                    onDragLeave={dragProps.onDragLeave}
                    onDrop={dragProps.onDrop}
                >
                    <ContentCombobox
                        selection={selection}
                        onSelectionChange={onSelectionChange}
                        selectionMode={selectionMode}
                        listMode={listMode}
                        closeOnBlur={closeOnBlur}
                        disabled={disabled}
                        placeholder={placeholder}
                        emptyLabel={emptyLabel}
                        aria-label={ariaLabel}
                        aria-labelledby={ariaLabelledBy}
                        error={error}
                        hideToggleIcon={hideToggleIcon}
                        projectName={projectName}
                        rowRenderer={ImageComboboxRow}
                        rowTreeHeight={48}
                        rowFlatHeight={270}
                        rowFlatHeightRatio={0.43}
                        dropdownMaxHeight={500}
                        contentTypeNames={IMAGE_SELECTOR_CONTENT_TYPE_NAMES}
                        allowedContentPaths={allowedContentPaths}
                        contextContent={contextContent}
                        applicationKey={applicationKey}
                        className="w-full focus-within:z-10"
                        withRightButton={withUpload && canUpload}
                    />
                    {withUpload && canUpload && (
                        <SelectorUploadButton
                            onFiles={handleFiles}
                            progress={progress}
                            isUploading={isUploading}
                            disabled={disabled}
                            multiple={selectionMode === 'multiple'}
                            accept={accept}
                        />
                    )}
                </div>
            )}

            <SelectorSelection
                selection={selection}
                onSelectionChange={onSelectionChange}
                disabled={disabled}
                projectName={projectName}
                renderItem={(context) => (
                    <SelectorSelectionItem
                        project={project}
                        context={context}
                        disabled={disabled}
                        selection={selection}
                        onSelectionChange={onSelectionChange}
                        status={getMediaSelectorStatus(context.item)}
                        renderContent={(content) => <ImageSelectorItemView content={content} />}
                    />
                )}
            />
        </div>
    );
};

ImageSelector.displayName = IMAGE_SELECTOR_NAME;

const ImageComboboxRow = (props: ContentRowProps): ReactElement => (
    <ContentRow
        {...props}
        renderFlatContent={(content, hideStatus) => (
            <ImageSelectorItemView content={content} hideStatus={hideStatus} tooltipTabIndex={-1} />
        )}
    />
);

ImageComboboxRow.displayName = 'ImageComboboxRow';
