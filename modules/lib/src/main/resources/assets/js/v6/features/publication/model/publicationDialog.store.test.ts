import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import {
    $hasPublicationExcludedDependants,
    $hasPublicationFailedChecks,
    $isPublicationNextAllowed,
    $isPublicationPublishNowAllowed,
    $isPublicationPublishNowShown,
    $isPublicationSchedulable,
    $hasMorePublicationDependants,
    $hasMorePublicationDescendants,
    $hasPublicationDependants,
    $publicationDependantsSelection,
    $publicationPrimaryRows,
    $publicationCapability,
    $publicationCheckCounts,
    $publicationDialog,
    $publicationExcludableCounts,
    $publicationPublishableCount,
    $publicationReadyCount,
    $publicationShownDependants,
    getPublicationExcludableIds,
    getPublicationExcludedIds,
    getPublicationFilteredIds,
    getPublicationIncludedItems,
    getPublicationItemBlockers,
    getPublicationRowlessItemIds,
    INITIAL_PUBLICATION_DIALOG_STATE,
    type PublicationDialogStore,
} from './publicationDialog.store';

const { mockCanRequestPublish } = vi.hoisted(() => ({ mockCanRequestPublish: vi.fn() }));

vi.mock('../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: mockCanRequestPublish },
}));

// Online when its id starts with "online".
vi.mock('../../../shared/lib/cms/content/status', () => ({
    isOnline: (item: ContentSummary) => item.getId().startsWith('online'),
}));

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

const toItems = (...ids: string[]): ContentSummary[] =>
    ids.map((id) => ({ getId: () => id, getContentId: () => new ContentId(id) }) as unknown as ContentSummary);

const shownIds = (): string[] => $publicationShownDependants.get().map((item) => item.getId());

