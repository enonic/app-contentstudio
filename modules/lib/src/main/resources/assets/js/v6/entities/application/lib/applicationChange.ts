import { type ApplicationKey } from '../../../shared/lib/cms/application/applicationKey';

/**
 * The lower-cased `eventType` of an `application` server event.
 */
export type ApplicationEventKind =
    | 'installed'
    | 'uninstalled'
    | 'resolved'
    | 'starting'
    | 'started'
    | 'updated'
    | 'stopping'
    | 'stopped'
    | 'unresolved'
    | 'progress';

/**
 * What an `updated` event changed: the application descriptor, the cms
 * descriptor, or one of the schemas the application provides, as the schema
 * descriptors declare their kind.
 */
export type ApplicationSchemaKind =
    | 'Application'
    | 'CMS'
    | 'ContentType'
    | 'FormFragment'
    | 'Mixin'
    | 'Part'
    | 'Layout'
    | 'Page'
    | 'Macro'
    | 'Style'
    | 'Phrases';

export type ApplicationChangeAction = 'created' | 'updated' | 'deleted';

export type ApplicationChange = {
    readonly applicationKey: ApplicationKey;
    readonly kind: ApplicationEventKind;
    /** Set on `updated` events only. */
    readonly schemaKind?: ApplicationSchemaKind;
    /** The key of the schema changed, or the file name of the phrases. Absent for the kinds there is one of per application. */
    readonly schemaName?: string;
    /** Set on `updated` events only. */
    readonly action?: ApplicationChangeAction;
};
