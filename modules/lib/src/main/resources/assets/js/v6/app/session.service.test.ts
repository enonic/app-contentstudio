import { afterEach, expect, it, vi } from 'vitest';
import { AuthContext } from '@enonic/lib-admin-ui/auth/AuthContext';
import { reconnectAfterSessionRenewal } from '../../app/stores/worker';
import { renewSession, stopSessionMonitoring } from '../features/session/session.service';
import { $session, markSessionExpired } from '../features/session/session.store';
import { refreshWizardAfterSessionRecovery } from '../pages/wizard/model/wizardContentSync.service';
import { $config } from '../shared/config/config.store';
import { parsePrincipal } from '../shared/lib/cms/security/principal';
import { handleError } from '../shared/notifications';
import { start } from './session.service';

vi.mock('../../app/stores/worker', () => ({
    $isSessionEnded: { get: () => false, listen: vi.fn() },
    reconnectAfterSessionRenewal: vi.fn(),
}));
vi.mock('../features/session/session.notifications', () => ({ startSessionNotifications: vi.fn() }));
vi.mock('../pages/wizard/model/wizardContentSync.service', () => ({ refreshWizardAfterSessionRecovery: vi.fn() }));
vi.mock('../shared/notifications', () => ({ handleError: vi.fn() }));

afterEach(() => {
    stopSessionMonitoring();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('restores authentication and reconnects even when the wizard item is unavailable', async () => {
    const user = { key: 'user:system:alice', displayName: 'Alice' };
    const error = new Error('Access denied');
    vi.mocked(refreshWizardAfterSessionRecovery).mockRejectedValue(error);
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({ user, principals: [], timeoutMs: 120_000 }),
        }),
    );
    $config.setKey('user', parsePrincipal(user));
    $config.setKey('sessionTimeoutMs', 120_000);
    $config.setKey('sessionUrl', '/admin/api/contentstudio:session');
    start();
    markSessionExpired();

    await renewSession();

    expect(AuthContext.get().getUser().getKey().toString()).toBe(user.key);
    expect(handleError).toHaveBeenCalledExactlyOnceWith(error);
    expect(reconnectAfterSessionRenewal).toHaveBeenCalledOnce();
    expect($session.get()).toMatchObject({ status: 'active', verified: true, busy: false });
    expect($session.get().error).toBeUndefined();
});
