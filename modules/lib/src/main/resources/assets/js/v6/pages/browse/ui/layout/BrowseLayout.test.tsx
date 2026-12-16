import { act, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setContextLayoutMetrics, setContextOpen } from '../../../../shared/app-state/browsePanels.store';
import { setMobilePreviewOpen } from '../../model/browseLayout.store';
import { setFloatingContextWidth } from '../../../../widgets/context-panel/model/floatingContextWidth.store';
import {
    $isContentFilterOpen,
    setContentFilterOpen,
    setDependencySearchPending,
} from '../../../../features/search/model/contentFilter.store';
import { BrowseLayout } from './BrowseLayout';

vi.mock('../../../../widgets/context-panel/ui/ContextPanelView', () => ({
    ContextPanelView: ({ className }: { className?: string }) => (
        <div data-component="ContextPanelView" className={className} />
    ),
}));

vi.mock('../BrowseGridPanel', () => ({
    BrowseGridPanel: () => <div data-component="BrowseGridPanel" />,
}));

vi.mock('../../../../features/search/ui/BrowseFilterPanel', () => ({
    BrowseFilterPanel: () => <div data-component="BrowseFilterPanel" />,
}));

// ! The real panel loads the preview widgets over the network on import.
vi.mock('../BrowsePreviewPanel', () => ({
    BrowsePreviewPanel: () => <div data-component="BrowsePreviewPanel" />,
}));

// Layout-engine stubs (happy-dom has none); see split-view.test.tsx for details.
// The BrowseLayout root width is parametrized per test to drive the mode store.

let layoutRootWidth = 2000;

const GROUP_SIZE = 1000;
const GROUP_HEIGHT = 500;
const PANEL_SIZE = 495;
const SEPARATOR_SIZE = 10;
const FALLBACK_SIZE = 100;

function isLayoutRoot(element: Element): boolean {
    return element.getAttribute('data-component') === 'BrowseLayout';
}

function sizeOf(element: Element): number {
    if (isLayoutRoot(element)) return layoutRootWidth;
    if (element.hasAttribute('data-group')) return GROUP_SIZE;
    if (element.hasAttribute('data-panel')) return PANEL_SIZE;
    if (element.hasAttribute('data-separator')) return SEPARATOR_SIZE;
    return FALLBACK_SIZE;
}

function rectOf(element: Element): DOMRect {
    const isGroupChild = element.hasAttribute('data-panel') || element.hasAttribute('data-separator');
    if (!isGroupChild) return new DOMRect(0, 0, sizeOf(element), GROUP_HEIGHT);

    let left = 0;
    let sibling = element.previousElementSibling;
    while (sibling != null) {
        left += sizeOf(sibling);
        sibling = sibling.previousElementSibling;
    }

    return new DOMRect(left, 0, sizeOf(element), GROUP_HEIGHT);
}

type ObservedEntry = {
    target: Element;
    borderBoxSize: { inlineSize: number; blockSize: number }[];
    contentRect: DOMRect;
};

class MockResizeObserver {
    private readonly callback: (entries: ObservedEntry[], observer: MockResizeObserver) => void;

    constructor(callback: (entries: ObservedEntry[], observer: MockResizeObserver) => void) {
        this.callback = callback;
    }

    observe(target: Element): void {
        const size = sizeOf(target);
        queueMicrotask(() => {
            this.callback(
                [
                    {
                        target,
                        borderBoxSize: [{ inlineSize: size, blockSize: size }],
                        contentRect: new DOMRect(0, 0, size, size),
                    },
                ],
                this,
            );
        });
    }

    unobserve(): void {
        /* empty */
    }

    disconnect(): void {
        /* empty */
    }
}

function stubLayout(): void {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    Object.defineProperty(Element.prototype, 'ariaDisabled', {
        configurable: true,
        get(this: Element) {
            return this.getAttribute('aria-disabled');
        },
    });

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return rectOf(this);
    });

    for (const property of ['offsetWidth', 'offsetHeight']) {
        Object.defineProperty(HTMLElement.prototype, property, {
            configurable: true,
            get(this: HTMLElement) {
                return sizeOf(this);
            },
        });
    }

    for (const [property, axis] of [
        ['offsetLeft', 'x'],
        ['offsetTop', 'y'],
    ] as const) {
        Object.defineProperty(HTMLElement.prototype, property, {
            configurable: true,
            get(this: HTMLElement) {
                return rectOf(this)[axis];
            },
        });
    }
}

const GRID_SELECTOR = '[data-component="BrowseGridPanel"]';
const FILTER_SELECTOR = '[data-component="BrowseFilterPanel"]';

function getPreviewElement(): Element | null {
    return screen.getByTestId('preview').querySelector('[data-component="BrowsePreviewPanel"]');
}

