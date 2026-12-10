import { DivEl } from '@enonic/lib-admin-ui/dom/DivEl';
import { ResponsiveManager } from '@enonic/lib-admin-ui/ui/responsive/ResponsiveManager';
import { act, cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setFloatingContextWidth } from '../../../../widgets/context-panel/model/floatingContextWidth.store';
import { setPhrases } from '../../../../shared/i18n';
import { WIZARD_MAIN_ID } from '../../../../shared/lib/dom/mainContent';
import { setContextOpen } from '../../../../widgets/context-panel/model/contextWidgets.store';
import { $contentType, $displayName, setContentFormExpanded } from '../../model/wizardContent.store';
import { ContentTypeBuilder } from '../../../../../app/inputtype/schema/ContentType';
import { setWizardLayoutMetrics, setWizardViewMode } from '../../model/wizardLayout.store';
import { WizardLayout } from './WizardLayout';

vi.mock('../../../../widgets/inspectors/ui/page-editor', () => ({
    PageEditorExtension: () => null,
}));

vi.mock('../../../../widgets/context-panel/ui/ContextPanelView', () => ({
    ContextPanelView: ({ className }: { className?: string }) => (
        <div data-component="ContextPanelView" className={className} />
    ),
}));

// Layout-engine stubs (happy-dom has none); see split-view.test.tsx for details.

let layoutRootWidth = 2000;

const GROUP_SIZE = 1000;
const GROUP_HEIGHT = 500;
const PANEL_SIZE = 495;
const SEPARATOR_SIZE = 10;
const FALLBACK_SIZE = 100;

function isLayoutRoot(element: Element): boolean {
    return element.getAttribute('data-component') === 'WizardLayout';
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

type Panels = {
    formPanel: DivEl;
    livePanel: DivEl;
};

function createPanels(): Panels {
    return {
        formPanel: new DivEl('legacy-form'),
        livePanel: new DivEl('legacy-live'),
    };
}

// useStore batches rerenders via setTimeout, so store-driven updates need a macrotask tick.
async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function renderLayout(panels: Panels): Promise<void> {
    await act(async () => {
        render(<WizardLayout {...panels} />);
    });
    await settle();
}

describe('WizardLayout', () => {
    beforeEach(() => {
        stubLayout();
        layoutRootWidth = 2000;
        setWizardViewMode('split');
        setContentFormExpanded(true);
        setContextOpen(false);
        setFloatingContextWidth(0);
        setWizardLayoutMetrics({ totalWidth: 0 });
        $displayName.set('');
        $contentType.set(null);
        setPhrases({ 'field.content': 'Content' });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        window.localStorage.clear();
    });

    it('hosts form and live panels in a split view', async () => {
        const panels = createPanels();

        await renderLayout(panels);

        expect(screen.getByTestId('form').querySelector('.legacy-form')).toBe(panels.formPanel.getHTMLElement());
        expect(screen.getByTestId('live').querySelector('.legacy-live')).toBe(panels.livePanel.getHTMLElement());
        expect(document.querySelector('[data-component="ContextPanelView"]')).toBeNull();
    });

    it('labels the main with the draft content name and follows renames', async () => {
        $displayName.set('Article');
        await renderLayout(createPanels());

        const main = screen.getByRole('main', { name: 'Article' });
        expect(main.id).toBe(WIZARD_MAIN_ID);
        expect(main.hasAttribute('tabindex')).toBe(false);
        expect(main.contains(screen.getByRole('heading', { level: 1, name: 'Article' }))).toBe(true);
        expect(main.querySelector('[aria-live]')).toBeNull();

        await act(async () => $displayName.set('Renamed article'));
        await settle();

        expect(screen.getByRole('main', { name: 'Renamed article' })).toBe(main);
        expect(screen.getAllByRole('main')).toHaveLength(1);
    });

    it('uses an unnamed-content heading when the content type has loaded', async () => {
        const builder = new ContentTypeBuilder();
        builder.setTitle('Article');
        $contentType.set(builder.build());
        $displayName.set('   ');
        await renderLayout(createPanels());

        expect(screen.getByRole('main', { name: /Article/ })).toBeDefined();
    });

    it('uses the localized content heading before content loads', async () => {
        await renderLayout(createPanels());

        expect(screen.getByRole('main', { name: 'Content' })).toBeDefined();
    });

    it('collapses the live panel in form mode and unmounts the handle', async () => {
        setWizardViewMode('form');
        const panels = createPanels();

        await renderLayout(panels);

        const live = screen.getByTestId('live');
        expect(live.getAttribute('data-panel')).not.toBeNull();
        expect(live.querySelector('.legacy-live')).toBe(panels.livePanel.getHTMLElement());

        expect(document.querySelector('[data-testid="form-live-handle"]')).toBeNull();
    });

    it('keeps the live panel mounted when switching modes', async () => {
        const panels = createPanels();

        await renderLayout(panels);
        const liveElement = panels.livePanel.getHTMLElement();
        expect(screen.getByTestId('live').contains(liveElement)).toBe(true);

        await act(async () => setWizardViewMode('form'));
        await settle();
        expect(screen.getByTestId('live').contains(liveElement)).toBe(true);
    });

    it('docks the context panel when open on wide screens', async () => {
        setContextOpen(true);
        const panels = createPanels();

        await renderLayout(panels);

        expect(screen.getByTestId('context').querySelector('[data-component="ContextPanelView"]')).not.toBeNull();
    });

    it('floats the context panel on narrow screens', async () => {
        layoutRootWidth = 1600;
        setContextOpen(true);
        const panels = createPanels();

        await renderLayout(panels);

        const overlay = document.querySelector('[data-component="FloatingContextPanel"]');
        expect(overlay).not.toBeNull();
        expect(overlay?.querySelector('[data-component="ContextPanelView"]')).not.toBeNull();
    });

    it('keeps the split view mounted in mobile mode', async () => {
        layoutRootWidth = 700;
        setWizardViewMode('live');
        const panels = createPanels();

        await renderLayout(panels);

        expect(document.querySelector('[data-group]')).not.toBeNull();
        expect(screen.getByTestId('live').querySelector('.legacy-live')).toBe(panels.livePanel.getHTMLElement());
        expect(document.querySelector('[data-testid="form-live-handle"]')).toBeNull();

        await act(async () => setContextOpen(true));
        await settle();
        expect(document.querySelector('[data-component="WizardLayout.MobileContext"]')).not.toBeNull();
    });

    it('keeps the live panel hosted through mode changes', async () => {
        const panels = createPanels();

        await renderLayout(panels);
        const liveElement = panels.livePanel.getHTMLElement();
        const liveHost = liveElement.parentElement;
        expect(liveHost).not.toBeNull();

        await act(async () => setWizardLayoutMetrics({ totalWidth: 700 }));
        await settle();
        expect(liveElement.parentElement).toBe(liveHost);
        expect(liveElement.isConnected).toBe(true);

        await act(async () => setWizardLayoutMetrics({ totalWidth: 2000 }));
        await settle();
        expect(liveElement.parentElement).toBe(liveHost);
        expect(liveElement.isConnected).toBe(true);
    });

    it('does not notify the legacy panels of a resize after it is unmounted', async () => {
        const fireResizeEvent = vi.spyOn(ResponsiveManager, 'fireResizeEvent').mockImplementation(() => undefined);

        await renderLayout(createPanels());
        cleanup();
        await new Promise((resolve) => setTimeout(resolve, 300));

        expect(fireResizeEvent).not.toHaveBeenCalled();
    });
});
