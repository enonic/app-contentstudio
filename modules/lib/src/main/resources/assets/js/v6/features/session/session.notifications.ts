import { createNotifications, type NotificationAction } from '@enonic/ui-utils';
import { i18n } from '../../shared/i18n';
import { renewSession, signIn } from './session.service';
import { $session, type SessionState } from './session.store';

// A dedicated visible slot keeps the expiry warning out of the ordinary toast queue.
export const sessionNotifications = createNotifications();

let unsubscribe: (() => void) | undefined;
let dismiss: (() => void) | undefined;
let shown: string | undefined;

function action(label: string, run: () => void): NotificationAction {
    return {
        label: i18n(label),
        onClick: () => {
            run();
            // NotificationList dismisses an action's toast. Keep recovery available while sign-in is open.
            queueMicrotask(() => {
                if (unsubscribe && !dismiss) {
                    shown = undefined;
                    update($session.get());
                }
            });
        },
    };
}

function update({ status, busy, error }: SessionState): void {
    const next = status === 'active' ? undefined : `${status}:${busy}:${error ?? ''}`;
    if (shown === next) {
        return;
    }
    shown = next;
    dismiss?.();
    if (!next) {
        return;
    }

    const expired = status === 'expired';
    const message = [i18n(expired ? 'session.expired' : 'session.warning')];
    if (error) {
        message.push(i18n(error));
    } else if (busy) {
        message.push(i18n('session.working'));
    }

    const actions = busy
        ? []
        : [expired ? action('session.signIn', signIn) : action('session.continue', () => void renewSession())];

    dismiss = sessionNotifications.notify(expired || error ? 'error' : 'warning', message.join(' '), {
        autoHide: false,
        actions,
        onClose: () => {
            dismiss = undefined;
        },
    });
}

export function startSessionNotifications(): void {
    if (!unsubscribe) {
        unsubscribe = $session.subscribe(update);
    }
}

export function stopSessionNotifications(): void {
    unsubscribe?.();
    unsubscribe = undefined;
    dismiss?.();
    dismiss = undefined;
    shown = undefined;
}
