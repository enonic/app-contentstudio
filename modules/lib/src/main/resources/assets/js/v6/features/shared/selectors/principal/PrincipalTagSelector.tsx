// Selector of principals shown as tags inside the field itself: the picked ones first, then the
// input that searches for more. A pick applies at once, and the picked ones are not offered again.
// Laid out and keyed after the filter input of `@enonic/ui-kit`.

import { Avatar, Combobox, Listbox, Tag, cn, useCombobox, useComposedRefs } from '@enonic/ui';
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
    type PointerEvent,
    type ReactElement,
    type Ref,
    type RefObject,
} from 'react';
import { getInitials } from '../../../../shared/lib/format/initials';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { i18n } from '../../../../shared/i18n';
import { createDebounce } from '../../../../shared/lib/timing/createDebounce';
import { PrincipalOptionRow } from './PrincipalOptionRow';
import { PrincipalOptionsContent } from './PrincipalOptionsContent';
import type { PrincipalOption } from './principal.types';

export type PrincipalTagSelectorProps = {
    ariaLabel: string;
    ariaRequired?: boolean;
    ariaDescribedBy?: string;
    options: PrincipalOption[];
    optionsQuery?: string;
    selection: readonly string[];
    onSelectionChange: (selection: readonly string[]) => void;
    selectedOptions?: PrincipalOption[];
    placeholder?: string;
    emptyLabel?: string;
    listClassName?: string;
    disabled?: boolean;
    onSearchChange?: (value: string) => void;
    debounceMs?: number;
    inputRef?: RefObject<HTMLInputElement | null>;
    className?: string;
};

/** The options left to pick: the ones that are not picked already. */
export function offeredPrincipalOptions(options: PrincipalOption[], selection: readonly string[]): PrincipalOption[] {
    return options.filter((option) => !selection.includes(option.id));
}

const PRINCIPAL_TAG_SELECTOR_NAME = 'PrincipalTagSelector';

