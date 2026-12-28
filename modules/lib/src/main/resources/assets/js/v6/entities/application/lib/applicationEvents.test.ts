import { ApplicationEvent, ApplicationEventType } from '@enonic/lib-admin-ui/application/ApplicationEvent';
import { ApplicationKey } from '@enonic/lib-admin-ui/application/ApplicationKey';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageType } from '../../../../app/stores/data/server';
import type { ReceivedWorkerMessage } from '../../../../app/stores/data/worker';
import { type ApplicationChange } from './applicationChange';

const worker = vi.hoisted(() => ({
    listeners: new Set<(message: ReceivedWorkerMessage) => void>(),
    subscribe: vi.fn(),
}));

vi.mock('../../../../app/stores/worker', () => ({
    subscribe: (listener: (message: ReceivedWorkerMessage) => void) => {
        worker.subscribe();
        worker.listeners.add(listener);
        return () => worker.listeners.delete(listener);
    },
}));

import {
    affectsApplicationListing,
    isSchemaChange,
    isSettledApplicationChange,
    onApplicationEvent,
    parseApplicationChange,
    startApplicationEvents,
    stopApplicationEvents,
} from './applicationEvents';

const NAMES = Object.keys(ApplicationEventType).filter((key) => Number.isNaN(Number(key)));

const message = (
    data: Record<string, unknown> | undefined,
    type: string = MessageType.APPLICATION,
): ReceivedWorkerMessage =>
    ({
        type: 'received',
        payload: { type, payload: { type: 'application', timestamp: 0, data } },
    }) as ReceivedWorkerMessage;

const emit = (data: Record<string, unknown>): void => {
    worker.listeners.forEach((listener) => listener(message(data)));
};

const updated = (data: Partial<ApplicationChange> = {}): ApplicationChange => ({
    applicationKey: 'com.app',
    kind: 'updated',
    ...data,
});

describe('parseApplicationChange', () => {
    it('should hand out the key and the lower-cased kind of every event type', () => {
        const changes = NAMES.map((eventType) =>
            parseApplicationChange(message({ eventType, applicationKey: 'com.app', systemApplication: false })),
        );

        expect(changes).toEqual(NAMES.map((name) => ({ applicationKey: 'com.app', kind: name.toLowerCase() })));
    });

    it('should hand out the schema kind, name and action of an updated event', () => {
        const change = parseApplicationChange(
            message({
                eventType: 'UPDATED',
                applicationKey: 'com.app',
                kind: 'ContentType',
                name: 'com.app:article',
                action: 'created',
            }),
        );

        expect(change).toEqual({
            applicationKey: 'com.app',
            kind: 'updated',
            schemaKind: 'ContentType',
            schemaName: 'com.app:article',
            action: 'created',
        });
    });

    it('should leave the schema name out when the event carries none', () => {
        const change = parseApplicationChange(
            message({ eventType: 'UPDATED', applicationKey: 'com.app', kind: 'Style', action: 'updated' }),
        );

        expect(change).toEqual({
            applicationKey: 'com.app',
            kind: 'updated',
            schemaKind: 'Style',
            schemaName: undefined,
            action: 'updated',
        });
    });

    it('should drop an unknown schema kind and action', () => {
        const change = parseApplicationChange(
            message({ eventType: 'UPDATED', applicationKey: 'com.app', kind: 'Widget', action: 'moved' }),
        );

        expect(change?.schemaKind).toBeUndefined();
        expect(change?.action).toBeUndefined();
    });

    it('should hand out an empty key when the event has none', () => {
        expect(parseApplicationChange(message({ eventType: 'PROGRESS' }))).toEqual({
            applicationKey: '',
            kind: 'progress',
        });
    });

    it('should ignore an unknown event type, missing data and other messages', () => {
        expect(parseApplicationChange(message({ eventType: 'EXPLODED', applicationKey: 'com.app' }))).toBeUndefined();
        expect(parseApplicationChange(message(undefined))).toBeUndefined();
        expect(parseApplicationChange(message({ eventType: 'STARTED' }, MessageType.NODE))).toBeUndefined();
    });
});

