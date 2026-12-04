import type { SelfManagedComponentProps } from '@enonic/input-types';
import { SortableGridList } from '@enonic/input-types';
import { Combobox } from '@enonic/ui';
import { type ReactElement, useMemo, useState } from 'react';
import { useI18n } from '../../../../../shared/lib/hooks/useI18n';
import type { ContentTypeFilterConfig } from './ContentTypeFilterConfig';
import { ContentTypeFilterComboboxList } from './ContentTypeFilterComboboxList';
import { ContentTypeFilterSelectionItemView } from './ContentTypeFilterSelectionItemView';
import { useContentTypeFilter } from './useContentTypeFilter';
import { useSelectorInputHasError } from '../hooks';
import { useFormScopeRequirement } from '../../FormScopeContext';
import { CONTENT_TYPE_FILTER_SCOPE_REQUIREMENT } from './ContentTypeFilterDescriptor';

const COMPONENT_NAME = 'ContentTypeFilterInput';

export const ContentTypeFilterInput = ({
    values,
    onAdd,
    onRemove,
    onMove,
    config,
    errors,
    occurrences,
    input,
    enabled,
}: SelfManagedComponentProps<ContentTypeFilterConfig>): ReactElement => {
    const [inputValue, setInputValue] = useState<string | undefined>();
    const selection: string[] = useMemo(() => values.filter((v) => v.isNotNull()).map((v) => v.getString()), [values]);
    const { requiresContent, allContentTypes, filteredContentTypes, isLoading, hasError, onSelectionChange } =
        useContentTypeFilter({
            config,
            selection,
            query: inputValue,
            onAdd,
            onRemove,
        });
    const { enabled: scopeEnabled } = useFormScopeRequirement(input, {
        ...CONTENT_TYPE_FILTER_SCOPE_REQUIREMENT,
        content: requiresContent,
    });

    // i18n
    const placeholder = useI18n('field.option.placeholder');
    const loadingLabel: string = useI18n('field.search.loading');
    const emptyLabel = useI18n('field.option.noitems');
    const errorLabel = useI18n('field.search.error');
    const applyLabel = useI18n('action.apply');

    // Constants
    const resolvedSelectionMode = occurrences.getMaximum() === 1 ? 'single' : 'staged';
    const canAdd = occurrences.getMaximum() === 0 || values.length < occurrences.getMaximum();
    const resolvedHasErrors = useSelectorInputHasError(occurrences, errors);
    const disabled = !enabled || !scopeEnabled;
    const popupLabel = useMemo(() => {
        if (isLoading) return loadingLabel;
        if (hasError) return errorLabel;
        if (filteredContentTypes.length === 0) return emptyLabel;
        return undefined;
    }, [isLoading, loadingLabel, hasError, errorLabel, filteredContentTypes.length, emptyLabel]);

    // Memoized values
    const selectedContentTypes = useMemo(
        () => selection.map((name) => allContentTypes.find((ct) => ct.name === name)).filter(Boolean),
        [selection, allContentTypes],
    );

    return (
        <div data-component={COMPONENT_NAME} className="flex flex-col gap-2.5">
            {canAdd && (
                <Combobox.Root
                    value={inputValue}
                    onChange={setInputValue}
                    selection={selection}
                    onSelectionChange={onSelectionChange}
                    selectionMode={resolvedSelectionMode}
                    disabled={disabled}
                    error={resolvedHasErrors}
                    closeOnBlur
                    contentType="listbox"
                >
                    <Combobox.Content>
                        <Combobox.Control>
                            <Combobox.Search>
                                <Combobox.SearchIcon />
                                <Combobox.Input
                                    data-mobile-focus-target
                                    aria-label={input.getLabel() || input.getName()}
                                    aria-required={occurrences.minimumBreached(selection.length) || undefined}
                                    placeholder={placeholder}
                                />
                                {resolvedSelectionMode === 'staged' && <Combobox.Apply label={applyLabel} />}
                                <Combobox.Toggle />
                            </Combobox.Search>
                        </Combobox.Control>
                        <Combobox.Portal>
                            <Combobox.Popup>
                                {popupLabel && <div className="p-4 text-subtle">{popupLabel}</div>}
                                {!hasError && filteredContentTypes.length > 0 && (
                                    <ContentTypeFilterComboboxList items={filteredContentTypes} />
                                )}
                            </Combobox.Popup>
                        </Combobox.Portal>
                    </Combobox.Content>
                </Combobox.Root>
            )}
            <SortableGridList
                items={selectedContentTypes}
                keyExtractor={(ct) => ct.name}
                onMove={onMove}
                enabled={!disabled}
                fullRowDraggable
                renderItem={(context) => (
                    <ContentTypeFilterSelectionItemView context={context} onRemove={onRemove} className="py-2" />
                )}
            />
        </div>
    );
};

ContentTypeFilterInput.displayName = COMPONENT_NAME;
