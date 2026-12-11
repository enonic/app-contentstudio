import { Toast } from '@enonic/ui';
import { cleanup, fireEvent, render, within } from '@testing-library/preact';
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
    return {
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
});

describe('notification focus', () => {
    it.each([false, true])('visits action then Close and returns to the page (legacy: %s)', (legacy) => {
        const notification = showNotification({ legacy, action: true });
        expect(document.activeElement).toBe(origin);
        pressTab();
        expect(document.activeElement).toBe(notification.action);
        pressTab();
        expect(document.activeElement).toBe(notification.close);
        pressTab({ shiftKey: true });
        expect(document.activeElement).toBe(notification.action);
        pressTab();
        pressTab();
        expect(document.activeElement).toBe(origin);
        expect(pressTab()).toBe(true);
    });

    it('prioritizes a link before other actions and Close', () => {
        const notification = showNotification({ link: true, action: true });
        for (const target of [notification.link, notification.action, notification.close]) {
            expect(pressTab()).toBe(false);
            expect(document.activeElement).toBe(target);
        }
    });

    it('allows native navigation out of a persistent toast after its next-Tab detour', () => {
        const notification = showNotification({ action: true });
        pressTab();
        pressTab();
        pressTab();
        expect(document.activeElement).toBe(origin);

        // Happy DOM does not implement native Tab navigation; enter the toast as the browser would.
        notification.action.focus();
        expect(pressTab()).toBe(true);
        notification.close.focus();
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(notification.close);

        notification.action.focus();
        expect(pressTab({ shiftKey: true })).toBe(true);
    });

    it('goes straight to Close without an action', () => {
        const notification = showNotification();
        pressTab();
        expect(document.activeElement).toBe(notification.close);
    });

    it('skips removed and hidden notifications', () => {
        showNotification().container.remove();
        showNotification().container.hidden = true;
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(origin);
    });

    it('falls back to Close when its link is unavailable', () => {
        const notification = showNotification({ link: true });
        notification.link.hidden = true;
        pressTab();
        expect(document.activeElement).toBe(notification.close);
    });

    it('visits the latest notification first and each notification only once', () => {
        const first = showNotification();
        const second = showNotification({ link: true });
        for (const target of [second.link, second.close, origin, first.close, origin]) {
            expect(pressTab()).toBe(false);
            expect(document.activeElement).toBe(target);
        }
        expect(pressTab()).toBe(true);
    });

    it('leaves Tab handling to a focus trap that rejects the toast', () => {
        const notification = showNotification();
        vi.spyOn(notification.close, 'focus').mockImplementation(() => {});
        expect(pressTab()).toBe(true);
        expect(document.activeElement).toBe(origin);
    });

    it('captures HTMLArea Tab before editor handlers and visits action then Close', () => {
        const { editable } = focusEditor();
        editable.addEventListener('keydown', (event) => event.stopPropagation());
        const notification = showNotification({ action: true });
        expect(fireEvent.keyDown(editable, { key: 'Tab' })).toBe(false);
        expect(document.activeElement).toBe(notification.action);
        pressTab();
        expect(document.activeElement).toBe(notification.close);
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
        expect(document.activeElement).not.toBe(notification.action);
    });
});
