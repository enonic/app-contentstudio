import type { SelfManagedComponentProps } from '@enonic/input-types';
import { Input, InputTypeName, Occurrences } from '@enonic/input-types/schema';
import { ContentTypeName } from '@enonic/lib-admin-ui/schema/content/ContentTypeName';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../../app/content/ContentId';
import { ContentPath } from '../../../../../../app/content/ContentPath';
import { ContentSummaryBuilder } from '../../../../../../app/content/ContentSummary';
import { fetchContentByIds } from '../../../../../entities/content';
import { $config } from '../../../../../shared/config/config.store';
import { setPhrases } from '../../../../../shared/i18n';
import type { ContentSelectorConfig } from './ContentSelectorConfig';
import { ContentSelectorInput } from './ContentSelectorInput';

const selection = vi.hoisted(() => ['first']);
const projectLanguage = vi.hoisted(() => ({ value: undefined as string | undefined }));
const originalUiLocale = $config.get().locale;
const originalHtmlLanguage = document.documentElement.getAttribute('lang');

vi.unmock('@enonic/ui');
vi.mock('../../../../../entities/content', () => ({ fetchContentByIds: vi.fn() }));
vi.mock('../../../../../shared/notifications', () => ({ handleError: vi.fn() }));
vi.mock('../../../../../../app/event/EditContentEvent', () => ({ EditContentEvent: vi.fn() }));
vi.mock('../../FormScopeContext', () => ({
    useFormScope: () => ({
        project: projectLanguage.value
            ? { getName: () => 'project', getLanguage: () => projectLanguage.value }
            : undefined,
    }),
    useFormScopeRequirement: () => ({ enabled: true }),
}));
vi.mock('../hooks', () => ({
    useFormApplicationKey: () => undefined,
    useSelectorInput: () => ({
        contextContent: undefined,
        selectionMode: 'multiple',
        hasErrors: false,
        hideToggleIcon: false,
        listMode: 'flat',
        selection,
        placeholder: '',
        emptyLabel: '',
        handleSelectionChange: vi.fn(),
    }),
}));
vi.mock('../../../selectors/content', () => ({
    ContentCombobox: (props: { 'aria-label'?: string; 'aria-required'?: boolean }) => (
        <input aria-label={props['aria-label']} aria-required={props['aria-required']} />
    ),
}));
vi.mock('../../../selectors/shared/combobox/ContentRow', () => ({ ContentRow: () => null }));
vi.mock('./ContentSelectorInputAddButton', () => ({ ContentSelectorInputAddButton: () => null }));
vi.mock('./ContentSelectorDescriptor', () => ({ CONTENT_SELECTOR_SCOPE_REQUIREMENT: {} }));
vi.mock('../../../../../shared/socket/socket.store', () => {
    const event = { listen: () => () => {} };
    return {
        $contentArchived: event,
        $contentDeleted: event,
        $contentMoved: event,
        $contentPublished: event,
        $contentRenamed: event,
        $contentUnpublished: event,
        $contentUpdated: event,
    };
});

const input = Input.create()
    .setName('related')
    .setInputType(new InputTypeName('ContentSelector'))
    .setLabel('Related')
    .setOccurrences(Occurrences.minmax(0, 0))
    .build();

const props: SelfManagedComponentProps<ContentSelectorConfig> = {
    occurrenceIds: [],
    values: [],
    onChange: vi.fn(),
    onAdd: vi.fn(),
    onRemove: vi.fn(),
    onMove: vi.fn(),
    occurrences: input.getOccurrences(),
    config: { allowContentType: [], allowPath: [], treeMode: false, hideToggleIcon: false },
    input,
    enabled: true,
    errors: [],
};

const content = new ContentSummaryBuilder()
    .setId('first')
    .setContentId(new ContentId('first'))
    .setDisplayName('first')
    .setType(new ContentTypeName('base:folder'))
    .setPath(ContentPath.create().fromString('/first').build())
    .build();

const tooltips = (): string[] =>
    Array.from(document.querySelectorAll('[data-component="Tooltip.Content"]'), (node) => node.textContent);

