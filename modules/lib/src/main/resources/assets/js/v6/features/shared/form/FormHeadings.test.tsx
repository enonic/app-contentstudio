import { ComboBoxDescriptor, ComboBoxInput, createInputTypeRegistry, FormRenderer } from '@enonic/input-types';
import { PropertyTree } from '@enonic/input-types/data';
import {
    FieldSet,
    Form,
    FormItemSet,
    FormOptionSet,
    Input,
    InputTypeName,
    Occurrences,
} from '@enonic/input-types/schema';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.unmock('@enonic/ui');

describe('Toolkit form accessibility patch', () => {
    afterEach(cleanup);

    it('exposes section titles as headings and retains the fieldset legend', () => {
        const form = new Form([
            new FieldSet({ label: 'Details' }),
            new FieldSet(),
            new FormItemSet({ name: 'authors', label: 'Authors', occurrences: Occurrences.minmax(0, 0) }),
            new FormOptionSet({
                name: 'layout',
                label: 'Layout',
                occurrences: Occurrences.minmax(0, 0),
                multiselection: Occurrences.minmax(0, 1),
            }),
        ]);
        render(<FormRenderer form={form} propertySet={new PropertyTree().getRoot()} />);

        const heading = screen.getByRole('heading', { name: 'Details', level: 3 });
        expect(heading.parentElement?.tagName).toBe('LEGEND');
        expect(screen.getByRole('group', { name: 'Details' }).contains(heading)).toBe(true);
        expect(screen.getByRole('heading', { name: 'Authors', level: 3 })).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Layout', level: 3 })).toBeTruthy();
        expect(screen.getAllByRole('heading')).toHaveLength(3);
    });

    it('names built-in comboboxes from the visible label', () => {
        const input = Input.create()
            .setName('category')
            .setLabel('Category')
            .setHelpText('Choose a category')
            .setInputType(new InputTypeName('ComboBox'))
            .setOccurrences(Occurrences.minmax(0, 1))
            .build();
        const registry = createInputTypeRegistry();
        registry.registerType({ mode: 'internal', descriptor: ComboBoxDescriptor, component: ComboBoxInput });
        render(
            <FormRenderer form={new Form([input])} propertySet={new PropertyTree().getRoot()} registry={registry} />,
        );

        const selector = screen.getByRole('combobox', { name: 'Category' });
        expect(document.getElementById(selector.getAttribute('aria-labelledby'))?.textContent).toBe('Category');
    });
});
