import { ContentTypeName } from '@enonic/lib-admin-ui/schema/content/ContentTypeName';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentPath } from '../../../../../app/content/ContentPath';
import { ContentSummaryBuilder } from '../../../../../app/content/ContentSummary';
import { Project } from '../../../../../app/settings/data/project/Project';
import { setPhrases } from '../../../../shared/i18n';
import { $activeProject, setActiveProject } from '../../../project/activeProject.store';
import { ContentLabel } from './ContentLabel';

vi.mock('../../../../shared/ui/icons/WorkflowContentIcon', () => ({ WorkflowContentIcon: () => null }));

const originalProject = $activeProject.get();

function content(language?: string, displayName = 'Content title', listTitle?: string) {
    const builder = new ContentSummaryBuilder()
        .setId('item')
        .setDisplayName(displayName)
        .setType(new ContentTypeName('base:folder'))
        .setPath(ContentPath.create().fromString('/item').build());
    builder.language = language;
    builder.listTitle = listTitle;
    return builder.build();
}

beforeEach(() => {
    setActiveProject(Project.create().setName('active').setLanguage('en').build());
    setPhrases({ 'field.displayName': 'Display name' });
});

afterEach(() => {
    cleanup();
    setActiveProject(originalProject);
    setPhrases({});
    vi.restoreAllMocks();
});

describe('ContentLabel language', () => {
    it.each([
        { fallbackLanguage: undefined, expected: 'en' },
        { fallbackLanguage: null, expected: null },
        { fallbackLanguage: 'sv', expected: 'sv' },
    ])('resolves the fallback directly: %o', ({ fallbackLanguage, expected }) => {
        render(<ContentLabel content={content()} fallbackLanguage={fallbackLanguage} />);

        expect(screen.getByText('Content title').getAttribute('lang')).toBe(expected);
    });

    it('prefers content language over an explicit fallback', () => {
        render(<ContentLabel content={content('no')} fallbackLanguage="sv" />);

        expect(screen.getByText('Content title').getAttribute('lang')).toBe('no');
    });

    it.each(['display-name', 'list'] as const)('leaves generated %s titles in the UI language', (titleSource) => {
        render(<ContentLabel content={content('no', '')} titleSource={titleSource} />);

        expect(screen.getByText(/folder/i).hasAttribute('lang')).toBe(false);
    });

    it('leaves the display-name placeholder in the UI language', () => {
        const summary = content('no', '');
        vi.spyOn(summary.getType(), 'getLocalName').mockReturnValue('');
        render(<ContentLabel content={summary} />);

        expect(screen.getByText('<Display name>').hasAttribute('lang')).toBe(false);
    });

    it('does not apply content language to the compact path', () => {
        render(<ContentLabel content={content('no')} variant="compact" />);

        expect(screen.getByText('/item').hasAttribute('lang')).toBe(false);
    });

    it('applies content language to a supplied list title', () => {
        render(<ContentLabel content={content('no', 'Content title', 'List title')} titleSource="list" />);

        expect(screen.getByText('List title').getAttribute('lang')).toBe('no');
    });
});
