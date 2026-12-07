import { act, cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCKEditorContentLanguage } from './useCKEditorContentLanguage';

function createEditor(document = globalThis.document.implementation.createHTMLDocument('Editor')) {
    const listeners = new Set<() => void>();
    const instance = {
        langCode: 'en',
        lang: { dir: 'ltr' },
        config: { language: 'en', contentsLanguage: '', contentsLangDirection: 'ltr' },
        document: { $: document },
        on: vi.fn((_event: string, listener: () => void) => listeners.add(listener)),
        removeListener: vi.fn((_event: string, listener: () => void) => listeners.delete(listener)),
    };

    return { instance, editor: instance as unknown as CKEDITOR.editor, listeners };
}

function EditorLanguage({
    editor,
    ready = true,
    language,
}: {
    editor?: CKEDITOR.editor;
    ready?: boolean;
    language?: string;
}) {
    useCKEditorContentLanguage(editor, ready, language);
    return null;
}

afterEach(cleanup);

describe('useCKEditorContentLanguage', () => {
    it('updates the editing document while retaining the UI language and nested declarations', () => {
        const { editor, instance } = createEditor();
        instance.document.$.body.innerHTML = '<p lang="fr">Bonjour</p>';
        render(<EditorLanguage editor={editor} language="nb-NO" />);

        expect(instance.document.$.documentElement.lang).toBe('nb-NO');
        expect(instance.config.contentsLanguage).toBe('nb-NO');
        expect(instance.document.$.documentElement.dir).toBe('ltr');
        expect(instance.config.contentsLangDirection).toBe('ltr');
        expect(instance.config.language).toBe('en');
        expect(instance.document.$.querySelector('p')?.lang).toBe('fr');
    });

    it('updates language and direction on the same editor and restores UI defaults when cleared', () => {
        const { editor, instance, listeners } = createEditor();
        const { rerender } = render(<EditorLanguage editor={editor} language="en" />);

        rerender(<EditorLanguage editor={editor} language="ar" />);
        expect(instance.document.$.documentElement.lang).toBe('ar');
        expect(instance.document.$.documentElement.dir).toBe('rtl');
        expect(instance.config.contentsLangDirection).toBe('rtl');

        rerender(<EditorLanguage editor={editor} language="de" />);
        expect(instance.document.$.documentElement.lang).toBe('de');
        expect(instance.document.$.documentElement.dir).toBe('ltr');
        expect(instance.config.contentsLangDirection).toBe('ltr');
        expect(listeners.size).toBe(1);

        rerender(<EditorLanguage editor={editor} />);
        expect(instance.document.$.documentElement.lang).toBe(instance.langCode);
        expect(instance.document.$.documentElement.dir).toBe(instance.lang.dir);
        expect(instance.config.contentsLanguage).toBe('');
        expect(instance.config.contentsLangDirection).toBe(instance.lang.dir);
    });

    it('reapplies the language after CKEditor recreates its document', () => {
        const { editor, instance, listeners } = createEditor();
        render(<EditorLanguage editor={editor} language="ar" />);

        instance.document.$ = document.implementation.createHTMLDocument('Replacement');
        instance.document.$.documentElement.lang = 'en';
        instance.document.$.documentElement.dir = 'ltr';
        listeners.forEach((listener) => listener());

        expect(instance.document.$.documentElement.lang).toBe('ar');
        expect(instance.document.$.documentElement.dir).toBe('rtl');
    });

    it('waits for readiness and detaches the listener when unmounted', () => {
        const { editor, instance, listeners } = createEditor();
        const { rerender, unmount } = render(<EditorLanguage editor={editor} ready={false} language="no" />);
        expect(instance.document.$.documentElement.hasAttribute('lang')).toBe(false);
        expect(listeners.size).toBe(0);

        rerender(<EditorLanguage editor={editor} language="no" />);
        expect(instance.document.$.documentElement.lang).toBe('no');

        act(() => {
            unmount();
        });
        expect(listeners.size).toBe(0);
    });

    it('never changes the surrounding application document', () => {
        const { editor } = createEditor(document);
        const original = document.documentElement.getAttribute('lang');

        render(<EditorLanguage editor={editor} language="no" />);

        expect(document.documentElement.getAttribute('lang')).toBe(original);
    });
});
