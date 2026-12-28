import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { offeredPrincipalOptions, PrincipalTagSelector } from './PrincipalTagSelector';
import type { PrincipalOption } from './principal.types';

vi.unmock('@enonic/ui');

const OPTIONS: PrincipalOption[] = [
    { id: 'user:system:ann', label: 'Ann Lee', description: 'ann@example.com' },
    { id: 'user:system:bob', label: 'Bob Ray', description: 'bob@example.com' },
    { id: 'user:system:cat', label: 'Cat Poe', description: 'cat@example.com' },
];

type HarnessProps = {
    initial?: string[];
    options?: PrincipalOption[];
    optionsQuery?: string;
    ariaRequired?: boolean;
    ariaDescribedBy?: string;
    onSearchChange?: (value: string) => void;
};

// Holds the selection, as the dialog's store does.
const Harness = ({
    initial = [],
    options = OPTIONS,
    optionsQuery,
    ariaRequired,
    ariaDescribedBy,
    onSearchChange,
}: HarnessProps): ReactElement => {
    const [selection, setSelection] = useState<readonly string[]>(initial);

    return (
        <>
            <PrincipalTagSelector
                ariaLabel="Assignees"
                ariaRequired={ariaRequired}
                ariaDescribedBy={ariaDescribedBy}
                placeholder="Add person"
                options={options}
                optionsQuery={optionsQuery}
                selection={selection}
                onSelectionChange={setSelection}
                onSearchChange={onSearchChange}
                debounceMs={0}
            />
            <output data-testid="selection">{selection.join(',')}</output>
        </>
    );
};

const getInput = (): HTMLInputElement => screen.getByRole('combobox');
const getSelection = (): string => screen.getByTestId('selection').textContent ?? '';
const queryOptionTexts = (): string[] => screen.queryAllByRole('option').map((option) => option.textContent ?? '');
const queryTags = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[data-component="Tag"]'));

describe('offeredPrincipalOptions', () => {
    it('should leave out the options that are picked already', () => {
        const offered = offeredPrincipalOptions(OPTIONS, ['user:system:bob']);

        expect(offered.map((option) => option.id)).toEqual(['user:system:ann', 'user:system:cat']);
    });

    it('should offer everything while nothing is picked', () => {
        expect(offeredPrincipalOptions(OPTIONS, [])).toEqual(OPTIONS);
    });
});

