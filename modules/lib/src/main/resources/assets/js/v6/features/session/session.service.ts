import { $config } from '../../shared/config/config.store';
import { i18n } from '../../shared/i18n';
import type { PrincipalJson } from '../../shared/lib/cms/security/principal';
import { getCmsRestUri } from '../../shared/lib/url/cms';
import { $session, markSessionExpired } from './session.store';

export type SessionSnapshot = { user: PrincipalJson; principals: PrincipalJson[]; timeoutMs: number };
type TimingMessage = { userKey: string; expiresAt: number; renewed: boolean };

const WARNING_MS = 60_000;
let expiresAt = 0;
let timeoutMs = 0;
let expectedUserKey: string;
let stopMonitoring: (() => void) | undefined;
let restoreSession: (snapshot: SessionSnapshot) => void | Promise<void>;
let channel: BroadcastChannel | undefined;
let loginWindow: Window | null = null;
let generation = 0;
let pending: Promise<void> | undefined;
let renewalController: AbortController | undefined;

function tick(): void {
    if (!expiresAt || $session.get().status === 'expired') {
        return;
    }
    const remaining = Math.max(0, expiresAt - Date.now());
    if (remaining === 0) {
        markSessionExpired();
    } else {
        const status = remaining <= WARNING_MS ? 'warning' : 'active';
        const previous = $session.get();
        $session.set({
            ...previous,
            status,
            remainingSeconds: Math.ceil(remaining / 1000),
        });
    }
}

function recordActivity(startedAt: number, broadcast = true): void {
    if (!timeoutMs || $session.get().status === 'expired') {
        return;
    }
    expiresAt = Math.max(expiresAt, startedAt + timeoutMs);
    tick();
    if (broadcast) {
        channel?.postMessage({ userKey: expectedUserKey, expiresAt, renewed: false } satisfies TimingMessage);
    }
}

function isAuthenticatedRequest(url: string): boolean {
    try {
        const resolved = new URL(url, location.href);
        return resolved.origin === location.origin && resolved.pathname.startsWith(getCmsRestUri(''));
    } catch {
        return false;
    }
}

function observeRequests(): () => void {
    const originalFetch = window.fetch;
    const originalSend = XMLHttpRequest.prototype.send;
    const trackedFetch: typeof fetch = async (...args) => {
        // Only verification may use the shared cookie until the original account is confirmed.
        const input = args[0];
        const url = new URL(input instanceof Request ? input.url : String(input), location.href);
        if (!$session.get().verified && url.href !== new URL($config.get().sessionUrl, location.href).href) {
            throw new Error(i18n('session.error.user'));
        }
        const token = generation;
        const startedAt = Date.now();
        const response = await originalFetch.apply(window, args);
        if (token === generation && response.ok && !response.redirected && isAuthenticatedRequest(response.url)) {
            recordActivity(startedAt);
        }
        return response;
    };
    const trackedSend: typeof originalSend = function (this: XMLHttpRequest, ...args) {
        if (!$session.get().verified) {
            throw new Error(i18n('session.error.user'));
        }
        const token = generation;
        const startedAt = Date.now();
        this.addEventListener(
            'load',
            () => {
                if (
                    token === generation &&
                    this.status >= 200 &&
                    this.status < 300 &&
                    isAuthenticatedRequest(this.responseURL)
                ) {
                    recordActivity(startedAt);
                }
            },
            { once: true },
        );
        return originalSend.apply(this, args);
    };
    window.fetch = trackedFetch;
    XMLHttpRequest.prototype.send = trackedSend;
    return () => {
        if (window.fetch === trackedFetch) {
            window.fetch = originalFetch;
        }
        if (XMLHttpRequest.prototype.send === trackedSend) {
            XMLHttpRequest.prototype.send = originalSend;
        }
    };
}