describe('publication dialog store', () => {
    beforeEach(() => {
        $publicationDialog.set({
            ...INITIAL_PUBLICATION_DIALOG_STATE,
            dependants: toItems('a', 'b', 'c'),
            dependantIds: toIds('a', 'b', 'c'),
            dependantWindow: 3,
        });
    });

    describe('$hasPublicationExcludedDependants', () => {
        it('should be false while an exclusion is only staged', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('a'));

            expect($hasPublicationExcludedDependants.get()).toBe(false);
        });

        it('should be true once an exclusion is applied', () => {
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('a'));

            expect($hasPublicationExcludedDependants.get()).toBe(true);
        });
    });

    describe('$publicationShownDependants', () => {
        beforeEach(() => {
            $publicationDialog.setKey('excludedDependantIds', toIds('a', 'b'));
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('a'));
        });

        it('should list every dependency while the excluded are shown', () => {
            expect(shownIds()).toEqual(['a', 'b', 'c']);
        });

        it('should leave out the applied exclusions while hidden, keeping the staged ones', () => {
            $publicationDialog.setKey('showExcluded', false);

            expect(shownIds()).toEqual(['b', 'c']);
        });
    });

    describe('$publicationDependantsSelection', () => {
        it('should count only the listed dependencies', () => {
            $publicationDialog.setKey('excludedDependantIds', toIds('a'));
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('a'));
            expect($publicationDependantsSelection.get()).toMatchObject({ count: 3, selectionType: 'partial' });

            $publicationDialog.setKey('showExcluded', false);

            expect($publicationDependantsSelection.get()).toMatchObject({ count: 2, selectionType: 'all' });
        });
    });

    describe('$publicationExcludableCounts', () => {
        const inProgressCount = (): number => $publicationExcludableCounts.get().inProgress;

        it('should count every in progress item when all are dependencies that can be unticked', () => {
            $publicationDialog.setKey('inProgressIds', toIds('a', 'c'));

            expect(inProgressCount()).toBe(2);
        });

        it('should leave out the main items and the required dependencies', () => {
            $publicationDialog.setKey('inProgressIds', toIds('a', 'main'));
            expect(inProgressCount()).toBe(1);

            $publicationDialog.setKey('inProgressIds', toIds('a', 'b'));
            $publicationDialog.setKey('requiredDependantIds', toIds('a'));
            expect(inProgressCount()).toBe(1);
        });

        it('should count none when no item of the check can be unticked', () => {
            $publicationDialog.setKey('inProgressIds', toIds('a', 'main'));
            $publicationDialog.setKey('requiredDependantIds', toIds('a'));

            expect(inProgressCount()).toBe(0);
        });

        it('should count each check on its own', () => {
            $publicationDialog.set({
                ...$publicationDialog.get(),
                inProgressIds: toIds('a'),
                invalidIds: toIds('b', 'c'),
                notPublishableIds: toIds('main'),
            });

            expect($publicationExcludableCounts.get()).toEqual({ inProgress: 1, invalid: 2, notPublishable: 0 });
        });
    });

    describe('getPublicationIncludedItems', () => {
        it('should be the items that are not unticked, in their order', () => {
            const items = toItems('main', 'other', 'last');

            const included = getPublicationIncludedItems({ items, excludedItemIds: toIds('other') });

            expect(included.map((item) => item.getId())).toEqual(['main', 'last']);
        });
    });

    describe('getPublicationExcludedIds', () => {
        it('should be the dependencies applied as excluded and the unticked items', () => {
            const ids = getPublicationExcludedIds({
                appliedExcludedDependantIds: toIds('a'),
                excludedItemIds: toIds('main'),
            });

            expect(ids.map(String)).toEqual(['a', 'main']);
        });
    });

    describe('getPublicationRowlessItemIds', () => {
        const items = toItems('offline', 'online-a');

        it('should be the online items with "Publish tree"', () => {
            expect(getPublicationRowlessItemIds({ tree: true, items }).map(String)).toEqual(['online-a']);
        });

        it('should be none without "Publish tree"', () => {
            expect(getPublicationRowlessItemIds({ tree: false, items })).toEqual([]);
        });
    });

    describe('getPublicationItemBlockers', () => {
        const checks = {
            invalidIds: toIds('a', 'c'),
            inProgressIds: toIds('b', 'c'),
            notPublishableIds: toIds('c', 'd'),
        };

        it('should find nothing for an item that fails no check', () => {
            expect(getPublicationItemBlockers(new ContentId('main'), checks, 'publish')).toEqual([]);
        });

        it('should tell an invalid item from one in progress', () => {
            expect(getPublicationItemBlockers(new ContentId('a'), checks, 'publish')).toEqual(['invalid']);
            expect(getPublicationItemBlockers(new ContentId('b'), checks, 'publish')).toEqual(['in-progress']);
        });

        it('should find an item the user cannot publish', () => {
            expect(getPublicationItemBlockers(new ContentId('d'), checks, 'publish-request')).toEqual([
                'no-permission',
            ]);
            expect(getPublicationItemBlockers(new ContentId('d'), checks, 'none')).toEqual(['no-permission']);
        });

        it('should not hold back who can only request publishing by what they cannot publish', () => {
            expect(getPublicationItemBlockers(new ContentId('d'), checks, 'request')).toEqual([]);
            expect(getPublicationItemBlockers(new ContentId('c'), checks, 'request')).toEqual([
                'invalid',
                'in-progress',
            ]);
        });

        it('should list invalid first, then in progress, then no permission', () => {
            expect(getPublicationItemBlockers(new ContentId('c'), checks, 'publish')).toEqual([
                'invalid',
                'in-progress',
                'no-permission',
            ]);
        });
    });

    describe('$publicationPublishableCount', () => {
        it('should count the items that have something to publish', () => {
            $publicationDialog.setKey('publishableIds', toIds('main', 'a', 'b'));

            expect($publicationPublishableCount.get()).toBe(3);
        });

        it('should leave out the unticked ones, staged or applied', () => {
            $publicationDialog.setKey('publishableIds', toIds('main', 'a', 'b'));
            $publicationDialog.setKey('excludedDependantIds', toIds('a', 'b'));

            expect($publicationPublishableCount.get()).toBe(1);
        });
    });

    describe('$hasPublicationFailedChecks', () => {
        it('should be false while every check passes', () => {
            expect($hasPublicationFailedChecks.get()).toBe(false);
        });

        it.each(['inProgressIds', 'invalidIds', 'notPublishableIds'] as const)(
            'should be true with a dependency in %s',
            (key) => {
                $publicationDialog.setKey(key, toIds('a'));

                expect($hasPublicationFailedChecks.get()).toBe(true);
            },
        );

        it('should be true when the user cannot publish a main item', () => {
            $publicationDialog.setKey('items', toItems('main'));
            $publicationDialog.setKey('notPublishableIds', toIds('main'));

            expect($hasPublicationFailedChecks.get()).toBe(true);
        });
    });

    describe('$isPublicationSchedulable', () => {
        it('should be false until the server says a schedule can be set', () => {
            expect($isPublicationSchedulable.get()).toBe(false);
        });

        it('should be true once it does', () => {
            $publicationDialog.setKey('schedulable', true);

            expect($isPublicationSchedulable.get()).toBe(true);
        });
    });

    describe('$publicationCapability', () => {
        // The role is read when the state changes, so it is set before the state.
        const setCapabilityFacts = (canRequest: boolean, notPublishableIds: ContentId[]): void => {
            mockCanRequestPublish.mockReturnValue(canRequest);
            $publicationDialog.set({
                ...$publicationDialog.get(),
                items: toItems('main', 'other'),
                notPublishableIds,
            });
        };

        it.each([
            { canRequest: true, blocked: [], expected: 'publish-request' },
            { canRequest: false, blocked: [], expected: 'publish' },
            { canRequest: true, blocked: ['main'], expected: 'request' },
            { canRequest: false, blocked: ['main'], expected: 'none' },
        ])('should be $expected with canRequest $canRequest and main items blocked $blocked', (row) => {
            setCapabilityFacts(row.canRequest, toIds(...row.blocked));

            expect($publicationCapability.get()).toBe(row.expected);
        });

        it('should take the permission on every ticked main item', () => {
            setCapabilityFacts(true, toIds('other'));

            expect($publicationCapability.get()).toBe('request');
        });

        it('should not count a dependency the user cannot publish', () => {
            setCapabilityFacts(true, toIds('a'));

            expect($publicationCapability.get()).toBe('publish-request');
        });

        it('should follow the main items when one is unticked', () => {
            setCapabilityFacts(true, toIds('other'));

            $publicationDialog.setKey('excludedItemIds', toIds('other'));

            expect($publicationCapability.get()).toBe('publish-request');
        });
    });

    describe('$publicationCheckCounts', () => {
        // The role is read when the state changes, so it is set before the state.
        const setChecks = (canRequest: boolean, checks: Partial<PublicationDialogStore>): void => {
            mockCanRequestPublish.mockReturnValue(canRequest);
            $publicationDialog.set({ ...$publicationDialog.get(), items: toItems('main'), ...checks });
        };

        it('should count nothing while every check passes', () => {
            setChecks(true, {});

            expect($publicationCheckCounts.get()).toEqual({ inProgress: 0, invalid: 0, notPublishable: 0 });
        });

        it('should count the items of each check', () => {
            setChecks(true, {
                inProgressIds: toIds('a', 'b'),
                invalidIds: toIds('c'),
                notPublishableIds: toIds('a', 'b', 'c'),
            });

            expect($publicationCheckCounts.get()).toEqual({ inProgress: 2, invalid: 1, notPublishable: 3 });
        });

        it('should leave out what cannot be published for a user who can only request', () => {
            setChecks(true, { inProgressIds: toIds('a'), notPublishableIds: toIds('main', 'a') });

            expect($publicationCheckCounts.get()).toEqual({ inProgress: 1, invalid: 0, notPublishable: 0 });
        });

        it('should keep what cannot be published for a user who can do nothing', () => {
            setChecks(false, { notPublishableIds: toIds('main') });

            expect($publicationCheckCounts.get()).toEqual({ inProgress: 0, invalid: 0, notPublishable: 1 });
        });
    });

    describe('$publicationReadyCount', () => {
        // The role is read when the state changes, so it is set before the state.
        const setChecks = (canRequest: boolean, checks: Partial<PublicationDialogStore>): void => {
            mockCanRequestPublish.mockReturnValue(canRequest);
            $publicationDialog.set({
                ...$publicationDialog.get(),
                items: toItems('main'),
                publishableIds: toIds('main', 'a', 'b', 'c'),
                ...checks,
            });
        };

        it('should count every item to publish while every check passes', () => {
            setChecks(true, {});

            expect($publicationReadyCount.get()).toBe(4);
        });

        it('should leave out the items that fail a check, each once', () => {
            setChecks(true, {
                inProgressIds: toIds('a'),
                invalidIds: toIds('b'),
                notPublishableIds: toIds('a', 'b'),
            });

            expect($publicationReadyCount.get()).toBe(2);
        });

        it('should leave out the unticked ones, and ignore a check on what has nothing to publish', () => {
            setChecks(true, { excludedDependantIds: toIds('c'), inProgressIds: toIds('other') });

            expect($publicationReadyCount.get()).toBe(3);
        });

        it('should keep what cannot be published for a user who can only request', () => {
            setChecks(true, { inProgressIds: toIds('a'), notPublishableIds: toIds('main', 'b') });

            expect($publicationReadyCount.get()).toBe(3);
        });

        it('should leave out what cannot be published for a user who can do nothing', () => {
            setChecks(false, { notPublishableIds: toIds('main') });

            expect($publicationReadyCount.get()).toBe(3);
        });
    });

    describe('$isPublicationPublishNowShown', () => {
        const setShownFacts = (canRequest: boolean, loaded: boolean, blocked: string[] = []): void => {
            mockCanRequestPublish.mockReturnValue(canRequest);
            $publicationDialog.set({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                items: toItems('main'),
                notPublishableIds: toIds(...blocked),
                loaded,
            });
        };

        it('should be false before the first answer, whatever the user may do', () => {
            setShownFacts(true, false);
            expect($isPublicationPublishNowShown.get()).toBe(false);

            setShownFacts(false, false);
            expect($isPublicationPublishNowShown.get()).toBe(false);
        });

        it.each([
            { canRequest: true, blocked: [], expected: true },
            { canRequest: false, blocked: [], expected: true },
            { canRequest: true, blocked: ['main'], expected: false },
            { canRequest: false, blocked: ['main'], expected: false },
        ])('should be $expected once answered, with canRequest $canRequest and blocked $blocked', (row) => {
            setShownFacts(row.canRequest, true, row.blocked);

            expect($isPublicationPublishNowShown.get()).toBe(row.expected);
        });
    });

    describe('going on from the items', () => {
        // A main item and a dependency, both with something to publish, and nothing in the way.
        const setReady = (canRequest: boolean, patch: Partial<PublicationDialogStore> = {}): void => {
            mockCanRequestPublish.mockReturnValue(canRequest);
            $publicationDialog.set({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                items: toItems('main'),
                dependantIds: toIds('a'),
                publishableIds: toIds('main', 'a'),
                ...patch,
            });
        };

        const allowed = (): { next: boolean; publishNow: boolean } => ({
            next: $isPublicationNextAllowed.get(),
            publishNow: $isPublicationPublishNowAllowed.get(),
        });

        it('should allow both when nothing stands in the way', () => {
            setReady(true);

            expect(allowed()).toEqual({ next: true, publishNow: true });
        });

        it.each([
            { blocker: 'loading', patch: { loading: true } },
            { blocker: 'a failed load', patch: { failed: true } },
            { blocker: 'a selection not applied', patch: { excludedDependantIds: toIds('a') } },
            { blocker: 'nothing to publish', patch: { publishableIds: [] } },
            { blocker: 'a publish being submitted', patch: { submitting: 'publish' as const } },
            { blocker: 'a schedule being submitted', patch: { submitting: 'schedule' as const } },
            { blocker: 'a request being submitted', patch: { submitting: 'request' as const } },
        ])('should allow neither with $blocker, whatever the user may do', ({ patch }) => {
            setReady(true, patch);

            expect(allowed()).toEqual({ next: false, publishNow: false });
        });

        // A failed check on a dependency, or on the main item for the first two.
        const FAILED_CHECKS = [
            { check: 'an item in progress', patch: { inProgressIds: toIds('main') } },
            { check: 'an invalid item', patch: { invalidIds: toIds('main') } },
            { check: 'a dependency in progress', patch: { inProgressIds: toIds('a') } },
            { check: 'an invalid dependency', patch: { invalidIds: toIds('a') } },
            { check: 'a blocked dependency', patch: { notPublishableIds: toIds('a') } },
        ];

        it.each(FAILED_CHECKS)(
            'should allow only the next step to a user who can request, with $check',
            ({ patch }) => {
                setReady(true, patch);

                expect(allowed()).toEqual({ next: true, publishNow: false });
            },
        );

        it.each(FAILED_CHECKS)('should allow neither to a user who cannot request, with $check', ({ patch }) => {
            setReady(false, patch);

            expect(allowed()).toEqual({ next: false, publishNow: false });
        });

        it('should still allow neither with a failed check while something stands in the way', () => {
            setReady(true, { inProgressIds: toIds('a'), loading: true });

            expect(allowed()).toEqual({ next: false, publishNow: false });
        });

        it('should allow only the next step to a user who can only request', () => {
            setReady(true, { notPublishableIds: toIds('main') });

            expect(allowed()).toEqual({ next: true, publishNow: false });
        });

        it('should allow neither to a user who can do nothing', () => {
            setReady(false, { notPublishableIds: toIds('main') });

            expect(allowed()).toEqual({ next: false, publishNow: false });
        });

        it('should allow both to a user who can only publish, with nothing blocked', () => {
            setReady(false);

            expect(allowed()).toEqual({ next: true, publishNow: true });
        });
    });

    describe('$publicationPrimaryRows', () => {
        const rows = (): string[] =>
            $publicationPrimaryRows.get().map(({ kind, content }) => `${kind}:${content.getId()}`);

        const setTree = (patch: Partial<PublicationDialogStore>): void => {
            $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE, tree: true, ...patch });
        };

        it('should list the items only without "Publish tree"', () => {
            $publicationDialog.set({ ...INITIAL_PUBLICATION_DIALOG_STATE, items: toItems('online-a', 'b') });

            expect(rows()).toEqual(['item:online-a', 'item:b']);
        });

        it('should list every item followed by its descendants', () => {
            setTree({
                items: toItems('a', 'b'),
                descendants: toItems('a1', 'a2', 'b1'),
                descendantIds: toIds('a1', 'a2', 'b1'),
                descendantIdsByRoot: new Map([
                    ['a', toIds('a1', 'a2')],
                    ['b', toIds('b1')],
                ]),
                descendantWindow: 3,
            });

            expect(rows()).toEqual(['item:a', 'descendant:a1', 'descendant:a2', 'item:b', 'descendant:b1']);
        });

        it('should leave out an online item and keep its descendants', () => {
            setTree({
                items: toItems('online-a'),
                descendants: toItems('a1'),
                descendantIds: toIds('a1'),
                descendantIdsByRoot: new Map([['online-a', toIds('a1')]]),
                descendantWindow: 1,
            });

            expect(rows()).toEqual(['descendant:a1']);
        });

        it('should stop at the first descendant that is not loaded', () => {
            setTree({
                items: toItems('a', 'b'),
                descendants: toItems('a1'),
                descendantIds: toIds('a1', 'a2'),
                descendantIdsByRoot: new Map([['a', toIds('a1', 'a2')]]),
                descendantWindow: 1,
            });

            expect(rows()).toEqual(['item:a', 'descendant:a1']);
            expect($hasMorePublicationDescendants.get()).toBe(true);
        });
    });

    describe('with a filter', () => {
        const rows = (): string[] =>
            $publicationPrimaryRows.get().map(({ kind, content }) => `${kind}:${content.getId()}`);

        // In progress: the item `b`, the descendant `a2` and the dependencies `d` and `e`, the
        // last one not loaded yet.
        beforeEach(() => {
            $publicationDialog.set({
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                tree: true,
                items: toItems('a', 'b'),
                descendants: toItems('a1', 'a2', 'b1'),
                descendantIds: toIds('a1', 'a2', 'b1'),
                descendantIdsByRoot: new Map([
                    ['a', toIds('a1', 'a2')],
                    ['b', toIds('b1')],
                ]),
                descendantWindow: 3,
                dependants: toItems('c', 'd', 'e'),
                dependantIds: toIds('c', 'd', 'e'),
                dependantWindow: 3,
                inProgressIds: toIds('b', 'a2', 'd', 'e'),
                checkFilter: 'inProgress',
                filtered: toItems('a2', 'd'),
                filteredWindow: 2,
            });
        });

        it('should list the descendants and dependencies failing the check, in their order', () => {
            expect(getPublicationFilteredIds($publicationDialog.get()).map(String)).toEqual(['a2', 'd', 'e']);
        });

        it('should list none without a filter', () => {
            $publicationDialog.setKey('checkFilter', undefined);

            expect(getPublicationFilteredIds($publicationDialog.get())).toEqual([]);
        });

        it('should keep the items and descendants failing the check in the main list', () => {
            expect(rows()).toEqual(['descendant:a2', 'item:b']);
        });

        it('should stop the main list at the first of them that is not loaded', () => {
            $publicationDialog.set({ ...$publicationDialog.get(), filtered: [], filteredWindow: 0 });

            expect(rows()).toEqual([]);
            expect($hasMorePublicationDescendants.get()).toBe(true);
        });

        it('should keep the loaded dependencies failing the check', () => {
            expect(shownIds()).toEqual(['d']);
            expect($hasPublicationDependants.get()).toBe(true);
        });

        it('should not show the dependencies before one failing the check is loaded', () => {
            $publicationDialog.set({ ...$publicationDialog.get(), filtered: toItems('a2'), filteredWindow: 1 });

            expect($hasPublicationDependants.get()).toBe(false);
        });

        it('should tell there is more until the last dependency failing the check is loaded', () => {
            expect($hasMorePublicationDescendants.get()).toBe(false);
            expect($hasMorePublicationDependants.get()).toBe(true);

            $publicationDialog.set({
                ...$publicationDialog.get(),
                filtered: toItems('a2', 'd', 'e'),
                filteredWindow: 3,
            });

            expect($hasMorePublicationDependants.get()).toBe(false);
        });

        it('should count in "All (N)" the dependencies failing the check, loaded or not', () => {
            const selection = $publicationDependantsSelection.get();

            expect(selection.count).toBe(2);
            expect(selection.selectableIds.map(String)).toEqual(['d', 'e']);
        });

        it('should not offer to hide the excluded', () => {
            $publicationDialog.setKey('appliedExcludedDependantIds', toIds('c'));

            expect($hasPublicationExcludedDependants.get()).toBe(false);
        });
    });

    describe('getPublicationExcludableIds', () => {
        it('should take a descendant that is not required, and no main item', () => {
            const state: PublicationDialogStore = {
                ...INITIAL_PUBLICATION_DIALOG_STATE,
                items: toItems('a'),
                descendantIds: toIds('a1', 'a2'),
                dependantIds: toIds('d'),
                requiredDependantIds: toIds('a2'),
            };

            const ids = getPublicationExcludableIds(toIds('a', 'a1', 'a2', 'd'), state);

            expect(ids.map(String)).toEqual(['a1', 'd']);
        });
    });
});
