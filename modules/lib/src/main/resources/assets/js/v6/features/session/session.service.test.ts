import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $config } from '../../shared/config/config.store';
import { parsePrincipal } from '../../shared/lib/cms/security/principal';
import { $session, markSessionExpired } from './session.store';
import { renewSession, signIn, startSessionMonitoring, stopSessionMonitoring } from './session.service';

const user = { key: 'user:system:alice', displayName: 'Alice' };
const restored = vi.fn();
const request = vi.fn();

vi.mock('../../shared/i18n', () => ({ i18n: (key: string) => key }));

class Channel {
    static current: Channel;
    onmessage: (event: { data: unknown }) => void;
    postMessage = vi.fn();
    close = vi.fn();

    constructor() {
        Channel.current = this;
    }
}

function response(status = 200, account = user, timeoutMs = 120_000): Response {
    return {
        ok: status === 200,
        status,
        json: async () => ({ user: account, principals: [], timeoutMs }),
    } as Response;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(performance, 'timeOrigin', 'get').mockReturnValue(Date.now());
    vi.stubGlobal('BroadcastChannel', Channel);
    vi.stubGlobal('fetch', request);
    request.mockReset().mockResolvedValue(response());
    restored.mockReset();
    $config.setKey('user', parsePrincipal(user));
    $config.setKey('sessionTimeoutMs', 120_000);
    $config.setKey('sessionUrl', '/admin/api/contentstudio:session');
    $config.setKey('toolUri', '/admin/tool/contentstudio/main');
    $config.setKey('adminUrl', '/admin');
    $session.set({ status: 'active', verified: true, remainingSeconds: 0, busy: false });
});

