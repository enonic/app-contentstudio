import { type Application } from '../../../entities/application';
import { Checkbox, cn, Combobox, type ComboboxRootProps, Listbox, useCombobox } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, type RefObject, useId, useMemo, useState } from 'react';
import { $applications } from '../../../entities/application';
import { ApplicationIcon } from '../../../shared/ui/icons/ApplicationIcon';
import { ItemLabel } from '../../../shared/ui/ItemLabel';
import { useI18n } from '../../../shared/lib/hooks/useI18n';

const APPLICATION_SELECTOR_NAME = 'ApplicationSelector';

type ApplicationSelectorProps = {
    label?: string;
    'aria-label'?: string;
    'aria-required'?: boolean;
    selection: readonly string[];
    onSelectionChange: (selection: string[]) => void;
    selectionMode: ComboboxRootProps['selectionMode'];
    placeholder?: string;
    emptyLabel?: string;
    closeOnBlur?: boolean;
    inputRef?: RefObject<HTMLInputElement | null>;
    className?: string;
    inheritedKeys?: ReadonlySet<string>;
};

export const ApplicationSelector = (props: ApplicationSelectorProps): ReactElement => {
    const { applications } = useStore($applications);
    const baseId = useId();
    const applyLabel = useI18n('action.apply');
    const inputId = `${APPLICATION_SELECTOR_NAME}-${baseId}-input`;
    const [searchValue, setSearchValue] = useState('');
    const {
        label,
        'aria-label': ariaLabel,
        'aria-required': ariaRequired,
        selection,
        onSelectionChange,
        selectionMode,
        placeholder,
        emptyLabel,
        closeOnBlur,
        inputRef,
        className,
        inheritedKeys,
    } = props;

    const filtered = useMemo(() => {
        if (!searchValue) return applications;

        return applications.filter((application) =>
            application.displayName.toLowerCase().includes(searchValue.toLowerCase()),
        );
    }, [applications, searchValue]);

    return (
        <div data-component={APPLICATION_SELECTOR_NAME} className={cn('flex flex-col gap-2', className)}>
            {label && (
                <label htmlFor={inputId} className="font-semibold">
                    {label}
                </label>
            )}
            <Combobox.Root
                value={searchValue}
                onChange={setSearchValue}
                selection={selection}
                onSelectionChange={onSelectionChange}
                selectionMode={selectionMode}
                closeOnBlur={closeOnBlur}
                contentType="listbox"
            >
                <Combobox.Content>
                    <Combobox.Control>
                        <Combobox.Search>
                            <Combobox.SearchIcon />
                            <Combobox.Input
                                data-mobile-focus-target
                                aria-label={ariaLabel}
                                aria-required={ariaRequired}
                                ref={inputRef}
                                id={inputId}
                                placeholder={placeholder}
                            />
                            {selectionMode === 'staged' && <Combobox.Apply label={applyLabel} />}
                            <Combobox.Toggle />
                        </Combobox.Search>
                    </Combobox.Control>
                    <Combobox.Portal>
                        <Combobox.Popup>
                            <ApplicationSelectorList
                                items={filtered}
                                emptyLabel={emptyLabel}
                                inheritedKeys={inheritedKeys}
                            />
                        </Combobox.Popup>
                    </Combobox.Portal>
                </Combobox.Content>
            </Combobox.Root>
        </div>
    );
};

ApplicationSelector.displayName = APPLICATION_SELECTOR_NAME;

type ApplicationSelectorListProps = {
    items: Application[];
    emptyLabel?: string;
    inheritedKeys?: ReadonlySet<string>;
};

const ApplicationSelectorList = (props: ApplicationSelectorListProps): ReactElement => {
    const { items, emptyLabel, inheritedKeys } = props;
    const { selection, selectionMode } = useCombobox();

    return (
        <Combobox.ListContent className="max-h-60 rounded-sm">
            {items.map((application) => {
                const key = application.key;
                const name = application.displayName;
                const description = application.description;

                return (
                    <Listbox.Item key={key} value={key} disabled={inheritedKeys?.has(key)}>
                        <ItemLabel
                            className="flex-1"
                            icon={<ApplicationIcon application={application} />}
                            primary={name}
                            secondary={description}
                        />
                        {selectionMode !== 'single' && !inheritedKeys?.has(key) && (
                            <Checkbox
                                tabIndex={-1}
                                checked={selection.has(key)}
                                onClick={(event) => event.preventDefault()}
                            />
                        )}
                    </Listbox.Item>
                );
            })}

            {items.length === 0 && <div className="px-4 py-3 text-sm text-subtle">{emptyLabel}</div>}
        </Combobox.ListContent>
    );
};
