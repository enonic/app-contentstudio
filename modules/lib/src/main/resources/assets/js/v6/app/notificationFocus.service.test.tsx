import { Toast } from '@enonic/ui';
import { NotificationList } from '@enonic/ui-kit';
import { createNotifications } from '@enonic/ui-utils';
import { act, cleanup, fireEvent, render, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bindEditorTabNavigation } from '../features/shared/form/input-types/html-area/editorIframeNavigation';
import { start, stop } from './notificationFocus.service';

vi.unmock('@enonic/ui');

const disposers: (() => void)[] = [];
let origin: HTMLInputElement;

function showNotification({ legacy = false, link = false, action = false } = {}) {
    const container = document.createElement('div');
    document.body.appendChild(container);
    disposers.push(() => container.remove());
    render(
        <div {...(legacy ? { className: 'notification-container' } : { 'data-component': 'NotificationList' })}>
            <Toast data-component={legacy ? 'Notification' : 'Toast'} open withClose>
                <Toast.Description>
                    Saved
                    {link && <Toast.Link href="#details">Details</Toast.Link>}
                </Toast.Description>
                {action && <Toast.Button>Open item</Toast.Button>}
            </Toast>
        </div>,
        { container },
    );
    const { getByRole } = within(container);
    const toast = container.querySelector<HTMLElement>('[data-toast-root]')!;
    if (legacy) {
        // Model a notification from the older UI, whose controls participated in native Tab order.
        toast.removeAttribute('data-toast-root');
        toast.tabIndex = -1;
        toast.querySelectorAll<HTMLElement>('a, button').forEach((element) => {
            element.tabIndex = 0;
        });
    }
    return {
        toast,
        container,
        close: getByRole('button', { name: 'Close notification' }),
        link: link ? getByRole('link', { name: 'Details' }) : undefined,
        action: action ? getByRole('button', { name: 'Open item' }) : undefined,
    };
}

function pressTab(options: KeyboardEventInit = {}): boolean {
    return fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', ...options });
}

function focusEditor() {
    const wrapper = document.createElement('div');
    const frame = document.createElement('iframe');
    frame.srcdoc = '<!doctype html><html><body contenteditable="true"><p tabindex="0">Unsaved text</p></body></html>';
    wrapper.appendChild(frame);
    document.body.appendChild(wrapper);
    const body = frame.contentDocument?.body;
    const editable = body?.querySelector<HTMLElement>('p');
    if (!body || !editable) {
        throw new Error('Editor iframe was not initialized');
    }
    const unbind = bindEditorTabNavigation(body, wrapper);
    disposers.push(() => {
        unbind();
        wrapper.remove();
    });
    editable.focus();
    return { editable, unbind };
}

beforeEach(() => {
    // Happy DOM cannot model WAAPI cancellation reliably; browser stories exercise the real perimeter animation.
    vi.spyOn(Element.prototype, 'animate').mockReturnValue({ cancel: vi.fn() } as unknown as Animation);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 30));
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
        new DOMRect(0, 0, 100, 30),
    ] as unknown as DOMRectList);
    origin = document.createElement('input');
    document.body.appendChild(origin);
    origin.focus();
    start();
});

