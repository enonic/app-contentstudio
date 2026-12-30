import { IdProvider } from '@enonic/ui';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setPhrases } from '../../../../shared/i18n';
import { HtmlAreaImageDialogContent } from './HtmlAreaImageDialogContent';
import { ImageAccessibilityField } from './ImageAccessibilityField';

vi.unmock('@enonic/ui');

const dialog = vi.hoisted(() => ({
    state: {
        selectedImageId: undefined,
        selectedImageContent: undefined,
        project: { getName: () => 'test' },
        accessibility: 'informative',
        altText: '',
        showValidation: false,
    },
    validationErrors: {},
    selectImageById: vi.fn(),
    deselectImage: vi.fn(),
    setCaption: vi.fn(),
    setAccessibility: vi.fn(),
    setAltText: vi.fn(),
}));

vi.mock('./HtmlAreaImageDialogContext', () => ({ useHtmlAreaImageDialogContext: () => dialog }));
vi.mock('./ImageUploadZone', () => ({ ImageUploadZone: () => null }));
vi.mock('./ImageToolbar', () => ({ ImageToolbar: () => null }));
vi.mock('./ImagePreview', () => ({ ImagePreview: () => null }));
vi.mock('../../../../shared/lib/url/navigation', () => ({ openEditContentTab: vi.fn() }));
vi.mock('../../../shared/form/FormScopeContext', () => ({
    useFormScope: () => ({ project: dialog.state.project }),
}));
vi.mock('../../../../entities/schema', () => ({ useAcceptMimeTypes: () => 'image/*' }));
vi.mock('../../../../entities/project', () => ({ useProjectLanguage: () => undefined }));
vi.mock('../../../shared/selectors/shared/upload', () => ({
    useSelectorUpload: () => ({ canUpload: false, dragProps: {} }),
    SelectorUploadButton: () => null,
}));
vi.mock('../../../shared/selectors/shared/selection', () => ({
    SelectorSelection: () => null,
    SelectorSelectionItem: () => null,
}));
vi.mock('../../../shared/selectors/content/selection', () => ({ ContentSelection: () => null }));
vi.mock('../../../shared/selectors/shared/combobox/ContentRow', () => ({ ContentRow: () => null }));
vi.mock('../../../shared/selectors/image/ImageSelectorItemView', () => ({ ImageSelectorItemView: () => null }));
vi.mock('../../../shared/selectors/content/combobox/ContentComboboxList', () => ({ ContentComboboxList: () => null }));
vi.mock('../../../shared/selectors/content/combobox/useContentComboboxController', () => ({
    useContentComboboxController: () => ({
        inputRef: { current: null },
        open: false,
        isTreeView: false,
        inputValue: '',
        displayItems: [],
        handleOpenChange: vi.fn(),
        setInputValue: vi.fn(),
    }),
}));

beforeEach(() => {
    dialog.state.accessibility = 'informative';
    setPhrases({
        'dialog.image.formitem.image': 'Image',
        'dialog.image.accessibility.informative': 'Alternative text',
        'dialog.image.accessibility.informative.placeholder': 'Describe image content',
    });
});

afterEach(() => {
    cleanup();
    setPhrases({});
});

it('names the image combobox after its visible label and exposes its required state', () => {
    render(
        <IdProvider prefix="HtmlAreaImageDialog">
            <HtmlAreaImageDialogContent />
        </IdProvider>,
    );

    const input = screen.getByRole('combobox', { name: 'Image' });
    expect(input.getAttribute('aria-required')).toBe('true');
    const indicator = screen.getByText('Image').querySelector('[data-component="RequiredFieldIndicator"]');
    expect(indicator?.textContent).toBe(' (Required)');
    expect(indicator?.getAttribute('aria-hidden')).toBe('true');
});

it('shows the alternative-text requirement only while the image is informative', () => {
    const { rerender } = render(<ImageAccessibilityField />);
    const input = screen.getByRole('textbox', { name: 'Alternative text' }) as HTMLInputElement;
    const label = input.labels[0];
    const indicator = () => label.querySelector('[data-component="RequiredFieldIndicator"]');

    expect(input.disabled).toBe(false);
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(indicator()?.textContent).toBe(' (Required)');

    dialog.state.accessibility = 'decorative';
    rerender(<ImageAccessibilityField />);
    expect(input.disabled).toBe(true);
    expect(input.hasAttribute('aria-required')).toBe(false);
    expect(indicator()).toBeNull();

    dialog.state.accessibility = 'informative';
    rerender(<ImageAccessibilityField />);
    expect(input.disabled).toBe(false);
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(indicator()?.getAttribute('aria-hidden')).toBe('true');
});
