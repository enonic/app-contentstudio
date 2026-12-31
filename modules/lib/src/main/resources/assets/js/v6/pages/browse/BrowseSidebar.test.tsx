import { act, fireEvent, render as renderView, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BROWSE_MAIN_ID, PRIMARY_CONTENT_FOCUS_SELECTOR } from '../../shared/lib/dom/mainContent';
import { SkipToContent } from '../../shared/ui/SkipToContent';
import { SidebarWidgetPanels } from './ui/widgets/SidebarWidgetPanels';
import { BROWSE_SIDEBAR_TOGGLE_ID } from './browseSidebar.constants';
import { $isBrowseSidebarOpen, setBrowseSidebarOpen } from './model/browseSidebar.store';

const mocks = vi.hoisted(() => ({
    sm: false,
    appVersion: '6.1.0-SNAPSHOT',
    setActiveWidget: vi.fn(),
    setProjectSelectionDialogOpen: vi.fn(),
    hasMultipleProjects: false,
    noProjectMode: false,
    activeWidgetId: undefined as string | undefined,
    widgets: [] as ReadonlyArray<{
        getDescriptorKey: () => { toString: () => string };
        getDisplayName: () => string;
        getIconUrl: () => string | undefined;
        getFullIconUrl: () => string | undefined;
    }>,
}));

vi.mock('@enonic/ui', async (importOriginal) => importOriginal<typeof import('@enonic/ui')>());

vi.mock('@nanostores/preact', async (importOriginal) => {
    const { useStore } = await importOriginal<typeof import('@nanostores/preact')>();
    return {
        useStore: (store: { get: () => unknown; listen?: unknown }) =>
            typeof store.listen === 'function' ? useStore(store as Parameters<typeof useStore>[0]) : store.get(),
    };
});

vi.mock('../../shared/dialogs/dialogs.store', () => ({
    setProjectSelectionDialogOpen: mocks.setProjectSelectionDialogOpen,
}));

vi.mock('../../shared/lib/hooks/useBreakpoints', () => ({
    useBreakpoints: () => ({ sm: mocks.sm }),
}));

vi.mock('../../shared/lib/hooks/useI18n', () => ({
    useI18n: (key: string) => key,
}));

vi.mock('../../shared/ui/icons/DefaultProjectIcon', () => ({
    DefaultProjectIcon: () => <span />,
}));

vi.mock('../../shared/ui/icons/ProjectIcon', () => ({
    ProjectIcon: () => <span />,
}));

vi.mock('../../shared/ui/LegacyElement', () => ({
    LegacyElement: class {},
}));

vi.mock('./ui/widgets/ContentBrowseWidget', () => ({
    ContentBrowseWidget: () => <button data-primary-content-focus>Primary content</button>,
}));

vi.mock('./ui/widgets/ExternalSidebarWidget', () => ({
    ExternalSidebarWidget: () => null,
}));

vi.mock('../../entities/project', () => ({
    $activeProject: { get: () => undefined },
    $activeProjectName: { get: () => 'My project' },
    $hasMultipleProjects: { get: () => mocks.hasMultipleProjects },
    $noProjectMode: { get: () => mocks.noProjectMode },
}));

vi.mock('../../shared/config', () => ({
    $config: { get: () => ({ appVersion: mocks.appVersion }) },
}));

vi.mock('../../widgets/context-panel/model/sidebarWidgets.store', () => ({
    $sidebarWidgets: { get: () => ({ widgets: mocks.widgets, activeWidgetId: mocks.activeWidgetId }) },
    getSettingsWidget: (widgets: typeof mocks.widgets) =>
        widgets.find((widget) => widget.getDescriptorKey().toString().endsWith(':settings')),
    getWidgetKey: (widget?: (typeof mocks.widgets)[number]) => widget?.getDescriptorKey().toString(),
    isContentBrowseWidget: (widget?: (typeof mocks.widgets)[number]) =>
        widget?.getDescriptorKey().toString().endsWith(':main') ?? false,
    isSettingsWidget: (widget: (typeof mocks.widgets)[number]) =>
        widget.getDescriptorKey().toString().endsWith(':settings'),
    setActiveWidget: mocks.setActiveWidget,
}));

import { BrowseSidebar } from './BrowseSidebar';

