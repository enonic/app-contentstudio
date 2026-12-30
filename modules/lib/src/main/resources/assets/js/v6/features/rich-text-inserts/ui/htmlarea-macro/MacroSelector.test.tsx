import { IdProvider } from '@enonic/ui';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { setPhrases } from '../../../../shared/i18n';
import { MacroSelector } from './MacroSelector';

vi.unmock('@enonic/ui');
vi.mock('./HtmlAreaMacroDialogContext', () => ({
    useHtmlAreaMacroDialogContext: () => ({
        state: { macros: [], macrosLoading: false, selectedDescriptor: undefined },
        validationErrors: {},
        selectDescriptor: vi.fn(),
        deselectDescriptor: vi.fn(),
    }),
}));

afterEach(() => {
    cleanup();
    setPhrases({});
});

it('names the required combobox after its visible macro label', () => {
    setPhrases({ 'dialog.macro.formitem.macro': 'Macro' });
    render(
        <IdProvider prefix="HtmlAreaMacroDialog">
            <MacroSelector />
        </IdProvider>,
    );

    const input = screen.getByRole('combobox', { name: 'Macro' });
    const label = screen.getByText('Macro', { selector: 'label' }) as HTMLLabelElement;
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(label.control).toBe(input);
    const indicator = label.querySelector('[data-component="RequiredFieldIndicator"]');
    expect(indicator?.textContent).toBe(' (Required)');
    expect(indicator?.getAttribute('aria-hidden')).toBe('true');
});
