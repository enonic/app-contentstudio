import { IdProvider } from '@enonic/ui';
import { act, cleanup, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setPhrases } from '../../../../shared/i18n';
import { FormI18nProvider } from '../../../../shared/ui/providers/FormI18nProvider';
import { PublicationCommentField } from './PublicationCommentField';
import { PublicationTitleField } from './PublicationTitleField';

vi.unmock('@enonic/ui');
vi.mock('../../model/commands/fields', () => ({ setPublicationTitle: vi.fn(), setPublicationComment: vi.fn() }));
const stores = await vi.hoisted(async () => {
    const { atom, map } = await import('nanostores');
    return {
        $publicationFields: map({ title: '', comment: '' }),
        $publicationFieldStates: map({
            title: { visible: true, required: true },
            comment: { visible: true, required: false },
        }),
        $publicationAction: atom('request'),
        $isPublicationDescriptionTooLong: atom(false),
        PUBLICATION_DESCRIPTION_MAX_LENGTH: 120,
    };
});
vi.mock('../../model/publicationFields.store', () => stores);

beforeEach(() => {
    stores.$publicationAction.set('request');
    stores.$publicationFieldStates.setKey('comment', { visible: true, required: false });
    setPhrases({
        'field.title': 'Title',
        'field.comment.label': 'Comment',
        'field.description': 'Description',
        'enonic.ui.requiredFieldIndicator.hint': 'Påkrevd',
    });
});

afterEach(() => {
    cleanup();
    setPhrases({});
});

it('uses the shared localized indicator and preserves publication field names and label targets', () => {
    render(
        <IdProvider prefix="PublicationDialog">
            <FormI18nProvider>
                <PublicationTitleField />
                <PublicationCommentField />
            </FormI18nProvider>
        </IdProvider>,
    );

    const title = screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement;
    const comment = screen.getByRole('textbox', { name: 'Comment' }) as HTMLTextAreaElement;
    expect(title.id.startsWith('PublicationDialog-')).toBe(true);
    expect(title.labels[0].control).toBe(title);
    expect(title.getAttribute('aria-required')).toBe('true');
    const indicator = title.labels[0].querySelector('[data-component="RequiredFieldIndicator"]');
    expect(indicator?.textContent).toBe(' (Påkrevd)');
    expect(indicator?.getAttribute('aria-hidden')).toBe('true');
    expect(comment.labels[0].control).toBe(comment);
    expect(comment.getAttribute('aria-required')).toBe('false');
    expect(comment.labels[0].querySelector('[data-component="RequiredFieldIndicator"]')).toBeNull();
});

it('updates the description indicator and required state when scheduling becomes optional', async () => {
    stores.$publicationAction.set('schedule');
    stores.$publicationFieldStates.setKey('comment', { visible: true, required: true });
    render(
        <FormI18nProvider>
            <PublicationCommentField />
        </FormI18nProvider>,
    );
    const description = screen.getByRole('textbox', { name: 'Description' }) as HTMLInputElement;
    const indicator = () => description.labels[0].querySelector('[data-component="RequiredFieldIndicator"]');
    expect(description.getAttribute('aria-required')).toBe('true');
    expect(indicator()?.textContent).toBe(' (Påkrevd)');

    act(() => {
        stores.$publicationAction.set('publish');
        stores.$publicationFieldStates.setKey('comment', { visible: true, required: false });
    });
    await waitFor(() => expect(description.getAttribute('aria-required')).toBe('false'));
    expect(indicator()).toBeNull();
});
