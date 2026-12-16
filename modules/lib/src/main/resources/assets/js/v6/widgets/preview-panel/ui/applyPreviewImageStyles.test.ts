import { describe, expect, it } from 'vitest';
import { applyPreviewImageStyles } from './applyPreviewImageStyles';

function createFrameWindow(html: string): Window {
    const frameDocument = document.implementation.createHTMLDocument();
    frameDocument.body.innerHTML = html;
    return { document: frameDocument } as unknown as Window;
}

describe('applyPreviewImageStyles', () => {
    it('should center the image and limit its size', () => {
        const frameWindow = createFrameWindow('<img src="a.png">');

        applyPreviewImageStyles(frameWindow);

        const image = frameWindow.document.querySelector('img');
        expect(frameWindow.document.body.style.display).toBe('flex');
        expect(image?.style.maxWidth).toBe('100%');
        expect(image?.style.maxHeight).toBe('100%');
    });

    it('should do nothing without a window', () => {
        expect(() => applyPreviewImageStyles(null)).not.toThrow();
    });

    it('should do nothing when the document belongs to another origin', () => {
        const frameWindow = {
            get document(): Document {
                throw new DOMException('Blocked a frame from accessing a cross-origin frame.', 'SecurityError');
            },
        } as unknown as Window;

        expect(() => applyPreviewImageStyles(frameWindow)).not.toThrow();
    });
});
