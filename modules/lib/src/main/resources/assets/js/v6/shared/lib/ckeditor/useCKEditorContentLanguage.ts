import { useEffect } from 'react';
import { getHtmlAreaLangDirection } from '../../../../app/inputtype/ui/text/HtmlAreaLangDirection';

/** Keeps a classic editor's document in sync without recreating the editor or changing its UI language. */
export function useCKEditorContentLanguage(
    editor: CKEDITOR.editor | undefined,
    ready: boolean,
    language: string | undefined,
): void {
    useEffect(() => {
        if (!editor || !ready) {
            return;
        }

        editor.config.contentsLanguage = language ?? '';
        const direction = getHtmlAreaLangDirection(language) || editor.lang.dir;
        editor.config.contentsLangDirection = direction;

        const applyLanguage = () => {
            const document = editor.document?.$;
            // Only the editing iframe belongs to this hook, never the surrounding application document.
            if (!document || document === globalThis.document) {
                return;
            }

            document.documentElement.setAttribute('lang', language || editor.langCode);
            document.documentElement.setAttribute('dir', direction);
        };

        applyLanguage();
        editor.on('contentDom', applyLanguage);

        return () => editor.removeListener('contentDom', applyLanguage);
    }, [editor, ready, language]);
}