export const PrincipalTagSelector = ({
    ariaLabel,
    ariaRequired,
    ariaDescribedBy,
    options,
    optionsQuery,
    selection,
    onSelectionChange,
    selectedOptions,
    placeholder,
    emptyLabel,
    listClassName = 'max-h-100',
    disabled = false,
    onSearchChange,
    debounceMs = DEFAULT_DEBOUNCE_MS,
    inputRef: externalInputRef,
    className,
}: PrincipalTagSelectorProps): ReactElement => {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [activeOption, setActiveOption] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState({ text: '', key: 0 });

    const inputRef = useRef<HTMLInputElement>(null);
    const composedInputRef = useComposedRefs(inputRef, externalInputRef);
    const removeRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const pickedRef = useRef(false);
    // Null until this instance has searched, as the options can be older than the selector, and
    // again once the list closes, as that drops a search that was waiting.
    const lastQueryRef = useRef<string | null>(null);
    // Once this instance has searched, an answer to an older search may still be on its way.
    const hasSearchedRef = useRef(false);
    // Every option seen, so a tag keeps its name once a new search no longer holds its principal.
    const knownOptionsRef = useRef(new Map<string, PrincipalOption>());

    for (const option of [...options, ...(selectedOptions ?? [])]) {
        knownOptionsRef.current.set(option.id, option);
    }

    const tags = selection
        .map((id) => knownOptionsRef.current.get(id))
        .filter((option): option is PrincipalOption => option != null);

    const offeredOptions = useMemo(() => offeredPrincipalOptions(options, selection), [options, selection]);

    // ? The library highlights an option only while it has the focus, so from the input Enter would
    // ? act on nothing the user can see. The highlight is held here: the first option, until moved.
    const pickableIds = offeredOptions.filter((option) => !option.disabled).map((option) => option.id);
    const highlighted = activeOption != null && pickableIds.includes(activeOption) ? activeOption : pickableIds[0];

    const debouncedSearch = useMemo(() => {
        return onSearchChange ? createDebounce(onSearchChange, debounceMs) : undefined;
    }, [onSearchChange, debounceMs]);

    useEffect(() => {
        if (!open) {
            debouncedSearch?.cancel();
            lastQueryRef.current = null;
            return;
        }
        if (lastQueryRef.current === text) return;

        // Until the first search, the options on hand may answer the text already: nothing to ask then.
        const isAnswered = !hasSearchedRef.current && optionsQuery === text;

        lastQueryRef.current = text;
        if (isAnswered) return;

        hasSearchedRef.current = true;
        debouncedSearch?.(text);
    }, [open, debouncedSearch, text]);

    useEffect(() => {
        return () => debouncedSearch?.cancel();
    }, [debouncedSearch]);

    const focusInput = (): void => {
        inputRef.current?.focus();
    };

    // Keyed, so the same message twice in a row is a new node the live region speaks again.
    const announce = (message: string): void => {
        setAnnouncement((previous) => ({ text: message, key: previous.key + 1 }));
    };

    const nameOf = (id: string): string => knownOptionsRef.current.get(id)?.label ?? id;

    const add = (id: string): void => {
        if (selection.includes(id)) return;

        onSelectionChange([...selection, id]);
        setText('');
        setActiveOption(null);
        announce(i18n('field.principals.added', nameOf(id)));
    };

    const remove = (id: string): void => {
        onSelectionChange(selection.filter((selectedId) => selectedId !== id));
        announce(i18n('field.principals.removed', nameOf(id)));
    };

    const handlePick = ([id]: readonly string[]): void => {
        if (id == null) return;

        pickedRef.current = true;
        add(id);
        // ! Synchronously, before the library's blur check runs: the option that was clicked is about
        // ! to unmount with the focus on it, and a focus that landed on the body would read as leaving.
        focusInput();
    };

    const handleOpenChange = (next: boolean): void => {
        // ! A single-select combobox closes on a pick. The list stays open for the next one, so the
        // ! close that pick asks for is the one to ignore.
        if (!next && pickedRef.current) {
            pickedRef.current = false;
            return;
        }

        setOpen(next);
    };

    const handleTextChange = (typed: string | undefined): void => {
        setText(typed ?? '');
        setOpen(true);
    };

    const handleEnter = (isListOpen: boolean): void => {
        if (isListOpen && optionsQuery != null && optionsQuery !== text) return;

        if (isListOpen && highlighted != null) {
            add(highlighted);
        } else {
            setOpen(true);
        }
    };

    const handleBackspace = (): void => {
        const lastId = selection.at(-1);
        if (lastId != null) remove(lastId);
    };

    // The tags are one tab stop with the input: arrows walk the crosses, Backspace or Delete on a
    // cross takes its tag back and the focus moves one tag left, or home to the input.
    const focusTag = (index: number): boolean => {
        const cross = removeRefs.current[index];
        if (cross == null) return false;

        cross.focus();
        return true;
    };

    const handleTagKeyDown = (index: number, id: string, event: KeyboardEvent<HTMLButtonElement>): void => {
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            focusTag(index - 1);
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            if (!focusTag(index + 1)) focusInput();
        } else if (event.key === 'Backspace' || event.key === 'Delete') {
            event.preventDefault();
            remove(id);
            if (!focusTag(index - 1)) focusInput();
        } else if (event.key === 'Escape') {
            // Back to the input only: the dialog around must not take this one as its own.
            event.preventDefault();
            event.stopPropagation();
            focusInput();
        }
    };

    // A click on the padding of the box is a click on the field: the input takes the focus the
    // body would otherwise get, and the list opens.
    const handleBoxPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
        if (disabled || !(event.target instanceof Element) || event.target.closest('button, input')) return;

        event.preventDefault();
        focusInput();
        setOpen(true);
    };

    return (
        <Combobox.Root
            open={open}
            onOpenChange={handleOpenChange}
            value={text}
            onChange={handleTextChange}
            selection={NO_SELECTION}
            onSelectionChange={handlePick}
            active={highlighted ?? null}
            setActive={setActiveOption}
            disabled={disabled}
        >
            <Combobox.Content data-component={PRINCIPAL_TAG_SELECTOR_NAME} className={className}>
                {/* ? The control is the whole box, tags included: the list opens under it, as wide as it. */}
                <Combobox.Control onPointerDown={handleBoxPointerDown} className={BOX_CLASS_NAME}>
                    {tags.map((option, index) => (
                        <PrincipalTag
                            key={option.id}
                            option={option}
                            disabled={disabled}
                            removeRef={(node) => {
                                removeRefs.current[index] = node;
                            }}
                            onRemove={() => {
                                remove(option.id);
                                focusInput();
                            }}
                            onKeyDown={(event) => handleTagKeyDown(index, option.id, event)}
                        />
                    ))}

                    <Combobox.Search className={SEARCH_CLASS_NAME}>
                        <PrincipalTagInput
                            inputRef={composedInputRef}
                            text={text}
                            label={ariaLabel}
                            required={ariaRequired}
                            describedBy={ariaDescribedBy}
                            placeholder={placeholder}
                            onOpen={() => setOpen(true)}
                            onEnter={handleEnter}
                            onBackspace={handleBackspace}
                            onArrowLeft={() => focusTag(tags.length - 1)}
                        />
                    </Combobox.Search>
                </Combobox.Control>

                <div aria-live="polite" className="sr-only">
                    <span key={announcement.key}>{announcement.text}</span>
                </div>

                <Combobox.Portal>
                    <Combobox.Popup>
                        <PrincipalOptionsContent
                            label={ariaLabel}
                            emptyLabel={emptyLabel}
                            hasOptions={offeredOptions.length > 0}
                            className={listClassName}
                        >
                            {offeredOptions.map((option) => (
                                <Listbox.Item
                                    key={option.id}
                                    value={option.id}
                                    disabled={option.disabled}
                                    className="data-[active]:bg-surface-neutral-hover"
                                >
                                    <div className="flex w-full items-center">
                                        <PrincipalOptionRow option={option} />
                                    </div>
                                </Listbox.Item>
                            ))}
                        </PrincipalOptionsContent>
                    </Combobox.Popup>
                </Combobox.Portal>
            </Combobox.Content>
        </Combobox.Root>
    );
};

