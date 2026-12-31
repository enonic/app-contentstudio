import { ValueTypes } from '@enonic/input-types/data';
import { Input, Occurrences } from '@enonic/input-types/schema';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scope = vi.hoisted(() => ({ enabled: true }));

vi.unmock('@enonic/ui');
vi.mock('../../../../shared/lib/hooks/useI18n', () => ({ useI18n: (key: string) => key }));
vi.mock('../FormScopeContext', () => ({ useFormScopeRequirement: () => scope }));
vi.mock('./hooks', () => ({ useSelectorInputHasError: () => false }));
vi.mock('./custom-selector/useCustomSelector', () => ({
    useCustomSelector: () => ({
        allItems: [
            { id: 'first', displayName: 'First' },
            { id: 'second', displayName: 'Second' },
        ],
        filteredItems: [],
        isLoading: false,
        resolvedIds: new Set(['first', 'second']),
        hasError: false,
        hasMore: false,
        preLoad: vi.fn(),
        load: vi.fn(),
        onSelectionChange: vi.fn(),
    }),
}));
vi.mock('./content-type-filter/useContentTypeFilter', () => ({
    useContentTypeFilter: () => ({
        requiresContent: false,
        allContentTypes: [
            { name: 'first', title: 'First' },
            { name: 'second', title: 'Second' },
        ],
        filteredContentTypes: [],
        isLoading: false,
        hasError: false,
        onSelectionChange: vi.fn(),
    }),
}));
vi.mock('./custom-selector/CustomSelectorItemView', () => ({
    CustomSelectorItemView: ({ item }: { item: { displayName: string } }) => <span>{item.displayName}</span>,
}));
vi.mock('./content-type-filter/ContentTypeFilterItemView', () => ({
    ContentTypeFilterItemView: ({ contentType }: { contentType: { title: string } }) => (
        <span>{contentType.title}</span>
    ),
}));
vi.mock('../../selectors/content/selection', () => ({ ContentNotAvailable: () => null }));

import { ContentTypeFilterInput } from './content-type-filter/ContentTypeFilterInput';
import { CustomSelectorInput } from './custom-selector/CustomSelectorInput';

type SelectorKind = 'custom' | 'content-type';

function selector(
    kind: SelectorKind,
    {
        count = 2,
        enabled = true,
        onRemove = vi.fn(),
    }: { count?: number; enabled?: boolean; onRemove?: (index: number) => void } = {},
) {
    const ids = ['first', 'second'].slice(0, count);
    const props = {
        enabled,
        values: ids.map((value) => ValueTypes.STRING.newValue(value)),
        occurrenceIds: ids,
        onRemove,
        onAdd: vi.fn(),
        onMove: vi.fn(),
        onChange: vi.fn(),
        occurrences: Occurrences.minmax(0, count),
        errors: [],
        input: Input.create().setName('selection').setLabel('Selection').build(),
    };
    return kind === 'custom' ? (
        <CustomSelectorInput {...props} config={{ galleryMode: false, params: [] }} />
    ) : (
        <ContentTypeFilterInput {...props} config={{ context: false }} />
    );
}

function removeButtons(): HTMLButtonElement[] {
    return screen.getAllByRole('button', { name: 'action.remove' }) as HTMLButtonElement[];
}

beforeEach(() => {
    scope.enabled = true;
});
afterEach(cleanup);

describe.each<SelectorKind>(['custom', 'content-type'])('%s selector disabled state', (kind) => {
    it.each([1, 2])('keeps Remove enabled for %i selected item(s) in an editable input', (count) => {
        const onRemove = vi.fn();
        render(selector(kind, { count, onRemove }));
        const buttons = removeButtons();
        expect(buttons).toHaveLength(count);
        for (const button of buttons) {
            expect(button.disabled).toBe(false);
            expect(button.closest('[aria-disabled="true"]')).toBeNull();
        }
        buttons[count - 1].click();
        expect(onRemove).toHaveBeenCalledExactlyOnceWith(count - 1);
    });

    it.each([1, 2])('disables Remove for %i selected item(s) in a disabled input', (count) => {
        const onRemove = vi.fn();
        render(selector(kind, { count, enabled: false, onRemove }));
        const buttons = removeButtons();
        expect(buttons).toHaveLength(count);
        for (const button of buttons) {
            expect(button.disabled).toBe(true);
            button.click();
        }
        expect(onRemove).not.toHaveBeenCalled();
    });

    it('disables Remove when the required form scope is unavailable', () => {
        scope.enabled = false;
        const onRemove = vi.fn();
        render(selector(kind, { onRemove }));
        for (const button of removeButtons()) {
            expect(button.disabled).toBe(true);
            button.click();
        }
        expect(onRemove).not.toHaveBeenCalled();
    });

    it('updates Remove availability when the input is enabled and disabled', () => {
        const onRemove = vi.fn();
        const { rerender } = render(selector(kind, { enabled: false, onRemove }));
        expect(removeButtons()[0].disabled).toBe(true);

        rerender(selector(kind, { enabled: true, onRemove }));
        expect(removeButtons()[0].disabled).toBe(false);
        removeButtons()[0].click();
        expect(onRemove).toHaveBeenCalledExactlyOnceWith(0);

        rerender(selector(kind, { enabled: false, onRemove }));
        expect(removeButtons()[0].disabled).toBe(true);
        removeButtons()[0].click();
        expect(onRemove).toHaveBeenCalledOnce();
    });
});