afterEach(() => {
    stopSessionMonitoring();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('session monitoring', () => {
    it('tracks successful authenticated requests without mistaking typing for session renewal', async () => {
        request.mockResolvedValue({
            ...response(),
            url: new URL('/admin/rest-v2/cs/security/principals', location.href).href,
        });
        startSessionMonitoring(restored);
        await vi.advanceTimersByTimeAsync(50_000);
        await fetch('/admin/rest-v2/cs/security/principals');
        await vi.advanceTimersByTimeAsync(60_000);
        expect($session.get()).toMatchObject({ status: 'warning', remainingSeconds: 60 });
    });

    it('tracks the legacy XMLHttpRequest transport too', async () => {
        vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(function (this: XMLHttpRequest) {
            Object.defineProperties(this, {
                status: { value: 200 },
                responseURL: { value: new URL('/admin/rest-v2/cs/security/principals', location.href).href },
            });
            this.dispatchEvent(new Event('load'));
        });
        startSessionMonitoring(restored);
        await vi.advanceTimersByTimeAsync(50_000);
        new XMLHttpRequest().send();
        await vi.advanceTimersByTimeAsync(60_000);
        expect($session.get()).toMatchObject({ status: 'warning', remainingSeconds: 60 });
    });

    it('warns sixty seconds before expiry without sending background requests', async () => {
        startSessionMonitoring(restored);
        await vi.advanceTimersByTimeAsync(60_000);
        expect($session.get()).toMatchObject({ status: 'warning', remainingSeconds: 60 });
        expect(request).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(60_000);
        expect($session.get().status).toBe('expired');
    });

    it('allows at least ten extensions using the server-confirmed timeout', async () => {
        startSessionMonitoring(restored);
        for (let extension = 0; extension < 10; extension++) {
            await vi.advanceTimersByTimeAsync(60_000);
            expect($session.get().status).toBe('warning');
            await renewSession();
            expect($session.get().status).toBe('active');
        }
        expect(restored).toHaveBeenCalledTimes(10);
        expect(request).toHaveBeenCalledTimes(10);
        expect(request).toHaveBeenLastCalledWith(
            '/admin/api/contentstudio:session',
            expect.objectContaining({
                method: 'POST',
                credentials: 'same-origin',
                redirect: 'manual',
            }),
        );
    });

    it('blocks requests until the original account is verified, including after a wrong-account sign-in', async () => {
        const send = vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {});
        startSessionMonitoring(restored);
        const save = () => fetch('/admin/rest-v2/cs/content/update', { method: 'POST' });
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/admin/rest-v2/cs/content/publish');
        markSessionExpired();

        await expect(save()).rejects.toThrow('session.error.user');
        expect(() => xhr.send()).toThrow('session.error.user');
        expect(request).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();

        request.mockResolvedValue(response(200, { key: 'user:system:bob', displayName: 'Bob' }));
        await renewSession();
        expect($session.get()).toMatchObject({ status: 'expired', verified: false, error: 'session.error.user' });
        expect(restored).not.toHaveBeenCalled();
        await expect(save()).rejects.toThrow('session.error.user');
        expect(() => xhr.send()).toThrow('session.error.user');
        expect(request).toHaveBeenCalledTimes(1);
        expect(send).not.toHaveBeenCalled();

        request.mockResolvedValue(response());
        restored.mockImplementationOnce(async () => {
            // Reconciliation can read content while the session is still marked expired.
            await fetch('/admin/rest-v2/cs/content?id=draft');
        });
        await renewSession();
        expect($session.get()).toMatchObject({ status: 'active', verified: true, busy: false });
        await save();
        xhr.send();
        expect(request).toHaveBeenCalledTimes(4);
        expect(send).toHaveBeenCalledOnce();
    });

    it('coordinates active tabs but verifies renewal before reviving an expired tab', async () => {
        startSessionMonitoring(restored);
        Channel.current.onmessage({
            data: { userKey: 'user:system:bob', expiresAt: Date.now() + 240_000, renewed: true },
        });
        await vi.advanceTimersByTimeAsync(60_000);
        expect($session.get().status).toBe('warning');
        expect(request).not.toHaveBeenCalled();

        Channel.current.onmessage({ data: { userKey: user.key, expiresAt: Date.now() + 240_000, renewed: false } });
        await vi.advanceTimersByTimeAsync(120_000);
        expect($session.get().status).toBe('active');
        markSessionExpired();
        Channel.current.onmessage({ data: { userKey: user.key, expiresAt: Date.now() + 240_000, renewed: true } });
        await vi.waitFor(() => expect(restored).toHaveBeenCalledOnce());
        expect(Channel.current.postMessage).not.toHaveBeenCalled();
    });

    it('does not warn for a session without an inactivity timeout', async () => {
        $config.setKey('sessionTimeoutMs', 0);
        startSessionMonitoring(restored);
        await vi.advanceTimersByTimeAsync(3600_000);
        expect($session.get().status).toBe('active');
    });

    it('reports a blocked sign-in window without navigating the editor', () => {
        vi.spyOn(window, 'open').mockReturnValue(null);
        startSessionMonitoring(restored);
        markSessionExpired();
        signIn();
        expect($session.get().error).toBe('session.error.popup');
        expect(window.open).toHaveBeenCalledWith(
            expect.stringContaining('sessionRecovery=true'),
            'contentstudio-session-recovery',
            expect.any(String),
        );
    });

    it('verifies sign-in when the user returns to the editor even without an opener message', async () => {
        const popup = { focus: vi.fn(), close: vi.fn() };
        vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
        startSessionMonitoring(restored);
        markSessionExpired();
        signIn();
        expect(request).not.toHaveBeenCalled();
        window.dispatchEvent(new Event('focus'));
        await vi.waitFor(() => expect(restored).toHaveBeenCalledOnce());
        expect($session.get().status).toBe('active');
        expect(popup.close).toHaveBeenCalledOnce();
    });

    it('ignores an outstanding renewal after monitoring stops', async () => {
        let resolve: (value: Response) => void;
        request.mockImplementation(
            () =>
                new Promise<Response>((done) => {
                    resolve = done;
                }),
        );
        startSessionMonitoring(restored);
        const renewal = renewSession();
        stopSessionMonitoring();
        resolve(response());
        await renewal;
        expect(restored).not.toHaveBeenCalled();
    });
});
