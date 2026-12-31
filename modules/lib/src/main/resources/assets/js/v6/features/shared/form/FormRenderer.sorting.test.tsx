import { InputTypeRegistry, InputTypeRegistryProvider, registerBuiltInTypes } from '@enonic/input-types';
import { PropertyTree } from '@enonic/input-types/data';
import { Form, FormItemSet, FormOptionSet, FormOptionSetOption, Input, Occurrences } from '@enonic/input-types/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.unmock('@enonic/ui');
vi.mock('../../../shared/notifications', () => ({ notifyWarning: vi.fn() }));
vi.mock('../../../shared/ui/providers/FormI18nProvider', () => ({
    FormI18nProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('./FormScopeContext', () => ({
    FormScopeProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
    useFormScope: () => ({ project: null, content: null }),
}));
vi.mock('./input-types/html-area', () => ({
    HtmlAreaProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
    useOptionalHtmlAreaContext: () => ({}),
}));
vi.mock('../hooks/useApplicationKeys', () => ({ useApplicationKeys: () => [] }));
vi.mock('../../../shared/config/config.store', async () => {
    const { map } = await import('nanostores');
    return { $config: map({ assetsUri: '/assets' }) };
});

import { FormRenderer } from './FormRenderer';

afterEach(cleanup);

function renderSet(kind: 'item' | 'option', count: number, enabled = true): void {
    const input = Input.create().setName('name').setLabel('Name').setOccurrences(Occurrences.minmax(1, 1)).build();
    const init = { name: 'entries', label: 'Entries', occurrences: Occurrences.minmax(count, 3) };
    const set =
        kind === 'item'
            ? new FormItemSet({ ...init, items: [input] })
            : new FormOptionSet({
                  ...init,
                  multiselection: Occurrences.minmax(0, 1),
                  options: [
                      new FormOptionSetOption({
                          name: 'details',
                          label: 'Details',
                          defaultOption: true,
                          items: [input],
                      }),
                  ],
              });
    const registry = new InputTypeRegistry();
    registerBuiltInTypes(registry);
    render(
        <InputTypeRegistryProvider registry={registry}>
            <FormRenderer form={new Form([set])} propertySet={new PropertyTree().getRoot()} enabled={enabled} />
        </InputTypeRegistryProvider>,
    );
    const expandAll = screen.queryByRole('button', { name: 'Expand all' });
    if (expandAll) fireEvent.click(expandAll);
}

describe.each(['item', 'option'] as const)('FormRenderer %s set sorting', (kind) => {
    it.each([1, 2])('keeps fields editable inside %i occurrence(s)', (count) => {
        renderSet(kind, count);
        const fields = screen.getAllByRole('textbox') as HTMLInputElement[];
        expect(fields).toHaveLength(count);
        for (const field of fields) {
            expect(field.closest('[aria-disabled="true"]')).toBeNull();
            expect(field.disabled).toBe(false);
            fireEvent.input(field, { target: { value: 'Edited name' } });
            expect(field.value).toBe('Edited name');
        }
    });

    it('preserves disabled fields when the form is disabled', () => {
        renderSet(kind, 1, false);
        expect((screen.getByRole('textbox') as HTMLInputElement).disabled).toBe(true);
    });
});
