import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { $config } from '../../../../shared/config/config.store';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import { setPublicationItemChildrenIncluded, setPublicationItemIncluded } from './items';

const { mockLoad } = vi.hoisted(() => ({ mockLoad: vi.fn() }));

vi.mock('./load', () => ({ loadPublicationDialogData: mockLoad }));

const createItem = (id: string): ContentSummary =>
    ({ getId: () => id, getContentId: () => new ContentId(id) }) as unknown as ContentSummary;

const openWith = (...ids: string[]): void => {
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        open: true,
        items: ids.map((id) => createItem(id)),
    });
};

const itemIds = (): string[] => $publicationDialog.get().items.map((item) => item.getId());

const excludedItemIds = (): string[] => $publicationDialog.get().excludedItemIds.map(String);

const excludeChildrenIds = (): string[] => $publicationDialog.get().excludeChildrenIds.map(String);

const excludedDependantIds = (): string[] => $publicationDialog.get().excludedDependantIds.map(String);

const appliedExcludedDependantIds = (): string[] => $publicationDialog.get().appliedExcludedDependantIds.map(String);

const childrenToTickRootIds = (): string[] => $publicationDialog.get().childrenToTickRootIds.map(String);

describe('publication dialog items commands', () => {
    beforeEach(() => {
        mockLoad.mockReset();
        openWith('a', 'b', 'c');
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('setPublicationItemIncluded', () => {
        it('should untick the item, keep it listed and load the dependencies again', () => {
            setPublicationItemIncluded(new ContentId('b'), false);

            expect(excludedItemIds()).toEqual(['b']);
            expect(itemIds()).toEqual(['a', 'b', 'c']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should tick the item back and load the dependencies again', () => {
            $publicationDialog.setKey('excludedItemIds', [new ContentId('a'), new ContentId('b')]);

            setPublicationItemIncluded(new ContentId('b'), true);

            expect(excludedItemIds()).toEqual(['a']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should remember whether the children of the unticked item were left out', () => {
            $publicationDialog.setKey('excludeChildrenIds', [new ContentId('a'), new ContentId('b')]);

            setPublicationItemIncluded(new ContentId('b'), false);

            expect(excludeChildrenIds()).toEqual(['a', 'b']);
        });

        it('should keep the last ticked item ticked', () => {
            $publicationDialog.setKey('excludedItemIds', [new ContentId('a'), new ContentId('b')]);

            setPublicationItemIncluded(new ContentId('c'), false);

            expect(excludedItemIds()).toEqual(['a', 'b']);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should do nothing when the item is already in the asked state', () => {
            setPublicationItemIncluded(new ContentId('b'), true);

            expect(excludedItemIds()).toEqual([]);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should ignore an item that is not listed', () => {
            setPublicationItemIncluded(new ContentId('x'), false);

            expect(excludedItemIds()).toEqual([]);
            expect(mockLoad).not.toHaveBeenCalled();
        });

        it('should keep the staged and the applied selection', () => {
            const [applied, staged] = [new ContentId('d0'), new ContentId('d1')];
            $publicationDialog.setKey('appliedExcludedDependantIds', [applied]);
            $publicationDialog.setKey('excludedDependantIds', [applied, staged]);

            setPublicationItemIncluded(new ContentId('b'), false);

            const { excludedDependantIds, appliedExcludedDependantIds } = $publicationDialog.get();
            expect(excludedDependantIds).toEqual([applied, staged]);
            expect(appliedExcludedDependantIds).toEqual([applied]);
        });
    });

    describe('setPublicationItemChildrenIncluded', () => {
        beforeEach(() => {
            $publicationDialog.setKey('excludeChildrenIds', [new ContentId('a'), new ContentId('b')]);
        });

        it('should include the children of the item and load the dependencies again', () => {
            setPublicationItemChildrenIncluded(new ContentId('a'), true);

            expect(excludeChildrenIds()).toEqual(['b']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        describe('with dependencies excluded by default', () => {
            const ids = [new ContentId('child'), new ContentId('other')];

            beforeEach(() => {
                $config.setKey('excludeDependencies', true);
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    excludedDependantIds: ids,
                    appliedExcludedDependantIds: ids,
                });
            });

            it('should leave the children of the item for the load to tick, and the selection as it is', () => {
                setPublicationItemChildrenIncluded(new ContentId('a'), true);

                expect(childrenToTickRootIds()).toEqual(['a']);
                expect(excludedDependantIds()).toEqual(['child', 'other']);
                expect(appliedExcludedDependantIds()).toEqual(['child', 'other']);
            });

            it('should keep the items already left for the load', () => {
                setPublicationItemChildrenIncluded(new ContentId('a'), true);

                setPublicationItemChildrenIncluded(new ContentId('b'), true);

                expect(childrenToTickRootIds()).toEqual(['a', 'b']);
            });

            it('should leave nothing for the load when the children are left out', () => {
                setPublicationItemChildrenIncluded(new ContentId('c'), false);

                expect(childrenToTickRootIds()).toEqual([]);
            });

            it('should leave nothing for the load when dependencies are not excluded by default', () => {
                $config.setKey('excludeDependencies', false);

                setPublicationItemChildrenIncluded(new ContentId('a'), true);

                expect(childrenToTickRootIds()).toEqual([]);
            });
        });

        it('should leave out the children of the item and load the dependencies again', () => {
            setPublicationItemChildrenIncluded(new ContentId('c'), false);

            expect(excludeChildrenIds()).toEqual(['a', 'b', 'c']);
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it('should do nothing when the children are already in the asked state', () => {
            setPublicationItemChildrenIncluded(new ContentId('a'), false);
            setPublicationItemChildrenIncluded(new ContentId('c'), true);

            expect(excludeChildrenIds()).toEqual(['a', 'b']);
            expect(mockLoad).not.toHaveBeenCalled();
        });
    });
});
