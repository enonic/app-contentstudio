import { map } from 'nanostores';

export type SessionState = {
    status: 'active' | 'warning' | 'expired';
    /** Requests resume only after the editor's original account has been confirmed. */
    verified: boolean;
    remainingSeconds: number;
    busy: boolean;
    error?: string;
};

export const $session = map<SessionState>({
    status: 'active',
    verified: true,
    remainingSeconds: 0,
    busy: false,
});

export function markSessionExpired(): void {
    $session.set({ status: 'expired', verified: false, remainingSeconds: 0, busy: false });
}