function createWidget(key: string, label: string): (typeof mocks.widgets)[number] {
    return {
        getDescriptorKey: () => ({ toString: () => key }),
        getDisplayName: () => label,
        getIconUrl: () => undefined,
        getFullIconUrl: () => undefined,
    };
}

async function render(ui: Parameters<typeof renderView>[0]): Promise<ReturnType<typeof renderView>> {
    let result: ReturnType<typeof renderView>;
    await act(async () => {
        result = renderView(ui);
    });
    return result!;
}

describe('BrowseSidebar', () => {
    beforeEach(() => {
        mocks.sm = false;
        mocks.appVersion = '6.1.0-SNAPSHOT';
        mocks.setActiveWidget.mockClear();
        mocks.setProjectSelectionDialogOpen.mockClear();
        mocks.hasMultipleProjects = false;
        mocks.noProjectMode = false;
        mocks.activeWidgetId = 'studio:main';
        mocks.widgets = [createWidget('studio:main', 'Content'), createWidget('studio:settings', 'Settings')];
        setBrowseSidebarOpen(false);
    });

    it('closes after selecting main or footer widget', async () => {
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);

        fireEvent.click(screen.getByRole('button', { name: 'Content' }));
        expect(mocks.setActiveWidget).toHaveBeenCalledWith(mocks.widgets[0]);
        expect($isBrowseSidebarOpen.get()).toBe(false);

        setBrowseSidebarOpen(true);
        await act(async () => rerender(<BrowseSidebar />));
        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
        expect(mocks.setActiveWidget).toHaveBeenCalledWith(mocks.widgets[1]);
        expect($isBrowseSidebarOpen.get()).toBe(false);
    });

    it('resets open state after crossing to desktop breakpoint', async () => {
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);

        mocks.sm = true;
        await act(async () => rerender(<BrowseSidebar />));

        expect($isBrowseSidebarOpen.get()).toBe(false);
    });

    it('uses dialog backdrop styling', async () => {
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        const backdrop = document.querySelector('.bg-overlay');
        expect(backdrop).not.toBeNull();
        expect(backdrop?.classList.contains('backdrop-blur-xs')).toBe(true);
    });

    it('keeps the version inside the highlighted footer widget on mobile', async () => {
        mocks.activeWidgetId = 'studio:settings';
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        const footerWidgetButton = screen.getByRole('button', { name: 'Settings' });
        const mobileVersion = Array.from(footerWidgetButton.querySelectorAll('span')).find(
            (element) => element.textContent === 'v6.1.0',
        );

        expect(mobileVersion).toBeDefined();
        expect(mobileVersion?.className).not.toContain('text-surface-neutral');
        expect(mobileVersion?.className).not.toContain('text-subtle');
    });

    it('keeps the project name and switcher when an extension is active', async () => {
        mocks.hasMultipleProjects = true;
        mocks.widgets = [
            createWidget('studio:main', 'Content'),
            createWidget('plus:archive', 'Archive'),
            createWidget('studio:settings', 'Settings'),
        ];
        mocks.activeWidgetId = 'plus:archive';
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        expect(screen.getByText('My project')).toBeDefined();
        expect(screen.getByRole('button', { name: 'wcag.appbar.project.label' })).toBeDefined();

        const toolbar = screen.getByRole('toolbar', { name: 'wcag.sidebar.label' });
        const mobileHeader = screen.getByRole('button', { name: 'tooltip.sidebar.close' }).parentElement;
        const sidebarBody = toolbar.lastElementChild;
        expect(mobileHeader?.classList.contains('h-15')).toBe(true);
        expect(mobileHeader?.classList.contains('w-full')).toBe(true);
        expect(mobileHeader?.classList.contains('px-3.5')).toBe(true);
        expect(mobileHeader?.classList.contains('border-b')).toBe(true);
        expect(mobileHeader?.classList.contains('border-bdr-soft')).toBe(true);
        expect(sidebarBody?.classList.contains('px-3.5')).toBe(true);
        expect(sidebarBody?.classList.contains('sm:px-0')).toBe(true);
    });

    it('shows a disabled project switcher when there is a single project', async () => {
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        const switcher = screen.getByRole('button', { name: 'wcag.appbar.project.label' });
        expect(switcher.hasAttribute('disabled')).toBe(true);
    });

    it('hides the project name and switcher in no-project mode', async () => {
        mocks.hasMultipleProjects = true;
        mocks.noProjectMode = true;
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        expect(screen.queryByText('My project')).toBeNull();
        expect(screen.queryByRole('button', { name: 'wcag.appbar.project.label' })).toBeNull();
    });

    it('starts desktop navigation on the Content button and includes the version as the final item', async () => {
        mocks.sm = true;
        mocks.widgets = [
            createWidget('studio:main', 'Content'),
            createWidget('plus:archive', 'Archive'),
            createWidget('studio:settings', 'Settings'),
        ];
        await render(<BrowseSidebar />);

        const toolbar = screen.getByRole('toolbar', { name: 'wcag.sidebar.label' });
        const contentButton = screen.getByRole('button', { name: 'Content' });
        const archiveButton = screen.getByRole('button', { name: 'Archive' });
        const settingsButton = screen.getByRole('button', { name: 'Settings' });

        expect(screen.queryByRole('button', { name: 'tooltip.sidebar.close' })).toBeNull();
        expect(contentButton.tabIndex).toBe(0);
        expect(contentButton.getAttribute('aria-current')).toBe('page');
        expect(toolbar.getAttribute('aria-orientation')).toBe('vertical');
        expect(Array.from(toolbar.querySelectorAll('[tabindex="0"]'))).toEqual([contentButton]);
        const versionItem = screen.getByText('v6.1.0', { selector: 'p' });
        expect(versionItem.tabIndex).toBe(-1);
        expect(screen.queryByRole('grid')).toBeNull();
        act(() => contentButton.focus());

        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(archiveButton);
        expect(mocks.setActiveWidget).not.toHaveBeenCalled();
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        expect(mocks.setActiveWidget).toHaveBeenLastCalledWith(mocks.widgets[1]);

        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(settingsButton);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(versionItem);
        const activationCount = mocks.setActiveWidget.mock.calls.length;
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        expect(mocks.setActiveWidget).toHaveBeenCalledTimes(activationCount);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(settingsButton);
        fireEvent.keyDown(document.activeElement!, { key: ' ' });
        expect(mocks.setActiveWidget).toHaveBeenLastCalledWith(mocks.widgets[2]);
    });

    it('shows widget tooltips when their buttons receive keyboard focus', async () => {
        mocks.sm = true;
        await render(<BrowseSidebar />);

        act(() => screen.getByRole('button', { name: 'Content' }).focus());
        await waitFor(() =>
            expect(document.querySelector('[data-component="Tooltip.Content"]')?.textContent).toBe('Content'),
        );
    });

    it('keeps mobile controls in one row and navigates between their buttons and widgets', async () => {
        mocks.hasMultipleProjects = true;
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        const closeButton = screen.getByRole('button', { name: 'tooltip.sidebar.close' });
        const switcherButton = screen.getByRole('button', { name: 'wcag.appbar.project.label' });
        expect(closeButton.parentElement).toBe(switcherButton.parentElement);
        const projectName = screen.getByText('My project');
        expect(projectName.tabIndex).toBe(-1);
        expect(projectName.parentElement).toBe(closeButton.parentElement);
        expect(switcherButton.contains(projectName)).toBe(false);
        expect(document.activeElement).toBe(closeButton);

        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(switcherButton);
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        expect(mocks.setProjectSelectionDialogOpen).toHaveBeenCalledWith(true);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(closeButton);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Content' }));
    });

    it('returns to the preferred phone header control after navigating through widgets', async () => {
        mocks.hasMultipleProjects = true;
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);
        const close = screen.getByRole('button', { name: 'tooltip.sidebar.close' });
        const switcher = screen.getByRole('button', { name: 'wcag.appbar.project.label' });
        const content = screen.getByRole('button', { name: 'Content' });
        const toolbar = screen.getByRole('toolbar');

        fireEvent.keyDown(close, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(switcher);
        expect(Array.from(toolbar.querySelectorAll('[tabindex="0"]'))).toEqual([switcher]);
        fireEvent.keyDown(switcher, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(content);
        fireEvent.keyDown(content, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(switcher);
        fireEvent.keyDown(switcher, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(switcher);
        fireEvent.keyDown(switcher, { key: 'ArrowLeft' });
        fireEvent.keyDown(close, { key: 'ArrowDown' });
        fireEvent.keyDown(content, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(close);
        expect(Array.from(toolbar.querySelectorAll('[tabindex="0"]'))).toEqual([close]);
    });

    it('returns from widgets to Close when the preferred project switcher becomes unavailable', async () => {
        mocks.hasMultipleProjects = true;
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        const content = screen.getByRole('button', { name: 'Content' });
        expect(document.activeElement).toBe(content);

        mocks.hasMultipleProjects = false;
        await act(async () => rerender(<BrowseSidebar />));
        expect(document.activeElement).toBe(content);
        fireEvent.keyDown(content, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'tooltip.sidebar.close' }));
    });

    it('skips a disabled mobile project switcher and keeps close reachable without a project', async () => {
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);
        const closeButton = document.activeElement;

        fireEvent.keyDown(closeButton!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(closeButton);
        fireEvent.keyDown(closeButton!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Content' }));

        mocks.noProjectMode = true;
        await act(async () => rerender(<BrowseSidebar />));
        act(() => screen.getByRole('button', { name: 'tooltip.sidebar.close' }).focus());
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Settings' }));
    });

    it('keeps the mobile control columns when a project becomes available', async () => {
        mocks.noProjectMode = true;
        mocks.hasMultipleProjects = true;
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);

        mocks.noProjectMode = false;
        await act(async () => rerender(<BrowseSidebar />));
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'wcag.appbar.project.label' }));
    });

    it.each(['Enter', 'Escape'])('closes on %s and restores focus to the sidebar opener', async (key) => {
        await render(<button id={BROWSE_SIDEBAR_TOGGLE_ID}>Open sidebar</button>);
        const { rerender } = await render(<BrowseSidebar />);
        act(() => setBrowseSidebarOpen(true));
        await act(async () => rerender(<BrowseSidebar />));
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'tooltip.sidebar.close' }));

        if (key === 'Escape') {
            fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
            expect(document.querySelector('[data-component="Tooltip.Content"]')).toBeNull();
        }
        fireEvent.keyDown(document.activeElement!, { key });
        expect($isBrowseSidebarOpen.get()).toBe(false);
        await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open sidebar' })));
        expect(screen.queryByRole('toolbar')).toBeNull();
    });

    it('restores focus after the app-bar opener becomes visible on dismissal', async () => {
        setBrowseSidebarOpen(true);
        await render(
            <>
                <BrowseSidebar />
                <button id={BROWSE_SIDEBAR_TOGGLE_ID} style={{ visibility: 'hidden' }}>
                    Open sidebar
                </button>
            </>,
        );
        const opener = document.getElementById(BROWSE_SIDEBAR_TOGGLE_ID)!;
        const focus = opener.focus.bind(opener);
        // Happy DOM does not enforce the browser's visibility requirement for focus.
        vi.spyOn(opener, 'focus').mockImplementation((options) => {
            if (opener.style.visibility !== 'hidden') {
                focus(options);
            }
        });

        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        // The app bar commits the opener's visibility after the sidebar closes.
        queueMicrotask(() => {
            opener.style.visibility = 'visible';
        });

        await waitFor(() => expect(document.activeElement).toBe(opener));
        expect($isBrowseSidebarOpen.get()).toBe(false);
    });

    it.each([
        { primaryTargetSelector: undefined, reopenBeforeSkip: false },
        { primaryTargetSelector: PRIMARY_CONTENT_FOCUS_SELECTOR, reopenBeforeSkip: false },
        { primaryTargetSelector: PRIMARY_CONTENT_FOCUS_SELECTOR, reopenBeforeSkip: true },
    ])(
        'keeps skip-to-content focus after the phone sidebar closes (selector: $primaryTargetSelector, reopened: $reopenBeforeSkip)',
        async ({ primaryTargetSelector, reopenBeforeSkip }) => {
            setBrowseSidebarOpen(true);
            await render(
                <>
                    <SkipToContent
                        targetId={BROWSE_MAIN_ID}
                        primaryTargetSelector={primaryTargetSelector}
                        onBeforeFocus={() => setBrowseSidebarOpen(false)}
                    />
                    <BrowseSidebar />
                    <button id={BROWSE_SIDEBAR_TOGGLE_ID}>Open sidebar</button>
                    <SidebarWidgetPanels />
                </>,
            );
            const openerFocus = vi.spyOn(screen.getByRole('button', { name: 'Open sidebar' }), 'focus');
            const main = document.getElementById(BROWSE_MAIN_ID)!;
            const primary = main.querySelector<HTMLElement>(PRIMARY_CONTENT_FOCUS_SELECTOR)!;
            const rect = new DOMRect(0, 0, 300, 40);
            vi.spyOn(primary, 'getBoundingClientRect').mockReturnValue(rect);
            vi.spyOn(primary, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
            expect(main.hasAttribute('inert')).toBe(true);
            await waitFor(() =>
                expect(document.activeElement).toBe(screen.getByRole('button', { name: 'tooltip.sidebar.close' })),
            );

            if (reopenBeforeSkip) {
                fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
                act(() => setBrowseSidebarOpen(true));
                await waitFor(() =>
                    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'tooltip.sidebar.close' })),
                );
                openerFocus.mockClear();
            }

            fireEvent.click(screen.getByRole('link', { name: 'wcag.skipToContent' }));
            // The skip-link observer runs before the sidebar's passive close effect.
            await new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)));
            });

            const destination = primaryTargetSelector ? screen.getByRole('button', { name: 'Primary content' }) : main;
            await waitFor(() => expect(document.activeElement).toBe(destination));
            expect($isBrowseSidebarOpen.get()).toBe(false);
            expect(main.hasAttribute('inert')).toBe(false);
            expect(openerFocus).not.toHaveBeenCalled();
        },
    );

    it('preserves the focused widget button when resizing from phone to desktop', async () => {
        mocks.widgets = [
            createWidget('studio:main', 'Content'),
            createWidget('plus:archive', 'Archive'),
            createWidget('studio:settings', 'Settings'),
        ];
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);
        const toolbar = screen.getByRole('toolbar');
        const archive = screen.getByRole('button', { name: 'Archive' });
        act(() => archive.focus());

        mocks.sm = true;
        await act(async () => rerender(<BrowseSidebar />));

        expect($isBrowseSidebarOpen.get()).toBe(false);
        expect(screen.getByRole('toolbar')).toBe(toolbar);
        expect(screen.getByRole('button', { name: 'Archive' })).toBe(archive);
        expect(document.activeElement).toBe(archive);
        expect(archive.tabIndex).toBe(0);
        fireEvent.keyDown(archive, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Settings' }));
    });

    it('uses Content as the desktop entry point when widgets load after the toolbar mounts', async () => {
        mocks.sm = true;
        mocks.widgets = [];
        const { rerender } = await render(<BrowseSidebar />);
        const toolbar = screen.getByRole('toolbar');

        mocks.widgets = [createWidget('studio:main', 'Content'), createWidget('studio:settings', 'Settings')];
        await act(async () => rerender(<BrowseSidebar />));

        const contentButton = screen.getByRole('button', { name: 'Content' });
        expect(screen.getByRole('toolbar')).toBe(toolbar);
        await waitFor(() => expect(Array.from(toolbar.querySelectorAll('[tabindex="0"]'))).toEqual([contentButton]));
    });

    it.each(['tooltip.sidebar.close', 'wcag.appbar.project.label'])(
        'moves focus from the removed phone control %s to the Content button on desktop',
        async (label) => {
            mocks.hasMultipleProjects = true;
            mocks.widgets = [
                createWidget('studio:main', 'Content'),
                createWidget('plus:archive', 'Archive'),
                createWidget('studio:settings', 'Settings'),
            ];
            setBrowseSidebarOpen(true);
            const { rerender } = await render(<BrowseSidebar />);
            const controlButton = screen.getByRole('button', { name: label });
            act(() => controlButton.focus());

            mocks.sm = true;
            await act(async () => rerender(<BrowseSidebar />));

            const contentButton = screen.getByRole('button', { name: 'Content' });
            expect(document.activeElement).toBe(contentButton);
            expect(Array.from(screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'))).toEqual([contentButton]);
            fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archive' }));
        },
    );

    it.each(['single-project', 'no-project'])('recovers focus when the project switcher becomes %s', async (mode) => {
        mocks.hasMultipleProjects = true;
        setBrowseSidebarOpen(true);
        const { rerender } = await render(<BrowseSidebar />);
        const switcher = screen.getByRole('button', { name: 'wcag.appbar.project.label' });
        act(() => switcher.focus());

        mocks.hasMultipleProjects = false;
        mocks.noProjectMode = mode === 'no-project';
        await act(async () => rerender(<BrowseSidebar />));

        const closeButton = screen.getByRole('button', { name: 'tooltip.sidebar.close' });
        expect(document.activeElement).toBe(closeButton);
        expect(Array.from(screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'))).toEqual([closeButton]);

        mocks.hasMultipleProjects = true;
        mocks.noProjectMode = false;
        await act(async () => rerender(<BrowseSidebar />));
        expect(document.activeElement).toBe(closeButton);
        expect(Array.from(screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'))).toEqual([closeButton]);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'wcag.appbar.project.label' }));
    });

    it.each(['single-project', 'no-project', 'desktop'])(
        'repairs the sidebar entry point without stealing dialog focus when the switcher becomes %s',
        async (mode) => {
            mocks.hasMultipleProjects = true;
            setBrowseSidebarOpen(true);
            const { rerender } = await render(<BrowseSidebar />);
            act(() => screen.getByRole('button', { name: 'wcag.appbar.project.label' }).focus());
            await render(
                <div role="dialog" aria-label="Project selection">
                    <button>Dialog action</button>
                </div>,
            );
            const dialogButton = screen.getByRole('button', { name: 'Dialog action' });
            act(() => dialogButton.focus());

            mocks.hasMultipleProjects = mode === 'desktop';
            mocks.noProjectMode = mode === 'no-project';
            mocks.sm = mode === 'desktop';
            await act(async () => rerender(<BrowseSidebar />));

            expect(document.activeElement).toBe(dialogButton);
            const entry = screen.getByRole('button', {
                name: mode === 'desktop' ? 'Content' : 'tooltip.sidebar.close',
            });
            await waitFor(() =>
                expect(Array.from(screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'))).toEqual([entry]),
            );
        },
    );

    it('shows the complete desktop version tooltip on hover and keyboard focus', async () => {
        mocks.sm = true;
        mocks.appVersion = '6.15.10-SNAPSHOT';
        await render(<BrowseSidebar />);
        const versionItem = screen.getByText('v6.15.10', { selector: 'p' });

        expect(versionItem.tabIndex).toBe(-1);
        expect(screen.queryByRole('grid')).toBeNull();
        fireEvent.mouseEnter(versionItem);
        await waitFor(() =>
            expect(document.querySelector('[data-component="Tooltip.Content"]')?.textContent).toBe('v6.15.10'),
        );

        fireEvent.mouseLeave(versionItem);
        await waitFor(() => expect(document.querySelector('[data-component="Tooltip.Content"]')).toBeNull());

        act(() => screen.getByRole('button', { name: 'Content' }).focus());
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Settings' }));
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(versionItem);
        await waitFor(() =>
            expect(document.querySelector('[data-component="Tooltip.Content"]')?.textContent).toBe('v6.15.10'),
        );
    });

    it('keeps the phone version outside toolbar navigation', async () => {
        setBrowseSidebarOpen(true);
        await render(<BrowseSidebar />);

        expect(document.querySelector('[data-sidebar-version]')).toBeNull();
        expect(screen.getByRole('button', { name: 'Settings' }).textContent).toContain('v6.1.0');
    });

    it('resets the toolbar entry point when the focused desktop version is removed on phone', async () => {
        mocks.sm = true;
        const { rerender } = await render(<BrowseSidebar />);
        act(() => screen.getByText('v6.1.0', { selector: 'p' }).focus());

        mocks.sm = false;
        await act(async () => rerender(<BrowseSidebar />));
        expect($isBrowseSidebarOpen.get()).toBe(false);
        act(() => setBrowseSidebarOpen(true));

        expect(document.querySelector('[data-sidebar-version]')).toBeNull();
        const closeButton = await screen.findByRole('button', { name: 'tooltip.sidebar.close' });
        await waitFor(() => expect(document.activeElement).toBe(closeButton));
        expect(Array.from(screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'))).toEqual([closeButton]);
    });
});
