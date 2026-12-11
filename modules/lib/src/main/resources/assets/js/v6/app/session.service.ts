import { AuthContext } from '@enonic/lib-admin-ui/auth/AuthContext';
import { Principal } from '@enonic/lib-admin-ui/security/Principal';
import type { PrincipalJson as LegacyPrincipalJson } from '@enonic/lib-admin-ui/security/PrincipalJson';
import { $isSessionEnded, reconnectAfterSessionRenewal } from '../../app/stores/worker';
import { startSessionMonitoring } from '../features/session/session.service';
import { startSessionNotifications } from '../features/session/session.notifications';
import { markSessionExpired } from '../features/session/session.store';
import { $session } from '../features/session/session.store';
import { refreshWizardAfterSessionRecovery } from '../pages/wizard/model/wizardContentSync.service';
import { $config } from '../shared/config/config.store';
import { parsePrincipal } from '../shared/lib/cms/security/principal';
import { handleError } from '../shared/notifications';

let started = false;

export function start(): void {
    if (started || !$config.get().sessionUrl) {
        return;
    }
    started = true;
    startSessionNotifications();
    startSessionMonitoring(async (snapshot) => {
        $config.setKey('user', parsePrincipal(snapshot.user));
        $config.setKey('principals', snapshot.principals.map(parsePrincipal));
        AuthContext.init(
            Principal.fromJson(snapshot.user as LegacyPrincipalJson),
            snapshot.principals.map((principal) => Principal.fromJson(principal as LegacyPrincipalJson)),
        );
        if ($session.get().status === 'expired') {
            try {
                await refreshWizardAfterSessionRecovery();
            } catch (error) {
                // The draft stays read-only, but an unavailable item must not prevent session recovery.
                handleError(error);
            }
        }
        reconnectAfterSessionRenewal();
    });
    $isSessionEnded.listen((ended) => {
        if (ended) {
            markSessionExpired();
        }
    });
    if ($isSessionEnded.get()) {
        markSessionExpired();
    }
}
