import { okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApplicationChange } from './lib/applicationChange';

const events = vi.hoisted(() => ({ handlers: new Set<(change: ApplicationChange) => void>() }));
const api = vi.hoisted(() => ({ fetchSiteApplications: vi.fn() }));

vi.mock('./lib/applicationEvents', async (importOriginal) => ({
    ...(await importOriginal<typeof import('./lib/applicationEvents')>()),
    onApplicationEvent: (handler: (change: ApplicationChange) => void) => {
        events.handlers.add(handler);
        return () => events.handlers.delete(handler);
    },
}));
vi.mock('./api/applications.api', () => api);
vi.mock('../../shared/notifications', () => ({ handleError: vi.fn() }));

import { $applications } from './applications.store';

const emit = (change: ApplicationChange): void => events.handlers.forEach((handler) => handler(change));

const updated = (schemaKind: ApplicationChange['schemaKind']): ApplicationChange => ({
    applicationKey: 'com.app',
    kind: 'updated',
    schemaKind,
    action: 'updated',
});

beforeEach(() => {
    api.fetchSiteApplications.mockReturnValue(okAsync([]));
});

afterEach(() => {
    vi.clearAllMocks();
    $applications.set({ applications: [], loading: false, loaded: false });
});

describe('applications.store', () => {
    it('should reload the applications when their descriptor or cms form changes', async () => {
        emit(updated('Application'));
        await vi.waitFor(() => expect(api.fetchSiteApplications).toHaveBeenCalledTimes(1));

        emit(updated('CMS'));
        await vi.waitFor(() => expect(api.fetchSiteApplications).toHaveBeenCalledTimes(2));
    });

    it('should not reload the applications when a content type or component changes', () => {
        emit(updated('ContentType'));
        emit(updated('Part'));
        emit(updated('Style'));

        expect(api.fetchSiteApplications).not.toHaveBeenCalled();
    });

    it('should reload the applications when one starts or stops', async () => {
        emit({ applicationKey: 'com.app', kind: 'started' });

        await vi.waitFor(() => expect(api.fetchSiteApplications).toHaveBeenCalledTimes(1));
    });
});
