import type { SelfManagedComponentProps } from '@enonic/input-types';
import { ValueTypes } from '@enonic/input-types/data';
import { Input, InputTypeName, Occurrences } from '@enonic/input-types/schema';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ContentTypeFilterConfig } from './content-type-filter/ContentTypeFilterConfig';
import type { CustomSelectorConfig } from './custom-selector/CustomSelectorConfig';
import { ContentTypeFilterInput } from './content-type-filter/ContentTypeFilterInput';
import { CustomSelectorInput } from './custom-selector/CustomSelectorInput';

vi.mock('@enonic/input-types', () => ({ SortableGridList: () => null }));
vi.mock('@enonic/ui', () => {
    const Container = ({ children }) => <div>{children}</div>;
    return {
        Combobox: {
            Root: Container,
            Content: Container,
            Control: Container,
            Search: Container,
            SearchIcon: () => null,
            Input: (props) => <input {...props} />,
            Apply: () => null,
            Toggle: () => null,
            Portal: Container,
            Popup: Container,
        },
    };
});
vi.mock('../FormScopeContext', () => ({ useFormScopeRequirement: () => ({ enabled: true }) }));
vi.mock('./hooks', () => ({ useSelectorInputHasError: () => false }));
vi.mock('../../../../shared/lib/hooks/useI18n', () => ({ useI18n: (key: string) => key }));
vi.mock('./content-type-filter/ContentTypeFilterDescriptor', () => ({ CONTENT_TYPE_FILTER_SCOPE_REQUIREMENT: {} }));
vi.mock('./custom-selector/CustomSelectorDescriptor', () => ({ CUSTOM_SELECTOR_SCOPE_REQUIREMENT: {} }));
vi.mock('./content-type-filter/ContentTypeFilterComboboxList', () => ({ ContentTypeFilterComboboxList: () => null }));
vi.mock('./content-type-filter/ContentTypeFilterSelectionItemView', () => ({
    ContentTypeFilterSelectionItemView: () => null,
}));
vi.mock('./custom-selector/CustomSelectorComboboxList', () => ({ CustomSelectorInputComboboxList: () => null }));
vi.mock('./custom-selector/CustomSelectorSelectionItemView', () => ({ CustomSelectorSelectionItemView: () => null }));
vi.mock('./content-type-filter/useContentTypeFilter', () => ({
    useContentTypeFilter: () => ({
        requiresContent: false,
        allContentTypes: [],
        filteredContentTypes: [],
        isLoading: false,
        hasError: false,
        onSelectionChange: vi.fn(),
    }),
}));
vi.mock('./custom-selector/useCustomSelector', () => ({
    useCustomSelector: () => ({
        allItems: [],
        filteredItems: [],
        resolvedIds: new Set(),
        isLoading: false,
        hasError: false,
        hasMore: false,
        preLoad: vi.fn(),
        load: vi.fn(),
        onSelectionChange: vi.fn(),
    }),
}));

afterEach(cleanup);

describe.each([
    ['ContentTypeFilter', ContentTypeFilterInput],
    ['CustomSelector', CustomSelectorInput],
] as const)('%s required selections', (name, Selector) => {
    it('updates the draft required state when selections reach or fall below the minimum', () => {
        const input = Input.create()
            .setName('related')
            .setLabel('Related')
            .setInputType(new InputTypeName(name))
            .setOccurrences(Occurrences.minmax(2, 3))
            .build();
        const props = {
            input,
            occurrences: input.getOccurrences(),
            occurrenceIds: [],
            config: { context: false },
            values: [],
            onChange: vi.fn(),
            onAdd: vi.fn(),
            onRemove: vi.fn(),
            onMove: vi.fn(),
            enabled: true,
            errors: [],
        } as SelfManagedComponentProps<ContentTypeFilterConfig & CustomSelectorConfig>;
        const first = ValueTypes.STRING.newValue('first');
        const second = ValueTypes.STRING.newValue('second');
        const { rerender } = render(<Selector {...props} />);
        const draft = screen.getByRole('textbox', { name: 'Related' });
        expect(draft.getAttribute('aria-required')).toBe('true');
        expect(draft.getAttribute('data-mobile-focus-target')).toBe('true');

        rerender(<Selector {...props} values={[first]} />);
        expect(draft.getAttribute('aria-required')).toBe('true');

        rerender(<Selector {...props} values={[first, second]} />);
        expect(draft.hasAttribute('aria-required')).toBe(false);

        rerender(<Selector {...props} values={[first]} />);
        expect(draft.getAttribute('aria-required')).toBe('true');

        rerender(<Selector {...props} occurrences={Occurrences.minmax(0, 3)} />);
        expect(draft.hasAttribute('aria-required')).toBe(false);
    });
});
