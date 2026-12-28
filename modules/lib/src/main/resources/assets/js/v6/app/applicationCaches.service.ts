import { GetComponentDescriptorRequest } from '../../app/resource/GetComponentDescriptorRequest';
import {
    type ApplicationChange,
    type ApplicationSchemaKind,
    isSchemaChange,
    isSettledApplicationChange,
    onApplicationEvent,
} from '../entities/application';
import { clearStylesCache } from '../entities/content/api/styles.api';
import { clearMimeTypesCache } from '../entities/schema/api/mimeTypes.api';
import { clearComponentDescriptorCache } from '../widgets/inspectors/api/componentInspection.api';
import { clearDetailsDescriptorCache } from '../widgets/inspectors/api/details.api';
import { clearPageDescriptorCache } from '../widgets/inspectors/api/pageInspection.api';

//
// * Constants
//

// Descriptor forms inline form fragments and mixins and are labelled by the phrases.
const DESCRIPTOR_KINDS: ApplicationSchemaKind[] = ['Part', 'Layout', 'Page', 'FormFragment', 'Mixin', 'Phrases'];

const STYLE_KINDS: ApplicationSchemaKind[] = ['Style'];

const CONTENT_TYPE_KINDS: ApplicationSchemaKind[] = ['ContentType', 'FormFragment', 'Mixin'];

//
// * State
//

let unsubscribe: (() => void) | undefined;

//
// * Private
//

const clearDescriptors = (applicationKey?: string): void => {
    GetComponentDescriptorRequest.clearCache(applicationKey);
    clearPageDescriptorCache(applicationKey);
    clearDetailsDescriptorCache(applicationKey);
    clearComponentDescriptorCache(applicationKey);
};

// Deleting the CMS descriptor removes the whole schema of the application: content types, components and styles.
const isSchemaRemoval = (change: ApplicationChange): boolean =>
    change.schemaKind === 'CMS' && change.action === 'deleted';

const handleApplicationChange = (change: ApplicationChange): void => {
    if (!isSettledApplicationChange(change) || change.kind === 'progress') return;

    // A lifecycle change, an update of a kind this client does not know, or the removal of the whole schema
    // can have changed anything.
    if (change.kind !== 'updated' || change.schemaKind == null || isSchemaRemoval(change)) {
        clearDescriptors(change.applicationKey);
        clearStylesCache();
        clearMimeTypesCache();
        return;
    }

    if (isSchemaChange(change, DESCRIPTOR_KINDS)) clearDescriptors(change.applicationKey);
    if (isSchemaChange(change, STYLE_KINDS)) clearStylesCache();
    if (isSchemaChange(change, CONTENT_TYPE_KINDS)) clearMimeTypesCache();
};

//
// * Public
//

/**
 * Drops what the client caches of an application's definition when the
 * application changes: its component descriptors, styles and mime types.
 */
export const start = (): void => {
    unsubscribe ??= onApplicationEvent(handleApplicationChange);
};

export const stop = (): void => {
    unsubscribe?.();
    unsubscribe = undefined;
};
