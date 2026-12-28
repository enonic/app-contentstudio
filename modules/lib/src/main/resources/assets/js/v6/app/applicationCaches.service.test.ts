import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApplicationChange } from '../entities/application';

const events = vi.hoisted(() => ({ handlers: new Set<(change: ApplicationChange) => void>() }));
const caches = vi.hoisted(() => ({
    legacyDescriptors: vi.fn(),
    pageDescriptors: vi.fn(),
    detailsDescriptors: vi.fn(),
    componentDescriptors: vi.fn(),
    styles: vi.fn(),
    mimeTypes: vi.fn(),
}));

vi.mock('../shared/notifications', () => ({ handleError: vi.fn() }));
vi.mock('../entities/application', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../entities/application')>()),
    onApplicationEvent: (handler: (change: ApplicationChange) => void) => {
        events.handlers.add(handler);
        return () => events.handlers.delete(handler);
    },
}));
vi.mock('../../app/resource/GetComponentDescriptorRequest', () => ({
    GetComponentDescriptorRequest: { clearCache: caches.legacyDescriptors },
}));
vi.mock('../entities/content/api/styles.api', () => ({ clearStylesCache: caches.styles }));
vi.mock('../entities/schema/api/mimeTypes.api', () => ({ clearMimeTypesCache: caches.mimeTypes }));
vi.mock('../widgets/inspectors/api/pageInspection.api', () => ({ clearPageDescriptorCache: caches.pageDescriptors }));
vi.mock('../widgets/inspectors/api/details.api', () => ({ clearDetailsDescriptorCache: caches.detailsDescriptors }));
vi.mock('../widgets/inspectors/api/componentInspection.api', () => ({
    clearComponentDescriptorCache: caches.componentDescriptors,
}));

import { start, stop } from './applicationCaches.service';

const emit = (change: ApplicationChange): void => events.handlers.forEach((handler) => handler(change));

const updated = (schemaKind: ApplicationChange['schemaKind']): ApplicationChange => ({
    applicationKey: 'com.app',
    kind: 'updated',
    schemaKind,
    action: 'updated',
});

const descriptorMocks = [
    caches.legacyDescriptors,
    caches.pageDescriptors,
    caches.detailsDescriptors,
    caches.componentDescriptors,
];

beforeEach(() => start());

afterEach(() => {
    stop();
    vi.clearAllMocks();
});

describe('applicationCaches.service', () => {
    it('should drop the descriptors of the application on a part, layout or page update', () => {
        emit(updated('Part'));

        descriptorMocks.forEach((clear) => expect(clear).toHaveBeenCalledWith('com.app'));
        expect(caches.styles).not.toHaveBeenCalled();
        expect(caches.mimeTypes).not.toHaveBeenCalled();
    });

    it('should drop the styles on a style update only', () => {
        emit(updated('Style'));

        expect(caches.styles).toHaveBeenCalledTimes(1);
        descriptorMocks.forEach((clear) => expect(clear).not.toHaveBeenCalled());
        expect(caches.mimeTypes).not.toHaveBeenCalled();
    });

    it('should drop the mime types on a content type update', () => {
        emit(updated('ContentType'));

        expect(caches.mimeTypes).toHaveBeenCalledTimes(1);
        expect(caches.styles).not.toHaveBeenCalled();
        descriptorMocks.forEach((clear) => expect(clear).not.toHaveBeenCalled());
    });

    it('should drop the descriptors and the mime types on a form fragment update', () => {
        emit(updated('FormFragment'));

        descriptorMocks.forEach((clear) => expect(clear).toHaveBeenCalledWith('com.app'));
        expect(caches.mimeTypes).toHaveBeenCalledTimes(1);
        expect(caches.styles).not.toHaveBeenCalled();
    });

    it('should drop everything of the application when it starts, stops or is uninstalled', () => {
        emit({ applicationKey: 'com.app', kind: 'stopped' });

        descriptorMocks.forEach((clear) => expect(clear).toHaveBeenCalledWith('com.app'));
        expect(caches.styles).toHaveBeenCalledTimes(1);
        expect(caches.mimeTypes).toHaveBeenCalledTimes(1);
    });

    it('should drop everything of the application when its cms descriptor is deleted', () => {
        emit({ ...updated('CMS'), action: 'deleted' });

        descriptorMocks.forEach((clear) => expect(clear).toHaveBeenCalledWith('com.app'));
        expect(caches.styles).toHaveBeenCalledTimes(1);
        expect(caches.mimeTypes).toHaveBeenCalledTimes(1);
    });

    it('should drop nothing when the cms descriptor is only updated', () => {
        emit(updated('CMS'));

        Object.values(caches).forEach((clear) => expect(clear).not.toHaveBeenCalled());
    });

    it('should drop everything of the application on an update of an unknown kind', () => {
        emit({ applicationKey: 'com.app', kind: 'updated', action: 'updated' });

        descriptorMocks.forEach((clear) => expect(clear).toHaveBeenCalledWith('com.app'));
        expect(caches.styles).toHaveBeenCalledTimes(1);
        expect(caches.mimeTypes).toHaveBeenCalledTimes(1);
    });

    it('should ignore transient and progress events', () => {
        emit({ applicationKey: 'com.app', kind: 'starting' });
        emit({ applicationKey: 'com.app', kind: 'progress' });

        Object.values(caches).forEach((clear) => expect(clear).not.toHaveBeenCalled());
    });

    it('should stop listening once stopped', () => {
        stop();

        emit(updated('Style'));

        expect(caches.styles).not.toHaveBeenCalled();
    });
});
