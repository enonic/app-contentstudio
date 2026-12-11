import { NotificationList } from '@enonic/ui-kit';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $config } from '../../shared/config/config.store';
import { parsePrincipal } from '../../shared/lib/cms/security/principal';
import { sessionNotifications, startSessionNotifications, stopSessionNotifications } from './session.notifications';
import { startSessionMonitoring, stopSessionMonitoring } from './session.service';
import { $session } from './session.store';

vi.unmock('@enonic/ui');
vi.mock('../../shared/i18n', () => ({ i18n: (key: string) => key }));

const user = { key: 'user:system:alice', displayName: 'Alice' };
const request = vi.fn();
const restored = vi.fn();
const sessionUrl = '/admin/com.enonic.app.contentstudio/main/_/com.enonic.app.contentstudio:session';

beforeEach(async () => {
    vi.useFakeTimers();
    vi.spyOn(performance, 'timeOrigin', 'get').mockReturnValue(Date.now());
    vi.stubGlobal('fetch', request);
    vi.stubGlobal('BroadcastChannel', undefined);
    request.mockReset();
    restored.mockReset();
    $config.setKey('user', parsePrincipal(user));
    $config.setKey('sessionTimeoutMs', 70_000);
    $config.setKey('sessionUrl', sessionUrl);
    $config.setKey('toolUri', '/admin/com.enonic.app.contentstudio/main');
    $session.set({ status: 'active', verified: true, remainingSeconds: 0, busy: false });
    startSessionMonitoring(restored);
    startSessionNotifications();
    render(
        <>
            <textarea aria-label="Content" defaultValue="Unsaved session test" />
            <NotificationList notifications={sessionNotifications} />
        </>,
    );
    await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
    });
});

afterEach(() => {
    stopSessionMonitoring();
    stopSessionNotifications();
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

async function continueSession(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'session.continue' }));
        await vi.advanceTimersByTimeAsync(0);
    });
}

describe('session toast recovery', () => {
    it('keeps the warning until dismissed, then offers sign-in at expiry', async () => {
        const button = screen.getByRole('button', { name: 'session.continue' });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(35_000);
        });
        expect(screen.getByRole('button', { name: 'session.continue' })).toBe(button);

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Close notification' }));
            await vi.advanceTimersByTimeAsync(1000);
        });
        expect(screen.queryByRole('button', { name: 'session.continue' })).toBeNull();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(24_000);
        });
        expect(screen.getByRole('button', { name: 'session.signIn' })).not.toBeNull();
        expect(request).not.toHaveBeenCalled();
    });

    it('clears a failed renewal toast after a successful retry without replacing the editor', async () => {
        const editor = screen.getByRole('textbox', { name: 'Content' });
        request.mockResolvedValueOnce({ ok: false, status: 404 });
        await continueSession();
        expect($session.get().error).toBe('session.error.connection');
        expect(screen.getByRole('button', { name: 'session.continue' })).not.toBeNull();
        expect(restored).not.toHaveBeenCalled();

        request.mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({ user, principals: [], timeoutMs: 3_600_000 }),
        });
        await continueSession();

        expect(request).toHaveBeenLastCalledWith(sessionUrl, expect.objectContaining({ method: 'POST' }));
        expect(restored).toHaveBeenCalledOnce();
        expect($session.get().status).toBe('active');
        expect(sessionNotifications.notifications.get()).toEqual([]);
        expect(screen.queryByRole('button', { name: 'session.continue' })).toBeNull();
        expect(screen.getByRole('textbox', { name: 'Content' })).toBe(editor);
        expect(editor).toHaveProperty('value', 'Unsaved session test');
    });

    it('keeps sign-in available after opening its window without replacing the draft', async () => {
        const editor = screen.getByRole('textbox', { name: 'Content' });
        const popup = { focus: vi.fn(), close: vi.fn() };
        vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
        request.mockResolvedValueOnce({ ok: false, status: 401 });
        await continueSession();

        expect($session.get().status).toBe('expired');
        expect(restored).not.toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'session.continue' })).toBeNull();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'session.signIn' }));
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(popup.focus).toHaveBeenCalledOnce();
        expect(screen.getByRole('button', { name: 'session.signIn' })).not.toBeNull();
        expect(screen.getByRole('textbox', { name: 'Content' })).toBe(editor);
        expect(editor).toHaveProperty('value', 'Unsaved session test');
    });
});
