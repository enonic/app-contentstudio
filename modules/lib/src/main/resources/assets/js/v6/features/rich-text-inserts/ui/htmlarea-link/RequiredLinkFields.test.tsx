import { IdProvider } from '@enonic/ui';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPhrases } from '../../../../shared/i18n';
import { AnchorTabPanel } from './AnchorTabPanel';
import { ContentTabPanel } from './ContentTabPanel';

vi.unmock('@enonic/ui');

const dialog = vi.hoisted(() => ({
    state: {
        anchorValue: '',
        anchors: ['section'],
        selectedContentId: 'content-id',
        selectedContent: { getType: () => ({ isDescendantOfMedia: () => false }) },
        queryParams: [
            { key: '', value: '' },
            { key: 'page', value: '2' },
        ],
    },
    validationErrors: {},
    setAnchorValue: vi.fn(),
}));

vi.mock('./HtmlAreaLinkDialogContext', () => ({ useHtmlAreaLinkDialogContext: () => dialog }));
vi.mock('../../../shared/selectors/content', () => ({ ContentSelector: () => null }));
vi.mock('../../../../entities/content', () => ({ fetchNearestSite: vi.fn() }));
vi.mock('../../../../entities/content/lib/useUploadMedia', () => ({
    useUploadMedia: () => ({ handleInputChange: vi.fn() }),
}));

beforeEach(() => {
    dialog.state.anchorValue = '';
    setPhrases({
        'dialog.link.tabname.anchor': 'Anchor',
        'dialog.link.parameters.name': 'Name',
        'dialog.link.parameters.value': 'Value',
    });
});

afterEach(() => {
    cleanup();
    setPhrases({});
});

describe('required link fields', () => {
    it('keeps the anchor selector named after its label before and after selection', () => {
        const { rerender } = render(<AnchorTabPanel />, {
            wrapper: ({ children }) => <IdProvider prefix="HtmlAreaLinkDialog">{children}</IdProvider>,
        });

        const trigger = screen.getByRole('combobox', { name: 'Anchor' });
        expect(trigger.getAttribute('aria-required')).toBe('true');
        const label = document.getElementById(trigger.getAttribute('aria-labelledby'));
        const indicator = label?.querySelector('[data-component="RequiredFieldIndicator"]');
        expect(indicator?.textContent).toBe(' (Required)');
        expect(indicator?.getAttribute('aria-hidden')).toBe('true');

        dialog.state.anchorValue = 'section';
        rerender(<AnchorTabPanel />);
        expect(screen.getByRole('combobox', { name: 'Anchor' })).toBe(trigger);
        expect(trigger.textContent).toContain('section');
    });

    it('marks every parameter name as required and keeps parameter values optional', () => {
        render(<ContentTabPanel />);

        const names = screen.getAllByRole('textbox', { name: 'Name' });
        const values = screen.getAllByRole('textbox', { name: 'Value' });
        expect(names).toHaveLength(2);
        expect(values).toHaveLength(2);
        for (const name of names) {
            expect(name.getAttribute('aria-required')).toBe('true');
            const label = (name as HTMLInputElement).labels[0];
            expect(label.querySelector('[data-component="RequiredFieldIndicator"]')?.textContent).toBe(' (Required)');
        }
        for (const value of values) {
            expect(value.hasAttribute('aria-required')).toBe(false);
            expect(
                (value as HTMLInputElement).labels[0].querySelector('[data-component="RequiredFieldIndicator"]'),
            ).toBeNull();
        }
    });
});