afterEach(() => {
    stop();
    cleanup();
    disposers.splice(0).forEach((dispose) => dispose());
    origin.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('notification focus', () => {
    it('enters a modern toast body, enters its action with Right and returns to the page on Tab', () => {
        const notification = showNotification({ action: true });
        expect(document.activeElement).toBe(origin);
        expect(pressTab()).toBe(false);
        expect(document.activeElement).toBe(notification.toast);
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(notification.action);
        expect(pressTab()).toBe(false);
        expect(document.activeElement).toBe(origin);
        expect(pressTab()).toBe(true);
    });

    it('preserves legacy action-first navigation until its component is upgraded', () => {
        const notification = showNotification({ legacy: true, action: true });
        for (const target of [notification.action, notification.close]) {
            pressTab();
            expect(document.activeElement).toBe(target);
        }
        pressTab({ shiftKey: true });
        expect(document.activeElement).toBe(notification.action);
        pressTab();
        pressTab();
        expect(document.activeElement).toBe(origin);
    });

    it('enters the body before a link and other actions', () => {
        const notification = showNotification({ link: true, action: true });
        pressTab();
        expect(document.activeElement).toBe(notification.toast);
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(notification.link);
    });

    it('leaves later native visits to the component after the next-Tab detour', () => {
        const notification = showNotification({ action: true });
        pressTab();
        pressTab();
        expect(document.activeElement).toBe(origin);
        notification.action.focus();
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(notification.toast);
        notification.close.focus();
        expect(pressTab({ shiftKey: true })).toBe(true);
        expect(document.activeElement).toBe(notification.toast);
    });

    it('enters the body before Close when no action is provided', () => {
        const notification = showNotification();
        pressTab();
        expect(document.activeElement).toBe(notification.toast);
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(notification.close);
    });

    it('skips removed and hidden notifications', () => {
        showNotification().container.remove();
        showNotification().container.hidden = true;
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(origin);
    });

    it('skips an unavailable link when entering controls', () => {
        const notification = showNotification({ link: true });
        notification.link.hidden = true;
        pressTab();
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(notification.close);
    });

    it('enters the latest toast and allows native Tab across separate stacks while preserving the page origin', () => {
        const first = showNotification();
        const second = showNotification({ link: true });
        pressTab();
        expect(document.activeElement).toBe(second.toast);
        expect(pressTab({ shiftKey: true })).toBe(true);
        // Happy DOM has no native Tab default action; reproduce the browser's focus transition.
        first.toast.focus();
        expect(document.activeElement).toBe(first.toast);
        fireEvent.keyDown(first.toast, { key: 'ArrowRight' });
        expect(pressTab()).toBe(true);
        second.toast.focus();
        expect(document.activeElement).toBe(second.toast);
        pressTab();
        expect(document.activeElement).toBe(origin);
        expect(pressTab()).toBe(true);
    });

    it('returns to the page from the first toast on Shift+Tab', () => {
        const notification = showNotification({ action: true });
        pressTab();
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        pressTab({ shiftKey: true });
        expect(document.activeElement).toBe(origin);
    });

    it('preserves action-first entry when a modern toast is followed by a legacy notification', () => {
        const modern = showNotification();
        const legacy = showNotification({ legacy: true, action: true });
        // Mark the older component visited so the next-Tab detour starts on the modern toast.
        legacy.action.focus();
        origin.focus();
        pressTab();
        expect(document.activeElement).toBe(modern.toast);
        pressTab();
        expect(document.activeElement).toBe(legacy.action);
        pressTab();
        expect(document.activeElement).toBe(legacy.close);
        pressTab();
        expect(document.activeElement).toBe(origin);
    });

    it('delegates Tab within the toolkit stack and preserves the page entry across toast bodies', async () => {
        const store = createNotifications();
        store.notify('info', 'First', { autoHide: false });
        store.notify('info', 'Second', {
            autoHide: false,
            actions: [
                {
                    label: 'Undo',
                    onClick: () => {},
                },
            ],
        });
        const view = render(<NotificationList notifications={store} />);
        const [first, second] = view.getAllByRole('status');

        pressTab();
        expect(document.activeElement).toBe(second);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(view.getByRole('button', { name: 'Undo' }));
        expect(pressTab({ shiftKey: true })).toBe(true);
        first.focus();
        expect(document.activeElement).toBe(first);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(pressTab()).toBe(true);
        second.focus();
        expect(document.activeElement).toBe(second);
        pressTab();
        expect(document.activeElement).toBe(origin);
        // Both were visited during the same detour; neither is injected a second time.
        expect(pressTab()).toBe(true);
        store.clear();
    });

    it('hands toolkit keyboard dismissal to the neighboring body and finally the page entry', async () => {
        const store = createNotifications();
        store.notify('info', 'First', { autoHide: false });
        store.notify('info', 'Second', { autoHide: false });
        const view = render(<NotificationList notifications={store} />);
        const [first, second] = view.getAllByRole('status');

        pressTab();
        expect(document.activeElement).toBe(second);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        fireEvent.click(document.activeElement!, { detail: 0 });
        expect(document.activeElement).toBe(first);
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        fireEvent.click(document.activeElement!, { detail: 0 });
        expect(view.queryAllByRole('status')).toHaveLength(0);
        expect(document.activeElement).toBe(origin);
    });

    it('pauses the store-owned countdown on body focus and keeps a Space pause after returning to the page', async () => {
        vi.useFakeTimers();
        const store = createNotifications();
        store.notify('info', 'Saved', { lifetimeMs: 5000 });
        const view = render(<NotificationList notifications={store} />);
        await act(() => {
            vi.advanceTimersByTime(1000);
        });

        pressTab();
        const toast = view.getByRole('status');
        expect(document.activeElement).toBe(toast);
        expect(store.getCountdown(1)?.remainingMs).toBe(4000);
        expect(toast.querySelector('[data-component="Toast.Progress"]')?.getAttribute('data-paused')).toBe('true');
        fireEvent.keyDown(document.activeElement!, { key: ' ' });
        pressTab();
        expect(document.activeElement).toBe(origin);
        await act(() => {
            vi.advanceTimersByTime(10000);
        });
        expect(store.notifications.get()).toHaveLength(1);
        toast.focus();
        fireEvent.keyDown(document.activeElement!, { key: ' ' });
        await act(() => {
            vi.advanceTimersByTime(4000);
        });
        expect(store.notifications.get()).toHaveLength(0);
    });

    it('leaves Tab handling to a focus trap that rejects the toast', () => {
        const notification = showNotification();
        vi.spyOn(notification.toast, 'focus').mockImplementation(() => {});
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(origin);
    });

    it('captures HTMLArea Tab before editor handlers and enters the toast body', () => {
        const { editable } = focusEditor();
        editable.addEventListener('keydown', (event) => event.stopPropagation());
        const notification = showNotification({ action: true });
        expect(fireEvent.keyDown(editable, { key: 'Tab' })).toBe(false);
        expect(document.activeElement).toBe(notification.toast);
        fireEvent.keyDown(notification.toast, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(notification.action);
        expect(editable.textContent).toBe('Unsaved text');
    });

    it('leaves modified shortcuts in HTMLArea alone', () => {
        const { editable } = focusEditor();
        showNotification({ action: true });
        expect(fireEvent.keyDown(editable, { key: 'Tab', ctrlKey: true })).toBe(true);
        expect(editable.ownerDocument.activeElement).toBe(editable);
    });

    it('preserves backward row navigation from HTMLArea', () => {
        const { editable } = focusEditor();
        showNotification({ action: true });
        fireEvent.keyDown(editable, { key: 'Tab', shiftKey: true });
        expect(document.activeElement).toBe(origin);
    });

    it('stops forwarding an editor body when its binding is cleaned up', () => {
        const { editable, unbind } = focusEditor();
        const notification = showNotification({ action: true });
        unbind();
        expect(fireEvent.keyDown(editable, { key: 'Tab' })).toBe(true);
        expect(document.activeElement).not.toBe(notification.toast);
    });
});
