import { getIsElementVisible } from '../shared/lib/dom/getIsElementVisible';

const NOTIFICATION_SELECTOR =
    '[data-component="NotificationList"] [data-component="Toast"], ' +
    '.notification-container [data-component="Notification"]';

const TARGET_SELECTORS = ['a[href]', '[data-component="Toast.Button"]', '[data-component="Toast.Close"]'];

let started = false;
let visited = new WeakSet<HTMLElement>();
let enteredFrom = new WeakMap<HTMLElement, HTMLElement | undefined>();

function isAvailable(element: HTMLElement): boolean {
    return (
        element.isConnected &&
        element.tabIndex >= 0 &&
        !element.matches(':disabled, [aria-disabled="true"]') &&
        !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
        getIsElementVisible(element)
    );
}

function getFocusTargets(notification: HTMLElement): HTMLElement[] {
    if (notification.hasAttribute('data-toast-root') && isAvailable(notification)) {
        return [notification];
    }
    return [
        ...new Set(
            TARGET_SELECTORS.flatMap((selector) => Array.from(notification.querySelectorAll<HTMLElement>(selector))),
        ),
    ].filter(isAvailable);
}

function focus(event: KeyboardEvent, target: HTMLElement | undefined): boolean {
    target?.focus({ preventScroll: true });
    if (!target || document.activeElement !== target) {
        return false;
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
}

function returnToPage(event: KeyboardEvent, notification: HTMLElement): void {
    const origin = enteredFrom.get(notification);
    enteredFrom.delete(notification);
    if (origin && isAvailable(origin) && focus(event, origin)) {
        return;
    }

    const candidates = Array.from(
        document.querySelectorAll<HTMLElement>(
            'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
        ),
    ).filter((element) => !element.closest(NOTIFICATION_SELECTOR) && isAvailable(element));
    if (event.shiftKey) {
        candidates.reverse();
    }
    const direction = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    focus(
        event,
        candidates.find((element) => notification.compareDocumentPosition(element) & direction) ?? candidates[0],
    );
}

function handleFocusIn(event: FocusEvent): void {
    if (event.target instanceof HTMLElement) {
        const notification = event.target.closest<HTMLElement>(NOTIFICATION_SELECTOR);
        if (notification) {
            visited.add(notification);
            const previous =
                event.relatedTarget instanceof HTMLElement
                    ? event.relatedTarget.closest<HTMLElement>(NOTIFICATION_SELECTOR)
                    : null;
            if (previous && previous !== notification && enteredFrom.has(previous)) {
                enteredFrom.set(notification, enteredFrom.get(previous));
                enteredFrom.delete(previous);
            } else if (!(event.relatedTarget instanceof HTMLElement) || !notification.contains(event.relatedTarget)) {
                enteredFrom.delete(notification);
            }
        }
    }
}

function handleKeyDown(event: KeyboardEvent): void {
    if (
        event.key !== 'Tab' ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.isComposing ||
        event.defaultPrevented
    ) {
        return;
    }

    const active = document.activeElement;
    const current = active instanceof HTMLElement ? active.closest<HTMLElement>(NOTIFICATION_SELECTOR) : null;
    if (current) {
        // Only reorder the injected detour; native visits keep the browser's tab order.
        if (!enteredFrom.has(current)) {
            return;
        }
        if (current.hasAttribute('data-toast-root')) {
            const notifications = Array.from(document.querySelectorAll<HTMLElement>(NOTIFICATION_SELECTOR)).filter(
                (notification) => getFocusTargets(notification).length > 0,
            );
            const index = notifications.indexOf(current);
            const next = notifications[index + (event.shiftKey ? -1 : 1)];
            if (next) {
                // Modern toast bodies follow native Tab order, including across separately mounted stacks.
                // Keep the older notification's action-first detour until that component is upgraded.
                if (!next.hasAttribute('data-toast-root')) {
                    focus(event, getFocusTargets(next)[0]);
                }
                return;
            }
            returnToPage(event, current);
            return;
        }
        const targets = getFocusTargets(current);
        const index = targets.indexOf(active as HTMLElement);
        const next = targets[index + (event.shiftKey ? -1 : 1)];
        if (next) {
            focus(event, next);
        } else {
            returnToPage(event, current);
        }
        return;
    }
    if (event.shiftKey) {
        return;
    }

    const notifications = Array.from(document.querySelectorAll<HTMLElement>(NOTIFICATION_SELECTOR)).reverse();
    for (const notification of notifications) {
        if (visited.has(notification)) {
            continue;
        }

        const target = getFocusTargets(notification)[0];
        if (!target) {
            continue;
        }

        // A modal focus trap may reject the target; leave its Tab handling in control.
        if (focus(event, target)) {
            visited.add(notification);
            enteredFrom.set(notification, active instanceof HTMLElement ? active : undefined);
            return;
        }
    }
}

/** Makes each new toast the next forward Tab stop without interrupting the current interaction. */
export function start(): void {
    if (started) {
        return;
    }

    started = true;
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('focusin', handleFocusIn);
}

export function stop(): void {
    window.removeEventListener('keydown', handleKeyDown, true);
    window.removeEventListener('focusin', handleFocusIn);
    visited = new WeakSet();
    enteredFrom = new WeakMap();
    started = false;
}
