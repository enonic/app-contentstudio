import { FormRenderer, InputTypeRegistry, registerBuiltInTypes } from '@enonic/input-types';
import { PropertyTree } from '@enonic/input-types/data';
import { Form, Input as SchemaInput, InputTypeName, Occurrences } from '@enonic/input-types/schema';
import { Input } from '@enonic/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setPhrases } from '../../../shared/i18n';
import { FormI18nProvider } from '../../../shared/ui/providers/FormI18nProvider';

vi.unmock('@enonic/ui');

beforeEach(() => {
    setPhrases({
        'enonic.ui.requiredFieldIndicator.hint': 'Required',
        'enonic.inputTypes.set.required': 'Required',
    });
});

afterEach(() => {
    cleanup();
    setPhrases({});
});

it('keeps required dialog hints decorative and leaves Escape available to the parent', async () => {
    const onKeyDown = vi.fn();
    render(
        <div onKeyDown={onKeyDown}>
            <FormI18nProvider>
                <Input label="Title" aria-required={true} />
                <Input label="Description" />
            </FormI18nProvider>
        </div>,
    );
    const input = screen.getByRole('textbox', { name: 'Title' });
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(screen.getByRole('textbox', { name: 'Description' }).hasAttribute('aria-required')).toBe(false);
    const marker = document.querySelector('[data-component="RequiredFieldIndicator"]');
    expect(marker?.textContent).toBe('*Required');
    expect(marker?.getAttribute('aria-hidden')).toBe('true');
    expect(marker?.hasAttribute('tabindex')).toBe(false);
    expect(screen.queryByRole('img', { name: 'Required field' })).toBeNull();

    await act(async () => input.focus());
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onKeyDown).toHaveBeenCalledOnce();
    expect(onKeyDown.mock.calls[0][0].defaultPrevented).toBe(false);
    expect(document.querySelector('[data-component="Tooltip.Content"]')).toBeNull();
    expect(document.activeElement).toBe(input);
});

it('translates the shared focus hint through the form provider', () => {
    setPhrases({ 'enonic.ui.requiredFieldIndicator.hint': 'Påkrevd' });
    render(
        <FormI18nProvider>
            <Input label="Title" aria-required={true} />
        </FormI18nProvider>,
    );
    expect(document.querySelector('[data-component="RequiredFieldIndicator"]')?.textContent).toBe('*Påkrevd');
});

it('exposes schema required state on actual controls and omits markers from optional fields', () => {
    const registry = new InputTypeRegistry();
    registerBuiltInTypes(registry);
    const makeInput = (name: string, type: string, minimum: number) =>
        SchemaInput.create()
            .setName(name)
            .setLabel(name)
            .setInputType(new InputTypeName(type))
            .setOccurrences(Occurrences.minmax(minimum, 1))
            .setInputTypeConfig({})
            .build();
    const form = new Form([
        makeInput('Title', 'TextLine', 1),
        makeInput('Body', 'TextArea', 1),
        makeInput('Summary', 'TextLine', 0),
    ]);
    render(
        <FormI18nProvider>
            <FormRenderer form={form} propertySet={new PropertyTree().getRoot()} registry={registry} />
        </FormI18nProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' }).getAttribute('aria-required')).toBe('true');
    expect(screen.getByRole('textbox', { name: 'Body' }).getAttribute('aria-required')).toBe('true');
    expect(screen.getByRole('textbox', { name: 'Summary' }).hasAttribute('aria-required')).toBe(false);
    const markers = document.querySelectorAll('[data-component="RequiredFieldIndicator"]');
    expect(markers).toHaveLength(2);
    for (const marker of markers) {
        expect(marker.getAttribute('aria-hidden')).toBe('true');
        expect(marker.hasAttribute('tabindex')).toBe(false);
    }
    expect(document.querySelector('[data-component="RequiredFieldsLegend"]')).toBeNull();
});