/** Deliberate renewal or post-login verification, never background keep-alive polling. */
export function renewSession(broadcast = true): Promise<void> {
    if (pending) {
        return pending;
    }
    const token = generation;
    const startedAt = Date.now();
    const controller = new AbortController();
    renewalController = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    $session.setKey('busy', true);
    $session.setKey('error', undefined);
    pending = (async () => {
        try {
            const response = await fetch($config.get().sessionUrl, {
                method: 'POST',
                credentials: 'same-origin',
                redirect: 'manual',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: '{}',
                signal: controller.signal,
            });
            if (token !== generation) {
                return;
            }
            if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
                markSessionExpired();
                return;
            }
            if (!response.ok) {
                throw new Error('session.error.connection');
            }
            const snapshot = (await response.json()) as SessionSnapshot;
            if (token !== generation) {
                return;
            }
            if (snapshot.user?.key !== expectedUserKey) {
                markSessionExpired();
                $session.setKey('error', 'session.error.user');
                return;
            }
            if (!Number.isFinite(snapshot.timeoutMs) || snapshot.timeoutMs < 0 || !Array.isArray(snapshot.principals)) {
                throw new Error('session.error.connection');
            }
            // Recovery needs to fetch current content before the expired state is cleared.
            $session.setKey('verified', true);
            await restoreSession(snapshot);
            if (token !== generation) {
                return;
            }
            timeoutMs = snapshot.timeoutMs;
            expiresAt = timeoutMs ? startedAt + timeoutMs : 0;
            $session.set({
                status: 'active',
                verified: true,
                remainingSeconds: Math.ceil(timeoutMs / 1000),
                busy: false,
            });
            tick();
            if (broadcast) {
                channel?.postMessage({ userKey: expectedUserKey, expiresAt, renewed: true } satisfies TimingMessage);
            }
            loginWindow?.close();
            loginWindow = null;
        } catch {
            if (token === generation) {
                $session.setKey('error', 'session.error.connection');
            }
        } finally {
            clearTimeout(timeout);
            if (token === generation) {
                $session.setKey('busy', false);
                pending = undefined;
                renewalController = undefined;
            }
        }
    })();
    return pending;
}

export function signIn(): void {
    const url = new URL($config.get().toolUri, location.href);
    url.searchParams.set('sessionRecovery', 'true');
    loginWindow = window.open(url.href, 'contentstudio-session-recovery', 'popup,width=900,height=700');
    if (!loginWindow) {
        $session.setKey('error', 'session.error.popup');
    } else {
        loginWindow.focus();
    }
}

/** Completes only the sign-in window opened by signIn; the editor never navigates away. */
export function completeSessionRecovery(): boolean {
    if (new URL(location.href).searchParams.get('sessionRecovery') !== 'true' || !window.opener) {
        return false;
    }
    window.opener.postMessage({ type: 'contentstudio:session-restored' }, location.origin);
    window.close();
    return true;
}

export function startSessionMonitoring(onRestored: (snapshot: SessionSnapshot) => void | Promise<void>): void {
    if (stopMonitoring) {
        return;
    }
    generation++;
    restoreSession = onRestored;
    expectedUserKey = $config.get().user?.key;
    timeoutMs = $config.get().sessionTimeoutMs;
    // Navigation began before the server rendered config: this estimate errs on the early side.
    expiresAt = timeoutMs ? performance.timeOrigin + timeoutMs : 0;
    const stopObservingRequests = observeRequests();
    const onVisibility = () => {
        if (!document.hidden) {
            tick();
        }
    };
    const onFocus = () => {
        tick();
        // Some identity providers sever window.opener; returning to the editor still verifies sign-in.
        if (loginWindow) {
            void renewSession();
        }
    };
    const onMessage = (event: MessageEvent) => {
        if (
            event.origin === location.origin &&
            event.source === loginWindow &&
            event.data?.type === 'contentstudio:session-restored'
        ) {
            void renewSession();
        }
    };
    if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(`${$config.get().appId}:session`);
        channel.onmessage = ({ data }: MessageEvent<TimingMessage>) => {
            if (data?.userKey !== expectedUserKey || !Number.isFinite(data.expiresAt)) {
                return;
            }
            if (data.renewed && $session.get().status === 'expired') {
                void renewSession(false);
            } else if ($session.get().status !== 'expired' && data.expiresAt > expiresAt) {
                expiresAt = data.expiresAt;
                tick();
            }
        };
    }
    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('message', onMessage);
    stopMonitoring = () => {
        generation++;
        renewalController?.abort();
        renewalController = undefined;
        pending = undefined;
        clearInterval(interval);
        stopObservingRequests();
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('message', onMessage);
        channel?.close();
        channel = undefined;
        loginWindow?.close();
        loginWindow = null;
    };
    tick();
}

export function stopSessionMonitoring(): void {
    stopMonitoring?.();
    stopMonitoring = undefined;
}