describe('ContentSelectorInput', () => {
    beforeEach(() => {
        projectLanguage.value = undefined;
        $config.setKey('locale', 'da');
        document.documentElement.removeAttribute('lang');
        selection.splice(0, selection.length, 'first');
        setPhrases({
            'action.edit': 'Edit',
            'action.remove': 'Remove',
            'field.invalid': 'Invalid',
        });
        vi.mocked(fetchContentByIds).mockResolvedValue([content]);
    });

    afterEach(() => {
        cleanup();
        $config.setKey('locale', originalUiLocale);
        if (originalHtmlLanguage === null) {
            document.documentElement.removeAttribute('lang');
        } else {
            document.documentElement.setAttribute('lang', originalHtmlLanguage);
        }
        setPhrases({});
        vi.useRealTimers();
    });

    it.each([
        { contentLanguage: 'no', defaultLanguage: 'en', expectedLanguage: 'no' },
        { contentLanguage: undefined, defaultLanguage: 'no', expectedLanguage: 'no' },
        { contentLanguage: undefined, defaultLanguage: undefined, expectedLanguage: undefined },
    ])(
        'marks the selected name without assigning browser locale to UI controls: %o',
        async ({ contentLanguage, defaultLanguage, expectedLanguage }) => {
            const builder = new ContentSummaryBuilder(content);
            builder.language = contentLanguage;
            projectLanguage.value = defaultLanguage;
            vi.mocked(fetchContentByIds).mockResolvedValue([builder.build()]);

            render(<ContentSelectorInput {...props} />);

            const row = await screen.findByRole('group', { name: 'first', description: 'Invalid' });
            expect(row.hasAttribute('lang')).toBe(false);
            expect(row.hasAttribute('aria-label')).toBe(false);
            const name = document.getElementById(row.getAttribute('aria-labelledby'));
            expect(name?.hidden).toBe(true);
            expect(name?.getAttribute('lang')).toBe(expectedLanguage ?? null);
            screen.getAllByText('first').forEach((node) => {
                expect(node.getAttribute('lang')).toBe(expectedLanguage ?? null);
            });
            expect(screen.getByRole('button', { name: 'Edit' }).closest('[lang]')).toBeNull();
            expect(screen.getByRole('button', { name: 'Remove' }).closest('[lang]')).toBeNull();
            expect(document.getElementById(row.getAttribute('aria-describedby'))?.closest('[lang]')).toBeNull();
        },
    );
    it('requires a selection only while the schema minimum is missing', () => {
        const occurrences = Occurrences.minmax(2, 0);
        selection.splice(0);
        const { rerender } = render(<ContentSelectorInput {...props} occurrences={occurrences} />);
        const draft = screen.getByRole('textbox', { name: 'Related' });
        expect(draft.getAttribute('aria-required')).toBe('true');

        selection.push('first');
        rerender(<ContentSelectorInput {...props} occurrences={occurrences} />);
        expect(draft.getAttribute('aria-required')).toBe('true');

        selection.push('second');
        rerender(<ContentSelectorInput {...props} occurrences={occurrences} />);
        expect(draft.hasAttribute('aria-required')).toBe(false);

        selection.pop();
        rerender(<ContentSelectorInput {...props} occurrences={occurrences} />);
        expect(draft.getAttribute('aria-required')).toBe('true');

        rerender(<ContentSelectorInput {...props} occurrences={Occurrences.minmax(0, 0)} />);
        expect(draft.hasAttribute('aria-required')).toBe(false);
    });

    it('should show the workflow status of a single selected content on keyboard focus', async () => {
        render(<ContentSelectorInput {...props} />);
        const row = await screen.findByRole('group', { name: 'first', description: 'Invalid' });
        vi.useFakeTimers();
        expect(row.tabIndex).toBe(0);
        await act(async () => {
            fireEvent.keyDown(document.body, { key: 'Tab' });
            row.focus();
        });
        await act(async () => {
            vi.advanceTimersByTime(500);
        });
        expect(tooltips()).toEqual(['Invalid']);
    });
});
