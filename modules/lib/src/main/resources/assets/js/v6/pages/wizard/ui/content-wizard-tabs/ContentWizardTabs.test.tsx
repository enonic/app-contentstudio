import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContentWizardTabs } from './ContentWizardTabs';

vi.unmock('@enonic/ui');
vi.mock('../../../../shared/lib/hooks/useI18n', () => ({ useI18n: () => 'Page' }));
vi.mock('../../model/wizardContent.store', async () => {
    const { atom } = await import('nanostores');
    return {
        $isContentFormExpanded: atom(true),
        $contentTypeDisplayName: atom('Article'),
        $displayName: atom('Example'),
        $hasPage: atom(true),
        $mixinsTabs: atom([{ name: 'app:seo', title: 'SEO' }]),
        toggleContentFormExpanded: vi.fn(),
    };
});
vi.mock('../../model/wizardValidation.store', async () => {
    const { atom } = await import('nanostores');
    return { $invalidTabs: atom(new Set()), $validationVisibility: atom('none') };
});
vi.mock('./ContentForm', () => ({ ContentForm: () => <div>Content fields</div> }));
vi.mock('./MixinView', () => ({ MixinView: () => <div>Mixin fields</div> }));
vi.mock('./ToggleFormButton', () => ({ ToggleFormButton: () => null }));
vi.mock('./CollapsedFormPanel', () => ({ CollapsedFormPanel: () => null }));
vi.mock('./page-components/PageComponentsView', () => ({ PageComponentsView: () => <div>Page fields</div> }));

describe('ContentWizardTabs headings', () => {
    afterEach(cleanup);

    it('exposes only the active step title as a level-two heading', async () => {
        render(<ContentWizardTabs />);
        expect(screen.getByRole('heading', { name: 'Article', level: 2 })).toBeTruthy();
        expect(screen.getAllByRole('heading')).toHaveLength(1);

        fireEvent.click(screen.getByRole('tab', { name: 'Page' }));
        expect(await screen.findByRole('heading', { name: 'Page', level: 2 })).toBeTruthy();
        expect(screen.getAllByRole('heading')).toHaveLength(1);

        fireEvent.click(screen.getByRole('tab', { name: 'SEO' }));
        expect(await screen.findByRole('heading', { name: 'SEO', level: 2 })).toBeTruthy();
        expect(screen.getAllByRole('heading')).toHaveLength(1);
    });
});
