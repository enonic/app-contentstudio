import { cleanup, renderHook, waitFor } from '@testing-library/preact';
import { LangDirection } from '@enonic/lib-admin-ui/dom/Element';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentSummaryBuilder } from '../../../../../../app/content/ContentSummary';
import { Project } from '../../../../../../app/settings/data/project/Project';
import { useCKEditorConfig } from './useCKEditorConfig';

vi.mock('../../../../../shared/lib/ckeditor/loadCKEditor', () => ({ useCKEditorLoaded: () => true }));
vi.mock('../../../../../shared/i18n', () => ({ i18n: (key: string) => key }));
vi.mock('./setupEditor', () => ({ getEarlyEditorEventHandlers: () => ({}) }));
vi.mock('../../../../../entities/content/api/styles.api', async () => {
    const { errAsync } = await import('neverthrow');
    return { fetchStyles: () => errAsync(new Error('No custom styles')) };
});

beforeEach(() => {
    vi.stubGlobal('CKEDITOR', {
        CTRL: 0,
        config: {},
        stylesSet: { get: () => undefined, add: vi.fn() },
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('useCKEditorConfig language', () => {
    it.each([
        { contentLanguage: undefined, projectLanguage: 'ar', language: 'ar', direction: LangDirection.RTL },
        { contentLanguage: 'en', projectLanguage: 'ar', language: 'en', direction: LangDirection.AUTO },
        { contentLanguage: undefined, projectLanguage: undefined, language: '', direction: LangDirection.AUTO },
    ])('resolves language and direction from the same source: %o', async (testCase) => {
        const builder = new ContentSummaryBuilder().setId('content');
        builder.language = testCase.contentLanguage;
        const contentSummary = builder.build();
        const project = Project.create().setName('project').setLanguage(testCase.projectLanguage).build();
        const { result } = renderHook(() =>
            useCKEditorConfig({
                config: { enabledTools: [], disabledTools: [], allowedHeadings: undefined },
                editorId: 'editor',
                assetsUri: '/assets',
                contentSummary,
                project,
                editableSourceCode: false,
            }),
        );

        await waitFor(() => expect(result.current.editorConfig).toBeDefined());
        expect(result.current.editorConfig.contentsLanguage).toBe(testCase.language);
        expect(result.current.editorConfig.contentsLangDirection).toBe(testCase.direction);
    });
});
