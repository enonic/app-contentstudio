import { describe, expect, it, vi } from 'vitest';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import type { ContentPermission } from '../../../entities/content/api/permittedActions.api';

vi.mock('../../../shared/lib/cms/content/status', () => ({
    isOnline: (item: { online?: boolean }) => item.online === true,
    isPublished: (item: { published?: boolean }) => item.published === true,
}));

import {
    type BrowseActionEnvironment,
    type BrowseActionFacts,
    needsChildrenAllowedCheck,
    needsUnpublishedChildrenCheck,
    resolveBrowseActions,
} from './browseActions.store';

type ItemOptions = {
    online?: boolean;
    published?: boolean;
    valid?: boolean;
    inProgress?: boolean;
    children?: boolean;
    deletable?: boolean;
    editable?: boolean;
    readOnly?: boolean;
    pageTemplate?: boolean;
};

const createItem = ({
    online = false,
    published = false,
    valid = true,
    inProgress = false,
    children = false,
    deletable = true,
    editable = true,
    readOnly = false,
    pageTemplate = false,
}: ItemOptions = {}): ContentSummary =>
    ({
        online,
        published,
        isValid: () => valid,
        isInProgress: () => inProgress,
        hasChildren: () => children,
        isDeletable: () => deletable,
        isEditable: () => editable,
        isReadOnly: () => readOnly,
        getType: () => ({ isPageTemplate: () => pageTemplate }),
    }) as unknown as ContentSummary;

const ALL: ContentPermission[] = ['CREATE', 'DELETE', 'PUBLISH', 'MODIFY'];

const ENV: BrowseActionEnvironment = {
    stashed: false,
    noProject: false,
    previewResolved: true,
    canRequestPublish: true,
};

const resolve = (facts: Partial<BrowseActionFacts>, env: Partial<BrowseActionEnvironment> = {}) =>
    resolveBrowseActions({ items: [], permissions: ALL, ...facts }, { ...ENV, ...env });

