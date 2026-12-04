import { AppError } from '@enonic/ui-utils';
import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetchLocales: vi.fn(),
    fetchAllContentTypes: vi.fn(),
    resolvePrincipalsByKeys: vi.fn(),
}));

vi.mock('../../../entities/language/api/locales.api', () => ({ fetchLocales: mocks.fetchLocales }));
vi.mock('../../../entities/schema/api/contentTypes.api', () => ({ fetchAllContentTypes: mocks.fetchAllContentTypes }));
vi.mock('../../../entities/principal/api/principals.api', () => ({
    resolvePrincipalsByKeys: mocks.resolvePrincipalsByKeys,
}));
vi.mock('../../../shared/lib/cms/security/auth', () => ({
    getCurrentUser: () => ({ key: 'user:system:me', displayName: 'Me Myself' }),
}));
vi.mock('../../../shared/i18n', () => ({ i18n: (key: string) => `#${key}#` }));

import { type BucketAggregation } from '../../shared/buckets/BucketAggregation';

// The module caches the names it loaded, so every test gets a fresh copy.
let nameContentFilterBuckets: (typeof import('./contentFilterNames'))['nameContentFilterBuckets'];

const aggregation = (name: string, buckets: [key: string, docCount: number][]): BucketAggregation => ({
    name,
    buckets: buckets.map(([key, docCount]) => ({ key, docCount })),
});

const namesOf = (aggregations: BucketAggregation[]): Record<string, (string | undefined)[]> =>
    Object.fromEntries(aggregations.map(({ name, buckets }) => [name, buckets.map((bucket) => bucket.displayName)]));

describe('nameContentFilterBuckets', () => {
    beforeEach(async () => {
        vi.resetModules();
        ({ nameContentFilterBuckets } = await import('./contentFilterNames'));
        mocks.fetchLocales.mockReset().mockReturnValue(okAsync([{ getId: () => 'NO', getDisplayName: () => 'Norsk' }]));
        mocks.fetchAllContentTypes.mockReset().mockReturnValue(okAsync([{ name: 'App:Article', title: 'Article' }]));
        mocks.resolvePrincipalsByKeys
            .mockReset()
            .mockImplementation((keys: string[]) =>
                okAsync(
                    keys
                        .filter((key) => key !== 'user:system:gone')
                        .map((key) => ({ key, displayName: `Name of ${key}` })),
                ),
            );
    });

    it('names workflow states, languages and content types, falling back to the key', async () => {
        const result = await nameContentFilterBuckets([
            aggregation('workflow', [
                ['ready', 1],
                ['in_progress', 2],
            ]),
            aggregation('lang', [
                ['no', 1],
                ['en', 2],
            ]),
            aggregation('contentTypes', [
                ['app:article', 1],
                ['app:unknown', 2],
            ]),
            aggregation('lastModified', [['hour', 1]]),
        ]);

        expect(namesOf(result._unsafeUnwrap())).toEqual({
            workflow: ['#field.workflow.status.ready#', '#field.workflow.status.inProgress#'],
            lang: ['Norsk', undefined],
            contentTypes: ['Article', 'app:unknown'],
            lastModified: [undefined],
        });
    });

    it('names owners and modifiers, puts the current user first and sorts the rest by count', async () => {
        const result = await nameContentFilterBuckets([
            aggregation('owner', [
                ['user:system:a', 1],
                ['user:system:gone', 5],
                ['user:system:me', 2],
                ['user:system:b', 3],
            ]),
        ]);

        const [owner] = result._unsafeUnwrap();
        expect(owner.buckets.map((bucket) => [bucket.key, bucket.displayName])).toEqual([
            ['user:system:me', '#field.me#'],
            ['user:system:gone', 'user:system:gone'],
            ['user:system:b', 'Name of user:system:b'],
            ['user:system:a', 'Name of user:system:a'],
        ]);
        expect(mocks.resolvePrincipalsByKeys).toHaveBeenCalledExactlyOnceWith([
            'user:system:a',
            'user:system:gone',
            'user:system:b',
        ]);
    });

    it('does not change the aggregations it was given', async () => {
        const owner = aggregation('owner', [
            ['user:system:a', 1],
            ['user:system:me', 2],
        ]);

        await nameContentFilterBuckets([owner]);

        expect(owner.buckets).toEqual([
            { key: 'user:system:a', docCount: 1 },
            { key: 'user:system:me', docCount: 2 },
        ]);
    });

    it('loads languages, content types and each principal once', async () => {
        const aggregations = [
            aggregation('lang', [['no', 1]]),
            aggregation('contentTypes', [['app:article', 1]]),
            aggregation('modifier', [['user:system:a', 1]]),
        ];

        await nameContentFilterBuckets(aggregations);
        const result = await nameContentFilterBuckets([...aggregations, aggregation('owner', [['user:system:a', 2]])]);

        expect(mocks.fetchLocales).toHaveBeenCalledOnce();
        expect(mocks.fetchAllContentTypes).toHaveBeenCalledOnce();
        expect(mocks.resolvePrincipalsByKeys.mock.calls).toEqual([[['user:system:a']], [[]], [[]]]);
        expect(namesOf(result._unsafeUnwrap()).owner).toEqual(['Name of user:system:a']);
    });

    it('shows a bucket that is not a principal key as it is, without looking it up', async () => {
        const result = await nameContentFilterBuckets([aggregation('owner', [['not a key', 1]])]);

        expect(mocks.resolvePrincipalsByKeys).toHaveBeenCalledExactlyOnceWith([]);
        expect(namesOf(result._unsafeUnwrap()).owner).toEqual(['not a key']);
    });

    it('fails when a lookup fails', async () => {
        const failure = new AppError('Locales failed');
        mocks.fetchLocales.mockReturnValue(errAsync(failure));

        const result = await nameContentFilterBuckets([aggregation('lang', [['no', 1]])]);

        expect(result._unsafeUnwrapErr()).toBe(failure);
    });
});