describe('PrincipalTagSelector', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('should show the placeholder, with and without principals picked', () => {
        const { unmount } = render(<Harness />);
        expect(getInput().placeholder).toBe('Add person');
        unmount();

        render(<Harness initial={['user:system:ann']} />);
        expect(getInput().placeholder).toBe('Add person');
    });

    it('should tell that it is required and what describes it, only when given', () => {
        const { unmount } = render(<Harness />);
        expect(getInput().hasAttribute('aria-required')).toBe(false);
        expect(getInput().hasAttribute('aria-describedby')).toBe(false);
        unmount();

        render(<Harness ariaRequired ariaDescribedBy="help" />);
        expect(getInput().getAttribute('aria-required')).toBe('true');
        expect(getInput().getAttribute('aria-describedby')).toBe('help');
    });

    it('should not open the list on focus', () => {
        render(<Harness />);

        getInput().focus();

        expect(getInput().getAttribute('aria-expanded')).toBe('false');
        expect(screen.queryAllByRole('option')).toHaveLength(0);
    });

    it('should open the list on a click, and offer every option', () => {
        render(<Harness />);

        fireEvent.click(getInput());

        expect(screen.queryAllByRole('option')).toHaveLength(3);
    });

    it('should show the picked principals as tags, and not offer them', () => {
        render(<Harness initial={['user:system:bob']} />);

        fireEvent.click(getInput());

        expect(queryTags().map((tag) => tag.textContent)).toEqual([expect.stringContaining('Bob Ray')]);
        expect(queryOptionTexts().join(' ')).not.toContain('Bob Ray');
        expect(screen.queryAllByRole('option')).toHaveLength(2);
    });

    it('should pick the highlighted option on Enter, at once, and keep the list open', () => {
        render(<Harness />);
        fireEvent.click(getInput());

        fireEvent.keyDown(getInput(), { key: 'Enter' });

        expect(getSelection()).toBe('user:system:ann');
        expect(queryTags()).toHaveLength(1);
        expect(screen.queryAllByRole('option')).toHaveLength(2);
    });

    it('should pick nothing on Enter while the options answer another search', () => {
        render(<Harness optionsQuery="" />);

        fireEvent.input(getInput(), { target: { value: 'bo' } });
        fireEvent.keyDown(getInput(), { key: 'Enter' });

        expect(getSelection()).toBe('');
    });

    it('should pick on Enter once the options answer what is typed', () => {
        render(<Harness optionsQuery="bo" />);

        fireEvent.input(getInput(), { target: { value: 'bo' } });
        fireEvent.keyDown(getInput(), { key: 'Enter' });

        expect(getSelection()).toBe('user:system:ann');
    });

    it('should select the matching assignee after its search results replace the initial options', () => {
        const { rerender } = render(<Harness optionsQuery="" />);
        fireEvent.input(getInput(), { target: { value: 'Bob Ray' } });
        fireEvent.keyDown(getInput(), { key: 'Enter' });
        expect(getSelection()).toBe('');

        rerender(<Harness optionsQuery="Bob Ray" options={[OPTIONS[1]]} />);
        fireEvent.keyDown(getInput(), { key: 'Enter' });

        expect(getSelection()).toBe('user:system:bob');
        expect(queryTags().map((tag) => tag.textContent)).toEqual([expect.stringContaining('Bob Ray')]);
        expect(getInput().value).toBe('');
    });

    it('should pick a clicked option, and keep the list open and the focus in the input', () => {
        render(<Harness />);
        fireEvent.click(getInput());

        fireEvent.click(screen.getAllByRole('option')[1]);

        expect(getSelection()).toBe('user:system:bob');
        expect(screen.queryAllByRole('option')).toHaveLength(2);
        expect(document.activeElement).toBe(getInput());
    });

    it('should only open the list on Enter while it is closed', () => {
        render(<Harness />);
        getInput().focus();

        fireEvent.keyDown(getInput(), { key: 'Enter' });

        expect(getSelection()).toBe('');
        expect(screen.queryAllByRole('option')).toHaveLength(3);
    });

    it('should take the last tag back on Backspace in an empty input', () => {
        render(<Harness initial={['user:system:ann', 'user:system:bob']} />);

        fireEvent.keyDown(getInput(), { key: 'Backspace' });

        expect(getSelection()).toBe('user:system:ann');
    });

    it('should take a tag back with its cross, and offer its principal again', () => {
        render(<Harness initial={['user:system:ann', 'user:system:bob']} />);

        fireEvent.click(screen.getAllByRole('button')[0]);
        fireEvent.click(getInput());

        expect(getSelection()).toBe('user:system:bob');
        expect(screen.queryAllByRole('option')).toHaveLength(2);
    });

    it('should walk into the tags with the left arrow, and take one back with Delete', () => {
        render(<Harness initial={['user:system:ann', 'user:system:bob']} />);
        const [annCross, bobCross] = screen.getAllByRole('button');
        getInput().focus();

        fireEvent.keyDown(getInput(), { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(bobCross);

        fireEvent.keyDown(bobCross, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(annCross);

        fireEvent.keyDown(annCross, { key: 'Delete' });
        expect(getSelection()).toBe('user:system:bob');
        expect(document.activeElement).toBe(getInput());
    });

    it('should search for what is typed, and again with nothing once a pick clears the input', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness onSearchChange={onSearchChange} />);

        fireEvent.input(getInput(), { target: { value: 'an' } });
        await vi.runAllTimersAsync();
        expect(onSearchChange).toHaveBeenLastCalledWith('an');

        fireEvent.keyDown(getInput(), { key: 'Enter' });
        await vi.runAllTimersAsync();
        expect(getInput().value).toBe('');
        expect(onSearchChange).toHaveBeenLastCalledWith('');
    });

    it('should search on opening when it is not told what the options answer', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness onSearchChange={onSearchChange} />);

        fireEvent.click(getInput());
        await vi.runAllTimersAsync();
        expect(onSearchChange).toHaveBeenCalledExactlyOnceWith('');
    });

    it('should not search on opening when the options answer the text already', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness optionsQuery="" onSearchChange={onSearchChange} />);

        fireEvent.click(getInput());
        await vi.runAllTimersAsync();
        expect(onSearchChange).not.toHaveBeenCalled();
    });

    it('should search on opening when the options answer another text', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness optionsQuery="bo" onSearchChange={onSearchChange} />);

        fireEvent.click(getInput());
        await vi.runAllTimersAsync();
        expect(onSearchChange).toHaveBeenCalledExactlyOnceWith('');
    });

    it('should search for a text typed and taken back, whatever the options answer', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness optionsQuery="" onSearchChange={onSearchChange} />);

        fireEvent.input(getInput(), { target: { value: 'an' } });
        await vi.runAllTimersAsync();
        fireEvent.input(getInput(), { target: { value: '' } });
        await vi.runAllTimersAsync();

        expect(onSearchChange.mock.calls).toEqual([['an'], ['']]);
    });

    it('should search on opening once it has searched, whatever the options answer', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness optionsQuery="" onSearchChange={onSearchChange} />);

        fireEvent.input(getInput(), { target: { value: 'an' } });
        await vi.runAllTimersAsync();
        fireEvent.input(getInput(), { target: { value: '' } });
        fireEvent.keyDown(getInput(), { key: 'Escape' });
        await vi.runAllTimersAsync();
        expect(onSearchChange.mock.calls).toEqual([['an']]);

        fireEvent.click(getInput());
        await vi.runAllTimersAsync();
        expect(onSearchChange.mock.calls).toEqual([['an'], ['']]);
    });

    it('should search on opening again when the list closed before the search ran', async () => {
        vi.useFakeTimers();
        const onSearchChange = vi.fn();
        render(<Harness onSearchChange={onSearchChange} />);

        fireEvent.input(getInput(), { target: { value: 'an' } });
        fireEvent.keyDown(getInput(), { key: 'Escape' });
        await vi.runAllTimersAsync();
        expect(onSearchChange).not.toHaveBeenCalled();

        fireEvent.click(getInput());
        await vi.runAllTimersAsync();
        expect(onSearchChange).toHaveBeenLastCalledWith('an');
    });
});