describe('onApplicationEvent', () => {
    const unsubscribers: (() => void)[] = [];

    beforeEach(() => startApplicationEvents());

    afterEach(() => {
        unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
        stopApplicationEvents();
        worker.subscribe.mockClear();
    });

    const listen = (handler: (change: ApplicationChange) => void): (() => void) => {
        const unsubscribe = onApplicationEvent(handler);
        unsubscribers.push(unsubscribe);
        return unsubscribe;
    };

    it('should hand every application change to the handler', () => {
        const handler = vi.fn();
        listen(handler);

        emit({ eventType: 'STARTED', applicationKey: 'com.app' });
        emit({
            eventType: 'UPDATED',
            applicationKey: 'com.app',
            kind: 'Part',
            name: 'com.app:hero',
            action: 'deleted',
        });

        expect(handler).toHaveBeenNthCalledWith(1, { applicationKey: 'com.app', kind: 'started' });
        expect(handler).toHaveBeenNthCalledWith(2, {
            applicationKey: 'com.app',
            kind: 'updated',
            schemaKind: 'Part',
            schemaName: 'com.app:hero',
            action: 'deleted',
        });
    });

    it('should share one worker subscription between the handlers and start it once', () => {
        listen(vi.fn());
        listen(vi.fn());
        startApplicationEvents();

        expect(worker.subscribe).toHaveBeenCalledTimes(1);
        expect(worker.listeners.size).toBe(1);
    });

    it('should release the worker subscription when stopped and feed nothing until restarted', () => {
        const handler = vi.fn();
        listen(handler);
        stopApplicationEvents();

        expect(worker.listeners.size).toBe(0);

        startApplicationEvents();
        emit({ eventType: 'STARTED', applicationKey: 'com.app' });

        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('should stop listening after unsubscribing', () => {
        const handler = vi.fn();
        listen(handler)();

        emit({ eventType: 'STARTED', applicationKey: 'com.app' });

        expect(handler).not.toHaveBeenCalled();
    });
});

describe('isSettledApplicationChange', () => {
    it('should agree with the legacy isNeedToUpdateApplication for every event type', () => {
        for (const name of NAMES) {
            const type = ApplicationEventType[name as keyof typeof ApplicationEventType];
            const legacy = new ApplicationEvent(ApplicationKey.fromString('com.app'), type, false);
            const change: ApplicationChange = {
                applicationKey: 'com.app',
                kind: name.toLowerCase() as ApplicationChange['kind'],
            };

            expect(isSettledApplicationChange(change), name).toBe(legacy.isNeedToUpdateApplication());
        }
    });
});

describe('affectsApplicationListing', () => {
    it('should be true for the lifecycle changes only', () => {
        const kinds = NAMES.map((name) => name.toLowerCase() as ApplicationChange['kind']).filter(
            (kind) => kind !== 'updated',
        );
        const affecting = kinds.filter((kind) => affectsApplicationListing({ applicationKey: 'com.app', kind }));

        expect(affecting).toEqual(['installed', 'uninstalled', 'started', 'stopped']);
    });

    it('should be true for the updates of what the listing is built from', () => {
        expect(affectsApplicationListing(updated({ schemaKind: 'Application' }))).toBe(true);
        expect(affectsApplicationListing(updated({ schemaKind: 'CMS' }))).toBe(true);
        expect(affectsApplicationListing(updated({ schemaKind: 'FormFragment' }))).toBe(true);
        expect(affectsApplicationListing(updated({ schemaKind: 'Mixin' }))).toBe(true);
        expect(affectsApplicationListing(updated({ schemaKind: 'Phrases' }))).toBe(true);
        expect(affectsApplicationListing(updated())).toBe(true);
    });

    it('should be false for the updates of the other schemas', () => {
        expect(affectsApplicationListing(updated({ schemaKind: 'ContentType' }))).toBe(false);
        expect(affectsApplicationListing(updated({ schemaKind: 'Part' }))).toBe(false);
        expect(affectsApplicationListing(updated({ schemaKind: 'Style' }))).toBe(false);
    });
});

describe('isSchemaChange', () => {
    it('should match an update of one of the given kinds only', () => {
        expect(isSchemaChange(updated({ schemaKind: 'Part' }), ['Part', 'Layout'])).toBe(true);
        expect(isSchemaChange(updated({ schemaKind: 'Page' }), ['Part', 'Layout'])).toBe(false);
        expect(isSchemaChange(updated(), ['Part'])).toBe(false);
        expect(isSchemaChange({ applicationKey: 'com.app', kind: 'started' }, ['Part'])).toBe(false);
    });
});
