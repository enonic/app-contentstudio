import { createInputTypeRegistry, FormRenderer, type InputTypeDefinition } from '@enonic/input-types';
import { PropertyTree } from '@enonic/input-types/data';
import { Form, Input, InputTypeName, Occurrences } from '@enonic/input-types/schema';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContentSelectorDescriptor } from './input-types/content-selector/ContentSelectorDescriptor';
import { ContentSelectorInput } from './input-types/content-selector/ContentSelectorInput';
import { ContentTypeFilterDescriptor } from './input-types/content-type-filter/ContentTypeFilterDescriptor';
import { ContentTypeFilterInput } from './input-types/content-type-filter/ContentTypeFilterInput';
import { CustomSelectorDescriptor } from './input-types/custom-selector/CustomSelectorDescriptor';
import { CustomSelectorInput } from './input-types/custom-selector/CustomSelectorInput';
import { ImageSelectorDescriptor } from './input-types/image-selector/ImageSelectorDescriptor';
import { ImageSelectorInput } from './input-types/image-selector/ImageSelectorInput';
import { MediaSelectorDescriptor } from './input-types/media-selector/MediaSelectorDescriptor';
import { MediaSelectorInput } from './input-types/media-selector/MediaSelectorInput';

vi.unmock('@enonic/ui');
vi.mock('./FormScopeContext', () => ({
    useFormScope: () => ({ project: { getName: () => 'project' } }),
    useFormScopeRequirement: () => ({ enabled: true }),
}));
vi.mock('../../../entities/project', () => ({ useProjectLanguage: () => undefined }));
vi.mock('../../../entities/schema', () => ({ useAcceptMimeTypes: () => undefined }));
vi.mock('./input-types/hooks', () => ({
    useFormApplicationKey: () => undefined,
    useSelectorInputHasError: () => false,
    useSelectorInput: () => ({ selection: [], handleSelectionChange: vi.fn(), selectionMode: 'single' }),
}));
vi.mock('../selectors/shared/combobox/ContentRow', () => ({ ContentRow: () => null }));
vi.mock('../selectors/shared/selection', () => ({ SelectorSelection: () => null, SelectorSelectionItem: () => null }));
vi.mock('../selectors/content/selection', () => ({ ContentSelection: () => null, ContentNotAvailable: () => null }));
vi.mock('../selectors/shared/upload', () => ({
    SelectorUploadButton: () => null,
    useSelectorUpload: () => ({ canUpload: false, dragProps: {} }),
}));
vi.mock('./input-types/content-selector/ContentSelectorInputAddButton', () => ({
    ContentSelectorInputAddButton: () => null,
}));
vi.mock('../selectors/content/combobox/ContentComboboxList', () => ({ ContentComboboxList: () => null }));
vi.mock('../selectors/content/combobox/useContentComboboxController', () => ({
    useContentComboboxController: () => ({
        inputRef: { current: null },
        open: false,
        inputValue: '',
        displayItems: [],
        setInputValue: vi.fn(),
        handleOpenChange: vi.fn(),
    }),
}));
vi.mock('./input-types/custom-selector/useCustomSelector', () => ({
    useCustomSelector: () => ({
        allItems: [],
        filteredItems: [],
        resolvedIds: new Set(),
        preLoad: vi.fn(),
        load: vi.fn(),
        onSelectionChange: vi.fn(),
    }),
}));
vi.mock('./input-types/content-type-filter/useContentTypeFilter', () => ({
    useContentTypeFilter: () => ({
        allContentTypes: [],
        filteredContentTypes: [],
        onSelectionChange: vi.fn(),
    }),
}));

const definitions: InputTypeDefinition[] = [
    { mode: 'internal', descriptor: ContentSelectorDescriptor, component: ContentSelectorInput },
    { mode: 'internal', descriptor: ImageSelectorDescriptor, component: ImageSelectorInput },
    { mode: 'internal', descriptor: MediaSelectorDescriptor, component: MediaSelectorInput },
    { mode: 'internal', descriptor: CustomSelectorDescriptor, component: CustomSelectorInput },
    { mode: 'internal', descriptor: ContentTypeFilterDescriptor, component: ContentTypeFilterInput },
];

function input(type: string, name: string, label: string): Input {
    return Input.create()
        .setName(name)
        .setLabel(label)
        .setHelpText('Choose an item')
        .setInputType(new InputTypeName(type))
        .setOccurrences(Occurrences.minmax(0, 1))
        .build();
}

function renderInputs(definition: InputTypeDefinition, inputs: Input[]) {
    const registry = createInputTypeRegistry();
    registry.registerType(definition);
    const propertySet = new PropertyTree().getRoot();
    return {
        registry,
        propertySet,
        ...render(<FormRenderer form={new Form(inputs)} propertySet={propertySet} registry={registry} />),
    };
}

describe.each(definitions)('$descriptor.name field labels', (definition) => {
    afterEach(cleanup);

    it('names selectors from their own visible labels, excluding help text', () => {
        renderInputs(definition, [
            input(definition.descriptor.name, 'featured', 'Featured image'),
            input(definition.descriptor.name, 'author', 'Author'),
        ]);

        ['Featured image', 'Author'].forEach((name) => {
            const selector = screen.getByRole('combobox', { name });
            expect(selector.getAttribute('aria-label')).toBe(name);
        });
    });

    it('falls back to the schema name when there is no visible label', () => {
        renderInputs(definition, [input(definition.descriptor.name, 'featured', '')]);

        const selector = screen.getByRole('combobox', { name: 'featured' });
        expect(selector.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('updates the accessible name when the field label changes', () => {
        const { rerender, registry, propertySet } = renderInputs(definition, [
            input(definition.descriptor.name, 'featured', 'Featured image'),
        ]);
        expect(screen.getByRole('combobox', { name: 'Featured image' })).toBeTruthy();

        rerender(
            <FormRenderer
                form={new Form([input(definition.descriptor.name, 'featured', 'Primary image')])}
                propertySet={propertySet}
                registry={registry}
            />,
        );

        expect(screen.getByRole('combobox', { name: 'Primary image' })).toBeTruthy();
        expect(screen.queryByRole('combobox', { name: 'Featured image' })).toBeNull();
    });
});
