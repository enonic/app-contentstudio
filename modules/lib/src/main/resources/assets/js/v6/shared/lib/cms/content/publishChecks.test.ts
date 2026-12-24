import { describe, expect, it } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import { filterExcludableIds, getFailingIds, resolvePublishBlockers, resolvePublishChecks } from './publishChecks';

const ids = (...values: string[]): ContentId[] => values.map((value) => new ContentId(value));
const toStrings = (list: ContentId[]): string[] => list.map((item) => item.toString());

const result = (invalid: string[], inProgress: string[], notPublishable: string[]) => ({
    getInvalid: () => ids(...invalid),
    getInProgress: () => ids(...inProgress),
    getNotPublishable: () => ids(...notPublishable),
});

describe('publishChecks', () => {
    describe('resolvePublishChecks', () => {
        it('should list the items that fail each check', () => {
            const checks = resolvePublishChecks(result(['a'], ['b'], ['c']));

            expect(toStrings(checks.invalidIds)).toEqual(['a']);
            expect(toStrings(checks.inProgressIds)).toEqual(['b']);
            expect(toStrings(checks.notPublishableIds)).toEqual(['c']);
        });

        it('should list an item that is both invalid and in progress as invalid only', () => {
            const checks = resolvePublishChecks(result(['a'], ['a', 'b'], []));

            expect(toStrings(checks.invalidIds)).toEqual(['a']);
            expect(toStrings(checks.inProgressIds)).toEqual(['b']);
        });

        it('should keep an item that is invalid and not publishable in both', () => {
            const checks = resolvePublishChecks(result(['a'], [], ['a']));

            expect(toStrings(checks.invalidIds)).toEqual(['a']);
            expect(toStrings(checks.notPublishableIds)).toEqual(['a']);
        });

        it('should list nothing when every check passes', () => {
            expect(resolvePublishChecks(result([], [], []))).toEqual({
                invalidIds: [],
                inProgressIds: [],
                notPublishableIds: [],
            });
        });
    });

    describe('filterExcludableIds', () => {
        it('should keep the ids that are listed and not required', () => {
            const excludable = filterExcludableIds(ids('a', 'b', 'c'), ids('a', 'b', 'c'), ids('b'));

            expect(toStrings(excludable)).toEqual(['a', 'c']);
        });

        it('should leave out an id that is not listed, as a main item', () => {
            const excludable = filterExcludableIds(ids('item', 'a'), ids('a'), []);

            expect(toStrings(excludable)).toEqual(['a']);
        });

        it('should return nothing when every id is required', () => {
            expect(filterExcludableIds(ids('a'), ids('a'), ids('a'))).toEqual([]);
        });
    });

    describe('getFailingIds', () => {
        it('should give the items failing the named check', () => {
            const checks = { invalidIds: ids('a'), inProgressIds: ids('b'), notPublishableIds: ids('c') };

            expect(getFailingIds(checks, 'invalid')).toBe(checks.invalidIds);
            expect(getFailingIds(checks, 'inProgress')).toBe(checks.inProgressIds);
            expect(getFailingIds(checks, 'notPublishable')).toBe(checks.notPublishableIds);
        });
    });

    describe('resolvePublishBlockers', () => {
        const checks = {
            invalidIds: ids('a', 'c'),
            inProgressIds: ids('b', 'c'),
            notPublishableIds: ids('c', 'd'),
        };

        it('should find nothing for an item that fails no check', () => {
            expect(resolvePublishBlockers(new ContentId('main'), checks)).toEqual([]);
        });

        it('should find the one check an item fails', () => {
            expect(resolvePublishBlockers(new ContentId('a'), checks)).toEqual(['invalid']);
            expect(resolvePublishBlockers(new ContentId('b'), checks)).toEqual(['in-progress']);
            expect(resolvePublishBlockers(new ContentId('d'), checks)).toEqual(['no-permission']);
        });

        it('should list invalid first, then in progress, then no permission', () => {
            expect(resolvePublishBlockers(new ContentId('c'), checks)).toEqual([
                'invalid',
                'in-progress',
                'no-permission',
            ]);
        });
    });
});
