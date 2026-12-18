import { cn } from '@enonic/ui';
import type { ReactElement } from 'react';
import { useFormScope } from '../../form/FormScopeContext';
import { ContentCombobox } from './combobox';
import type { ContentSelectorFilterOptions, ContentSelectorMode } from './content-selector.types';
import { ContentSelection } from './selection';
import { type ContentRowProps } from '../shared/combobox/ContentRow';

//
// * Types
//
export type ContentSelectorProps = {
    /** Selected content IDs */
    selection: readonly string[];
    /** Callback when selection changes */
    onSelectionChange: (selection: readonly string[]) => void;
    /** Selection mode */
    selectionMode?: ContentSelectorMode;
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
    /** Aria label for accessibility */
    'aria-label'?: string;
    /** ID of the field label for accessibility */
    'aria-labelledby'?: string;
    /** Whether to hide the toggle icon */
    hideToggleIcon?: boolean;
    /** Whether the selector has an error */
    error?: boolean;
    /** Whether a button is placed to the right (removes right-side border radius) */
    withRightButton?: boolean;
    /** Custom row renderer */
    rowRenderer?: (props: ContentRowProps) => ReactElement;
} & ContentSelectorFilterOptions;

//
// * Constants
//

const CONTENT_SELECTOR_NAME = 'ContentSelector';

//
// * Component
//

/**
 * Facade component that composes ContentCombobox and ContentSelection.
 * Provides a complete content selection experience with search, tree/list view,
 * and display of selected items.
 *
 * For single selection mode: hides combobox when an item is selected,
 * showing only the selected item with a remove button.
 *
 * For multiple selection mode: uses staged selection in the combobox.
 *
 * Use this component when you need both the combobox picker and the selected
 * items display. For just the picker, use ContentCombobox directly.
 */
export const ContentSelector = ({
    selection,
    onSelectionChange,
    selectionMode = 'multiple',
    disabled = false,
    label,
    placeholder,
    emptyLabel,
    className,
    hideToggleIcon = false,
    error = false,
    withRightButton = false,
    listMode,
    closeOnBlur = false,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    contentTypeNames,
    allowedContentPaths,
    contextContent,
    applicationKey,
    rowRenderer,
}: ContentSelectorProps): ReactElement => {
    const { project } = useFormScope();
    const projectName = project?.getName();
    const isSingleMode = selectionMode === 'single';
    const hasSelection = selection.length > 0;
    const hideCombobox = isSingleMode && hasSelection;

    return (
        <div data-component={CONTENT_SELECTOR_NAME} className={cn('flex flex-col gap-2.5', className)}>
            {!hideCombobox && (
                <ContentCombobox
                    selection={selection}
                    onSelectionChange={onSelectionChange}
                    selectionMode={selectionMode}
                    listMode={listMode}
                    disabled={disabled}
                    label={label}
                    placeholder={placeholder}
                    emptyLabel={emptyLabel}
                    hideToggleIcon={hideToggleIcon}
                    error={error}
                    aria-label={ariaLabel}
                    aria-labelledby={ariaLabelledBy}
                    contentTypeNames={contentTypeNames}
                    allowedContentPaths={allowedContentPaths}
                    contextContent={contextContent}
                    applicationKey={applicationKey}
                    projectName={projectName}
                    rowRenderer={rowRenderer}
                    closeOnBlur={closeOnBlur}
                    withRightButton={withRightButton}
                />
            )}
            <ContentSelection
                selection={selection}
                onSelectionChange={onSelectionChange}
                disabled={disabled}
                projectName={projectName}
            />
        </div>
    );
};

ContentSelector.displayName = CONTENT_SELECTOR_NAME;