PrincipalTagSelector.displayName = PRINCIPAL_TAG_SELECTOR_NAME;

// *
// * Internal
// *

const DEFAULT_DEBOUNCE_MS = 200;

// The picks are held by the caller and shown as tags; the list itself never has one selected.
const NO_SELECTION: readonly string[] = [];

// The box grows with its tags, which wrap; it keeps the height of a plain field while they fit.
const BOX_CLASS_NAME = cn(
    'h-auto min-h-12 cursor-text flex-wrap gap-x-2 gap-y-1.5 p-1.25',
    'hover:outline-2 hover:outline-bdr-subtle',
);

// The input takes what the tags leave on the line, and wraps to its own once that is too little.
const SEARCH_CLASS_NAME = 'h-auto w-auto min-w-40 flex-1 bg-transparent px-2 py-0 hover:outline-none';

const TAG_CLASS_NAME = 'gap-2 rounded-full border-0 bg-surface-neutral-hover py-0.5 pr-2.5 pl-0.5';

type PrincipalTagProps = {
    option: PrincipalOption;
    disabled: boolean;
    removeRef: Ref<HTMLButtonElement>;
    onRemove: () => void;
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
};

// A picked principal: the avatar, the name, and the cross that takes it back.
function PrincipalTag({ option, disabled, removeRef, onRemove, onKeyDown }: PrincipalTagProps): ReactElement {
    const removeLabel = useI18n('field.principals.remove', option.label);

    return (
        <Tag disabled={disabled} className={TAG_CLASS_NAME}>
            <Avatar size="sm">
                <Avatar.Fallback>{getInitials(option.label)}</Avatar.Fallback>
            </Avatar>
            <Tag.Label className="font-normal">{option.label}</Tag.Label>
            <Tag.Remove
                ref={removeRef}
                tabIndex={-1}
                aria-label={removeLabel}
                className="rounded-full"
                onClick={onRemove}
                onKeyDown={onKeyDown}
            />
        </Tag>
    );
}

type PrincipalTagInputProps = {
    inputRef: Ref<HTMLInputElement>;
    text: string;
    label: string;
    required?: boolean;
    describedBy?: string;
    placeholder?: string;
    onOpen: () => void;
    /** With whether the list is open. */
    onEnter: (isListOpen: boolean) => void;
    onBackspace: () => void;
    /** Answers whether a tag took the focus. */
    onArrowLeft: () => boolean;
};

// The input, with the keys a tag input adds to a combobox's: Enter picks, Backspace on an empty
// input takes the last tag back, ArrowLeft at the start walks into the tags. The rest is the library's.
function PrincipalTagInput({
    inputRef,
    text,
    label,
    required,
    describedBy,
    placeholder,
    onOpen,
    onEnter,
    onBackspace,
    onArrowLeft,
}: PrincipalTagInputProps): ReactElement {
    const { keyHandler, open } = useCombobox();

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
        if (isComposing(event)) return;

        // With a modifier it is a shortcut of the dialog around, which the library lets through.
        const isPlainEnter = event.key === 'Enter' && !event.metaKey && !event.ctrlKey;
        if (isPlainEnter) {
            event.preventDefault();
            onEnter(open);
            return;
        }

        if (event.key === 'Backspace' && text.length === 0 && !event.repeat) {
            onBackspace();
            return;
        }

        const isAtStart = event.currentTarget.selectionStart === 0 && event.currentTarget.selectionEnd === 0;
        if (event.key === 'ArrowLeft' && isAtStart && onArrowLeft()) {
            event.preventDefault();
            return;
        }

        keyHandler(event);
    };

    return (
        <Combobox.Input
            ref={inputRef}
            aria-label={label}
            aria-required={required}
            aria-describedby={describedBy}
            placeholder={placeholder}
            className="bg-transparent"
            onClick={onOpen}
            onKeyDown={handleKeyDown}
        />
    );
}

// Whether the key belongs to an IME composition. React keeps the flag on `nativeEvent`, Preact on
// the event itself; 229 is the key code every browser reports for a composing key.
function isComposing(event: {
    isComposing?: boolean;
    keyCode?: number;
    nativeEvent?: { isComposing?: boolean; keyCode?: number };
}): boolean {
    const native = event.nativeEvent ?? event;
    return native.isComposing === true || native.keyCode === 229;
}
