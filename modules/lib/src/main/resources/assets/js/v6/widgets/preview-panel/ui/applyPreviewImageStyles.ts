import { readResolvedTheme } from '@enonic/ui-utils';

// The media extension answers with the bare image, so the frame document has no styles of its own.
export function applyPreviewImageStyles(frameWindow: Window | null | undefined): void {
    const frameDocument = readDocument(frameWindow);
    if (frameDocument == null) return;

    const { body } = frameDocument;
    if (body) {
        body.style.display = 'flex';
        body.style.justifyContent = 'center';
        body.style.alignItems = 'center';
        body.style.backgroundColor = readResolvedTheme() === 'dark' ? '#242829' : '#ffffff';
    }

    const svg = frameDocument.querySelector('svg');
    if (svg) {
        svg.style.margin = '0 auto';
        svg.style.height = '100%';
    }

    const image = svg ?? frameDocument.querySelector<HTMLImageElement>('body > img');
    if (image) {
        image.style.maxWidth = '100%';
        image.style.maxHeight = '100%';
    }
}

// A document of another origin cannot be read; such an image keeps its own styles.
function readDocument(frameWindow: Window | null | undefined): Document | undefined {
    try {
        return frameWindow?.document;
    } catch {
        return undefined;
    }
}