describe('resolveBrowseActions', () => {
    it('should offer only New, Create issue and Search when nothing is selected', () => {
        const actions = resolve({ permissions: ['CREATE'] });
        const enabled = Object.entries(actions)
            .filter(([, state]) => state.enabled)
            .map(([id]) => id);

        expect(enabled).toEqual(['new', 'createIssue', 'search']);
        expect(actions.publish.visible).toBe(true);
        expect(actions.unpublish.visible).toBe(false);
    });

    it('should disable New without the create permission', () => {
        expect(resolve({ permissions: [] }).new.enabled).toBe(false);
    });

    it('should enable the item actions for a single offline valid item', () => {
        const actions = resolve({ items: [createItem()] });

        expect(actions.new.enabled).toBe(true);
        expect(actions.edit.enabled).toBe(true);
        expect(actions.archive.enabled).toBe(true);
        expect(actions.duplicate.enabled).toBe(true);
        expect(actions.move.enabled).toBe(true);
        expect(actions.sort.enabled).toBe(true);
        expect(actions.preview.enabled).toBe(true);
        expect(actions.publish).toMatchObject({ enabled: true, visible: true });
        expect(actions.unpublish).toMatchObject({ enabled: false, visible: false });
        expect(actions.publishTree.enabled).toBe(false);
    });

    it('should disable New and Sort for several items', () => {
        const actions = resolve({ items: [createItem(), createItem()] });

        expect(actions.new.enabled).toBe(false);
        expect(actions.sort.enabled).toBe(false);
        expect(actions.duplicate.enabled).toBe(true);
    });

    it('should hide Publish and show Unpublish for an online item', () => {
        const actions = resolve({ items: [createItem({ online: true, published: true })] });

        expect(actions.publish).toMatchObject({ enabled: false, visible: false });
        expect(actions.unpublish).toMatchObject({ enabled: true, visible: true });
    });

    it('should have no action of its own to request publishing', () => {
        expect(Object.keys(resolve({ items: [createItem()] }))).not.toContain('requestPublish');
    });

    it('should label Edit as Open when every item is read-only', () => {
        expect(resolve({ items: [createItem({ readOnly: true })] }).edit.labelKey).toBe('action.open');
        expect(resolve({ items: [createItem({ readOnly: true }), createItem()] }).edit.labelKey).toBe('action.edit');
        expect(resolve({}).edit.labelKey).toBe('action.edit');
    });

    it('should disable New for a page template', () => {
        expect(resolve({ items: [createItem({ pageTemplate: true })] }).new.enabled).toBe(false);
    });

    it('should disable New and Sort when the content type allows no children', () => {
        const actions = resolve({ items: [createItem()], childrenAllowed: false });

        expect(actions.new.enabled).toBe(false);
        expect(actions.sort.enabled).toBe(false);
    });

    it('should disable publishing but keep Publish visible when the content type is missing', () => {
        const actions = resolve({ items: [createItem({ children: true })], contentTypeMissing: true });

        expect(actions.publish).toMatchObject({ enabled: false, visible: true });
        expect(actions.publishTree.enabled).toBe(false);
    });

    it('should enable Publish tree only once the children check says yes', () => {
        const items = [createItem({ children: true })];

        expect(resolve({ items }).publishTree.enabled).toBe(false);
        expect(resolve({ items, hasUnpublishedChildren: true }).publishTree.enabled).toBe(true);
        expect(resolve({ items, hasUnpublishedChildren: false }).publishTree.enabled).toBe(false);
    });

    it('should leave online items with unpublished children to Publish tree', () => {
        const parent = createItem({ online: true, published: true, children: true });
        const actions = resolve({
            items: [parent, createItem({ online: true, published: true })],
            hasUnpublishedChildren: true,
        });

        expect(actions.publish).toMatchObject({ enabled: false, visible: false });
        expect(actions.publishTree.enabled).toBe(true);
    });

    it('should enable Publish once one of the items is not online', () => {
        const parent = createItem({ online: true, published: true, children: true });
        const actions = resolve({ items: [parent, createItem()], hasUnpublishedChildren: true });

        expect(actions.publish.enabled).toBe(true);
        expect(actions.publishTree.enabled).toBe(true);
    });

    it('should offer Publish, not Mark as ready, for a valid item in progress', () => {
        const actions = resolve({ items: [createItem({ inProgress: true })] });

        expect(Object.keys(actions)).not.toContain('markAsReady');
        expect(actions.publish).toMatchObject({ enabled: true, visible: true });
    });

    it('should enable Publish without the publish permission, for a user who may request', () => {
        const facts = { items: [createItem({ inProgress: true })], permissions: ['MODIFY'] as ContentPermission[] };

        expect(resolve(facts).publish).toMatchObject({ enabled: true, visible: true });
        expect(resolve(facts, { canRequestPublish: false }).publish).toMatchObject({ enabled: false, visible: false });
    });

    it('should enable Publish for an invalid item, for a user who may request', () => {
        const items = [createItem({ valid: false })];

        expect(resolve({ items }).publish.enabled).toBe(true);
        expect(resolve({ items, permissions: ['MODIFY'] }).publish.enabled).toBe(true);
    });

    it('should not enable Publish for an invalid item, for a user who may publish but not request', () => {
        const items = [createItem({ valid: false })];

        expect(resolve({ items }, { canRequestPublish: false }).publish.enabled).toBe(false);
    });

    it('should enable Publish tree for an invalid parent, for a user who may request', () => {
        const facts = {
            items: [createItem({ valid: false, children: true })],
            permissions: ['MODIFY'] as ContentPermission[],
            hasUnpublishedChildren: true,
        };

        expect(resolve(facts).publishTree.enabled).toBe(true);
        expect(resolve(facts, { canRequestPublish: false }).publishTree.enabled).toBe(false);
    });

    it('should hold an item in progress back from a user who can neither edit it nor request', () => {
        const items = [createItem({ inProgress: true })];
        const noRequest = { canRequestPublish: false };

        expect(resolve({ items, permissions: ['PUBLISH'] }, noRequest).publish.enabled).toBe(false);
        expect(resolve({ items, permissions: ['PUBLISH', 'MODIFY'] }, noRequest).publish.enabled).toBe(true);
    });

    it('should enable Publish tree without the publish permission, for a user who may request', () => {
        const facts = {
            items: [createItem({ children: true })],
            permissions: ['MODIFY'] as ContentPermission[],
            hasUnpublishedChildren: true,
        };

        expect(resolve(facts).publishTree.enabled).toBe(true);
        expect(resolve({ ...facts, hasUnpublishedChildren: false }).publishTree.enabled).toBe(false);
        expect(resolve(facts, { canRequestPublish: false }).publishTree.enabled).toBe(false);
        expect(resolve({ items: [], permissions: ['MODIFY'] }).publishTree.enabled).toBe(false);
    });

    it('should hold back everything but New and Search while stashed', () => {
        const actions = resolve({ items: [createItem()] }, { stashed: true });
        const enabled = Object.entries(actions)
            .filter(([, state]) => state.enabled)
            .map(([id]) => id);

        expect(enabled).toEqual(['new', 'search']);
    });

    it('should disable every action without a project', () => {
        const actions = resolve({ items: [createItem()] }, { noProject: true });

        expect(Object.values(actions).some((state) => state.enabled)).toBe(false);
    });

    it('should disable Preview until the preview is resolved', () => {
        expect(resolve({ items: [createItem()] }, { previewResolved: false }).preview.enabled).toBe(false);
    });
});

describe('needsChildrenAllowedCheck', () => {
    it('should ask only for a single item the user may create under', () => {
        expect(needsChildrenAllowedCheck({ items: [createItem()], permissions: ALL })).toBe(true);
        expect(needsChildrenAllowedCheck({ items: [createItem()], permissions: ['MODIFY'] })).toBe(false);
        expect(needsChildrenAllowedCheck({ items: [createItem(), createItem()], permissions: ALL })).toBe(false);
        expect(needsChildrenAllowedCheck({ items: [], permissions: ALL })).toBe(false);
    });
});

describe('needsUnpublishedChildrenCheck', () => {
    it('should skip an empty selection', () => {
        expect(needsUnpublishedChildrenCheck([])).toBe(false);
    });

    it('should skip items without children', () => {
        expect(needsUnpublishedChildrenCheck([createItem(), createItem({ online: true })])).toBe(false);
    });

    it('should ask when any item has children, whatever its state', () => {
        expect(needsUnpublishedChildrenCheck([createItem({ children: true })])).toBe(true);
        expect(needsUnpublishedChildrenCheck([createItem(), createItem({ online: true, children: true })])).toBe(true);
        expect(needsUnpublishedChildrenCheck([createItem({ valid: false, children: true })])).toBe(true);
    });
});