// useStore batches rerenders via setTimeout, so store-driven updates need a macrotask tick.
async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function renderLayout(): Promise<void> {
    await act(async () => {
        render(<BrowseLayout />);
    });
    await settle();
}

describe('BrowseLayout', () => {
    beforeEach(() => {
        stubLayout();
        layoutRootWidth = 2000;
        setContextOpen(false);
        setContentFilterOpen(false);
        setDependencySearchPending(false);
        setMobilePreviewOpen(false);
        setFloatingContextWidth(0);
        setContextLayoutMetrics({ totalWidth: 0, contextWidth: 0, windowWidth: 0 });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        window.localStorage.clear();
    });

    it('hosts grid and preview panels in a split view with a thin handle', async () => {
        await renderLayout();

        const root = screen.getByTestId('grid-region').closest('[data-group]');
        expect(root).not.toBeNull();
        expect(screen.getByTestId('grid-region').querySelector(GRID_SELECTOR)).not.toBeNull();
        expect(getPreviewElement()).not.toBeNull();
        expect(screen.getByRole('separator')).toBeTruthy();
        expect(document.querySelector('[data-component="ContextPanelView"]')).toBeNull();
    });

    it('docks the context panel into the split view on wide screens', async () => {
        setContextOpen(true);

        await renderLayout();

        expect(screen.getByTestId('context').querySelector('[data-component="ContextPanelView"]')).not.toBeNull();
        expect(document.querySelector('[data-component="FloatingContextPanel"]')).toBeNull();
    });

    it('floats the context panel as an overlay on narrow screens', async () => {
        layoutRootWidth = 1400;
        setContextOpen(true);

        await renderLayout();

        const overlay = document.querySelector('[data-component="FloatingContextPanel"]');
        expect(overlay).not.toBeNull();
        expect(overlay?.querySelector('[data-component="ContextPanelView"]')).not.toBeNull();
        expect(document.querySelector('[data-testid="context"]')).toBeNull();
    });

    it('resizes the floating context panel with the keyboard', async () => {
        layoutRootWidth = 1400;
        setContextOpen(true);

        await renderLayout();

        const handle = document.querySelector('[data-component="FloatingContextPanel"] [role="separator"]');
        expect(handle).not.toBeNull();
        if (!(handle instanceof HTMLElement)) throw new Error('no handle');

        const before = Number(handle.getAttribute('aria-valuenow'));

        await act(async () => {
            handle.focus();
            handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        });
        await settle();

        const handleAfter = document.querySelector('[data-component="FloatingContextPanel"] [role="separator"]');
        expect(Number(handleAfter?.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
    });

    it('keeps the split view mounted in mobile mode and overlays the context', async () => {
        layoutRootWidth = 700;
        await renderLayout();

        expect(document.querySelector('[data-group]')).not.toBeNull();
        expect(screen.getByTestId('grid-region').querySelector(GRID_SELECTOR)).not.toBeNull();
        expect(getPreviewElement()).not.toBeNull();
        expect(document.querySelector('[data-testid="grid-preview-handle"]')).toBeNull();

        await act(async () => setContextOpen(true));
        await settle();
        expect(document.querySelector('[data-component="BrowseLayout.MobileContext"]')).not.toBeNull();
        expect(screen.getByTestId('grid-region').getAttribute('data-primary-content-hidden')).toBe('true');

        await act(async () => setContextOpen(false));
        await settle();
        expect(screen.getByTestId('grid-region').hasAttribute('data-primary-content-hidden')).toBe(false);
    });

    it('keeps grid and preview hosted through mode changes', async () => {
        await renderLayout();
        const previewElement = getPreviewElement();
        const previewHost = previewElement.parentElement;
        expect(previewHost).not.toBeNull();

        await act(async () => setContextLayoutMetrics({ totalWidth: 700, contextWidth: 360, windowWidth: 700 }));
        await settle();
        expect(previewElement.parentElement).toBe(previewHost);
        expect(previewElement.isConnected).toBe(true);

        await act(async () => setContextLayoutMetrics({ totalWidth: 2000, contextWidth: 360, windowWidth: 2000 }));
        await settle();
        expect(previewElement.parentElement).toBe(previewHost);
        expect(previewElement.isConnected).toBe(true);
    });

    it('mounts the filter as a resizable split panel when opened', async () => {
        await renderLayout();
        expect(document.querySelector(FILTER_SELECTOR)).toBeNull();

        await act(async () => setContentFilterOpen(true));
        await settle();

        expect(screen.getByTestId('filter').querySelector(FILTER_SELECTOR)).not.toBeNull();
        expect(document.querySelector('[data-testid="filter-handle"]')).not.toBeNull();
        expect(screen.getByTestId('filter').closest('[data-group]')).toBe(
            screen.getByTestId('preview').closest('[data-group]'),
        );

        await act(async () => setContentFilterOpen(false));
        await settle();
        expect(document.querySelector(FILTER_SELECTOR)).toBeNull();
    });

    it('keeps the same filter panel after it is closed and opened again', async () => {
        await renderLayout();

        await act(async () => setContentFilterOpen(true));
        await settle();
        const filter = screen.getByTestId('filter').querySelector(FILTER_SELECTOR);
        expect(filter).not.toBeNull();

        await act(async () => setContentFilterOpen(false));
        await settle();
        expect(filter?.isConnected).toBe(false);

        await act(async () => setContentFilterOpen(true));
        await settle();

        expect(screen.getByTestId('filter').querySelector(FILTER_SELECTOR)).toBe(filter);
    });

    it('keeps the same filter panel when the layout changes to mobile', async () => {
        await renderLayout();

        await act(async () => setContentFilterOpen(true));
        await settle();
        const filter = screen.getByTestId('filter').querySelector(FILTER_SELECTOR);
        expect(filter).not.toBeNull();

        layoutRootWidth = 700;
        await act(async () => setContextLayoutMetrics({ totalWidth: 700, contextWidth: 360, windowWidth: 700 }));
        await settle();

        const overlay = document.querySelector('[data-component="BrowseLayout.MobileFilter"]');
        expect(overlay?.querySelector(FILTER_SELECTOR)).toBe(filter);
        expect(document.querySelectorAll(FILTER_SELECTOR)).toHaveLength(1);
    });

    it('shows the filter as a fullscreen overlay in mobile mode', async () => {
        layoutRootWidth = 700;
        setContentFilterOpen(true);

        await renderLayout();

        const overlay = document.querySelector('[data-component="BrowseLayout.MobileFilter"]');
        expect(overlay).not.toBeNull();
        expect(overlay?.querySelector(FILTER_SELECTOR)).not.toBeNull();
        expect(screen.getByTestId('grid-region').getAttribute('data-primary-content-hidden')).toBe('true');
    });

    it('mounts mobile filter out of view while dependency query is pending', async () => {
        layoutRootWidth = 700;
        setDependencySearchPending(true);
        setContentFilterOpen(true);

        await renderLayout();

        const overlay = document.querySelector('[data-component="BrowseLayout.MobileFilter"]');
        expect(overlay?.querySelector(FILTER_SELECTOR)).not.toBeNull();
        expect(overlay?.classList.contains('invisible')).toBe(true);
        expect(overlay?.classList.contains('pointer-events-none')).toBe(true);
        expect(overlay?.getAttribute('aria-hidden')).toBe('true');
        expect(screen.getByTestId('grid-region').hasAttribute('data-primary-content-hidden')).toBe(false);

        await act(async () => setDependencySearchPending(false));
        await settle();
        expect(overlay?.classList.contains('invisible')).toBe(false);
        expect(screen.getByTestId('grid-region').getAttribute('data-primary-content-hidden')).toBe('true');
    });

    it('closes the mobile filter when the context or preview panel opens', async () => {
        layoutRootWidth = 700;
        setContentFilterOpen(true);

        await renderLayout();
        expect(document.querySelector('[data-component="BrowseLayout.MobileFilter"]')).not.toBeNull();

        await act(async () => setContextOpen(true));
        await settle();
        expect(document.querySelector('[data-component="BrowseLayout.MobileFilter"]')).toBeNull();
        expect($isContentFilterOpen.get()).toBe(false);

        await act(async () => {
            setContextOpen(false);
            setContentFilterOpen(true);
        });
        await settle();
        expect(document.querySelector('[data-component="BrowseLayout.MobileFilter"]')).not.toBeNull();

        await act(async () => setMobilePreviewOpen(true));
        await settle();
        expect(document.querySelector('[data-component="BrowseLayout.MobileFilter"]')).toBeNull();
        expect($isContentFilterOpen.get()).toBe(false);
        expect(screen.getByTestId('grid-region').getAttribute('data-primary-content-hidden')).toBe('true');

        await act(async () => setMobilePreviewOpen(false));
        await settle();
        expect(screen.getByTestId('grid-region').hasAttribute('data-primary-content-hidden')).toBe(false);
    });

    it('reacts to context open toggling', async () => {
        await renderLayout();
        expect(document.querySelector('[data-component="ContextPanelView"]')).toBeNull();

        await act(async () => setContextOpen(true));
        await settle();
        expect(screen.getByTestId('context').querySelector('[data-component="ContextPanelView"]')).not.toBeNull();

        await act(async () => setContextOpen(false));
        await settle();
        expect(document.querySelector('[data-component="ContextPanelView"]')).toBeNull();
    });
});
