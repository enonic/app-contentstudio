import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPhrases } from '../i18n';
import { PRIMARY_CONTENT_FOCUS_SELECTOR } from '../lib/dom/mainContent';
import { SkipToContent } from './SkipToContent';

function makeVisible(element: HTMLElement): void {
    const rect = new DOMRect(0, 0, 300, 400);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(element, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
}

describe('SkipToContent', () => {
    beforeEach(() => {
        setPhrases({ 'wcag.skipToContent': 'Skip to content' });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('focuses main without navigating or adding a regular tab stop', () => {
        render(
            <>
                <SkipToContent targetId="content" />
                <main id="content" tabIndex={-1}>
                    <button type="button">First content control</button>
                </main>
            </>,
        );
        const main = screen.getByRole('main');
        const focus = vi.spyOn(main, 'focus');
        const href = window.location.href;

        expect(document.activeElement).not.toBe(main);
        const defaultAllowed = fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(defaultAllowed).toBe(false);
        expect(window.location.href).toBe(href);
        expect(document.activeElement).toBe(main);
        expect(main.tabIndex).toBe(-1);
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('makes main focusable only for skip navigation until focus leaves', () => {
        render(
            <>
                <SkipToContent targetId="content" />
                <main id="content">
                    <button type="button">First content control</button>
                </main>
            </>,
        );
        const main = screen.getByRole('main');
        const link = screen.getByRole('link', { name: 'Skip to content' });
        const control = screen.getByRole('button', { name: 'First content control' });

        expect(main.hasAttribute('tabindex')).toBe(false);

        for (let activation = 0; activation < 2; activation++) {
            fireEvent.click(link);
            expect(document.activeElement).toBe(main);
            expect(main.getAttribute('tabindex')).toBe('-1');

            control.focus();
            expect(document.activeElement).toBe(control);
            expect(main.hasAttribute('tabindex')).toBe(false);
        }
    });

    it('removes temporary tabindex when main cannot receive focus', () => {
        render(
            <>
                <SkipToContent targetId="content" />
                <main id="content" />
            </>,
        );
        const main = screen.getByRole('main');
        vi.spyOn(main, 'focus').mockImplementation(() => undefined);

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(main.hasAttribute('tabindex')).toBe(false);
    });

    it('preserves an existing tabindex when focus leaves main', () => {
        render(
            <>
                <SkipToContent targetId="content" />
                <main id="content" tabIndex={-1}>
                    <button type="button">First content control</button>
                </main>
            </>,
        );

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
        screen.getByRole('button', { name: 'First content control' }).focus();

        expect(screen.getByRole('main').getAttribute('tabindex')).toBe('-1');
    });

    it.each(['Content browser', 'Archive content', 'Settings tree'])(
        'focuses the %s keyboard container and preserves its active item and selection',
        (label) => {
            render(
                <>
                    <SkipToContent targetId="content" primaryTargetSelector={PRIMARY_CONTENT_FOCUS_SELECTOR} />
                    <main id="content" tabIndex={-1}>
                        <button type="button">Toolbar action</button>
                        <div
                            role="tree"
                            aria-label={label}
                            aria-activedescendant="active-item"
                            tabIndex={0}
                            data-primary-content-focus
                        >
                            <div role="treeitem" id="active-item" aria-selected="true">
                                Active item
                            </div>
                        </div>
                    </main>
                </>,
            );
            const tree = screen.getByRole('tree', { name: label });
            makeVisible(tree);
            const focus = vi.spyOn(tree, 'focus');
            const href = window.location.href;

            fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

            expect(document.activeElement).toBe(tree);
            expect(focus).toHaveBeenCalledWith({ preventScroll: true });
            expect(tree.getAttribute('aria-activedescendant')).toBe('active-item');
            expect(screen.getByRole('treeitem').getAttribute('aria-selected')).toBe('true');
            expect(window.location.href).toBe(href);
        },
    );

    it('keeps focusing the main when primary targeting is not enabled', () => {
        render(
            <>
                <SkipToContent targetId="content" />
                <main id="content" tabIndex={-1}>
                    <div role="tree" tabIndex={0} data-primary-content-focus />
                </main>
            </>,
        );
        makeVisible(screen.getByRole('tree'));

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(document.activeElement).toBe(screen.getByRole('main'));
    });

    it('skips a mounted inactive view and focuses the active view tree', () => {
        render(
            <>
                <SkipToContent targetId="content" primaryTargetSelector={PRIMARY_CONTENT_FOCUS_SELECTOR} />
                <main id="content" tabIndex={-1}>
                    <div hidden>
                        <div role="tree" aria-label="Content browser" tabIndex={0} data-primary-content-focus />
                    </div>
                    <div role="tree" aria-label="Archive content" tabIndex={0} data-primary-content-focus />
                </main>
            </>,
        );
        const inactiveTree = document.querySelector<HTMLElement>('[hidden] [role="tree"]');
        const activeTree = screen.getByRole('tree', { name: 'Archive content' });
        makeVisible(inactiveTree);
        makeVisible(activeTree);

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(document.activeElement).toBe(activeTree);
    });

    it('keeps an unmarked tree out of the primary focus contract', () => {
        render(
            <>
                <SkipToContent targetId="content" primaryTargetSelector={PRIMARY_CONTENT_FOCUS_SELECTOR} />
                <main id="content" tabIndex={-1}>
                    <div role="tree" tabIndex={0} />
                </main>
            </>,
        );
        makeVisible(screen.getByRole('tree'));

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(document.activeElement).toBe(screen.getByRole('main'));
    });

    it.each(['hidden', 'inert', 'aria-hidden', 'data-primary-content-hidden', 'display-none', 'unmeasured'])(
        'falls back to main when the primary target is unavailable: %s',
        (unavailable) => {
            render(
                <>
                    <SkipToContent targetId="content" primaryTargetSelector={PRIMARY_CONTENT_FOCUS_SELECTOR} />
                    <main id="content" tabIndex={-1}>
                        <div>
                            <div role="tree" tabIndex={0} data-primary-content-focus />
                        </div>
                    </main>
                </>,
            );
            const tree = screen.getByRole('tree');
            if (unavailable !== 'unmeasured') makeVisible(tree);
            if (unavailable === 'display-none') {
                tree.style.display = 'none';
            } else if (unavailable !== 'unmeasured') {
                tree.parentElement.setAttribute(unavailable, 'true');
            }

            fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

            expect(document.activeElement).toBe(screen.getByRole('main'));
        },
    );

    it('falls back to main when focusing the marked element fails', () => {
        render(
            <>
                <SkipToContent targetId="content" primaryTargetSelector={PRIMARY_CONTENT_FOCUS_SELECTOR} />
                <main id="content" tabIndex={-1}>
                    <div data-primary-content-focus>Not a focusable control</div>
                </main>
            </>,
        );
        const primaryTarget = screen.getByText('Not a focusable control');
        makeVisible(primaryTarget);
        vi.spyOn(primaryTarget, 'focus').mockImplementation(() => undefined);

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(document.activeElement).toBe(screen.getByRole('main'));
    });

    it('waits for the sidebar to stop making the destination inert', async () => {
        const onBeforeFocus = vi.fn();
        render(
            <>
                <SkipToContent targetId="content" onBeforeFocus={onBeforeFocus} />
                <div inert>
                    <main id="content" tabIndex={-1} />
                </div>
            </>,
        );
        const main = document.getElementById('content');
        const focus = vi.spyOn(main, 'focus');

        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
        expect(onBeforeFocus).toHaveBeenCalledOnce();
        expect(focus).not.toHaveBeenCalled();

        main.parentElement.removeAttribute('inert');
        await waitFor(() => expect(document.activeElement).toBe(main));
    });

    it('waits for a lazily mounted destination', async () => {
        const { rerender } = render(
            <div>
                <SkipToContent targetId="content" />
            </div>,
        );
        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

        rerender(
            <div>
                <SkipToContent targetId="content" />
                <main id="content" tabIndex={-1} />
            </div>,
        );

        await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')));
    });

    it.each([false, true])(
        'cancels pending focus when another control is selected (already focused: %s)',
        async (focused) => {
            render(
                <>
                    <SkipToContent targetId="content" />
                    <button type="button">Other control</button>
                    <main id="content" tabIndex={-1} hidden />
                </>,
            );
            const link = screen.getByRole('link', { name: 'Skip to content' });
            const other = screen.getByRole('button', { name: 'Other control' });
            const main = document.getElementById('content');
            const focus = vi.spyOn(main, 'focus');

            if (focused) {
                link.focus();
            } else {
                expect(document.activeElement).not.toBe(link);
            }
            fireEvent.click(link);
            other.focus();
            await act(async () => main.removeAttribute('hidden'));

            expect(focus).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(other);
        },
    );

    it('cancels pending focus when unmounted', async () => {
        const { unmount } = render(<SkipToContent targetId="content" />);
        fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
        unmount();

        const main = document.createElement('main');
        main.id = 'content';
        main.tabIndex = -1;
        const focus = vi.spyOn(main, 'focus');
        await act(async () => {
            document.body.appendChild(main);
        });

        expect(focus).not.toHaveBeenCalled();
        main.remove();
    });
});
