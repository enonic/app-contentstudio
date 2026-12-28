import { MessageType } from '../../../../app/stores/data/server';
import { type ReceivedWorkerMessage } from '../../../../app/stores/data/worker';
import { subscribe as subscribeToWorker } from '../../../../app/stores/worker';
import {
    type ApplicationChange,
    type ApplicationChangeAction,
    type ApplicationEventKind,
    type ApplicationSchemaKind,
} from './applicationChange';

//
// * Types
//

type ApplicationEventData = {
    eventType?: string;
    applicationKey?: string;
    kind?: string;
    name?: string;
    action?: string;
};

type ApplicationChangeHandler = (change: ApplicationChange) => void;

//
// * Constants
//

const EVENT_KINDS = new Set<string>([
    'installed',
    'uninstalled',
    'resolved',
    'starting',
    'started',
    'updated',
    'stopping',
    'stopped',
    'unresolved',
    'progress',
] satisfies ApplicationEventKind[]);

const SCHEMA_KINDS = new Set<string>([
    'Application',
    'CMS',
    'ContentType',
    'FormFragment',
    'Mixin',
    'Part',
    'Layout',
    'Page',
    'Macro',
    'Style',
    'Phrases',
] satisfies ApplicationSchemaKind[]);

const ACTIONS = new Set<string>(['created', 'updated', 'deleted'] satisfies ApplicationChangeAction[]);

const TRANSIENT_KINDS = new Set<ApplicationEventKind>(['resolved', 'starting', 'unresolved', 'stopping']);

const LIFECYCLE_KINDS = new Set<ApplicationEventKind>(['installed', 'uninstalled', 'started', 'stopped']);

// The site application listing is built from the application descriptor, the
// cms descriptor with its form fragments and mixins inlined, and the phrases
// that label them, see `ApplicationJson.java`.
const LISTING_SCHEMA_KINDS = new Set<ApplicationSchemaKind>(['Application', 'CMS', 'FormFragment', 'Mixin', 'Phrases']);

//
// * Parsing
//

const isEventKind = (value: string): value is ApplicationEventKind => EVENT_KINDS.has(value);

const isSchemaKind = (value: string | undefined): value is ApplicationSchemaKind =>
    value != null && SCHEMA_KINDS.has(value);

const isAction = (value: string | undefined): value is ApplicationChangeAction => value != null && ACTIONS.has(value);

/**
 * Turns an `application` server message into a change, or `undefined` when
 * the message is not one or its event type is unknown.
 */
export function parseApplicationChange(message: ReceivedWorkerMessage): ApplicationChange | undefined {
    if (message.payload.type !== MessageType.APPLICATION) return undefined;

    const data: ApplicationEventData = message.payload.payload.data ?? {};
    const kind = data.eventType?.toLowerCase() ?? '';
    if (!isEventKind(kind)) return undefined;

    const change: ApplicationChange = { applicationKey: data.applicationKey ?? '', kind };
    if (kind !== 'updated') return change;

    return {
        ...change,
        schemaKind: isSchemaKind(data.kind) ? data.kind : undefined,
        schemaName: data.name,
        action: isAction(data.action) ? data.action : undefined,
    };
}

//
// * Predicates
//

export const isSettledApplicationChange = ({ kind }: ApplicationChange): boolean => !TRANSIENT_KINDS.has(kind);

/**
 * Whether the change can alter the list of site applications or their
 * configuration forms: a lifecycle change, or an update of the application
 * or cms descriptor and what they inline.
 */
export const affectsApplicationListing = (change: ApplicationChange): boolean => {
    if (LIFECYCLE_KINDS.has(change.kind)) return true;
    if (change.kind !== 'updated') return false;

    return change.schemaKind == null || LISTING_SCHEMA_KINDS.has(change.schemaKind);
};

export const isSchemaChange = (change: ApplicationChange, kinds: readonly ApplicationSchemaKind[]): boolean =>
    change.kind === 'updated' && change.schemaKind != null && kinds.includes(change.schemaKind);

//
// * Subscription
//

const handlers = new Set<ApplicationChangeHandler>();

let unsubscribeFromWorker: (() => void) | undefined;

const dispatch = (message: ReceivedWorkerMessage): void => {
    const change = parseApplicationChange(message);
    if (change == null) return;

    handlers.forEach((handler) => handler(change));
};

/**
 * Registers a handler for the `application` server events. Handlers may be
 * registered at any time; they receive events once the service is started.
 */
export function onApplicationEvent(handler: ApplicationChangeHandler): () => void {
    handlers.add(handler);

    return () => {
        handlers.delete(handler);
    };
}

/**
 * Starts feeding the handlers from the shared worker. Called from the
 * application bootstrap, once the worker can be mounted.
 */
export function startApplicationEvents(): void {
    unsubscribeFromWorker ??= subscribeToWorker(dispatch);
}

export function stopApplicationEvents(): void {
    unsubscribeFromWorker?.();
    unsubscribeFromWorker = undefined;
}
