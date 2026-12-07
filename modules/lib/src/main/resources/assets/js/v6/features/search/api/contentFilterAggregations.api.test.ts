import { AppError } from '@enonic/ui-utils';
import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Branch } from '../../../shared/lib/cms/content/Branch';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';

const mocks = vi.hoisted(() => ({ queryContent: vi.fn() }));

vi.mock('../../../entities/content/api/contentQuery.api', () => ({ queryContent: mocks.queryContent }));

import { fetchContentFilterAggregations } from './contentFilterAggregations.api';

type BucketJson = [key: string, docCount: number];

const terms = (name: string, buckets: BucketJson[]): object => ({
    BucketAggregation: { name, buckets: buckets.map(([key, docCount]) => ({ BucketJson: { key, docCount } })) },
});

const respond = (totalHits: number, aggregations: object[]) => okAsync({ contents: [], totalHits, aggregations });

const select = (name: string, keys: string[]): BucketSelection => ({
    name,
    buckets: keys.map((key) => ({ key, docCount: 1 })),
});

const summarize = (result: Awaited<ReturnType<typeof fetchContentFilterAggregations>>): Record<string, BucketJson[]> =>
    Object.fromEntries(
        result
            ._unsafeUnwrap()
            .aggregations.map((aggregation) => [
                aggregation.name,
                aggregation.buckets.map((bucket): BucketJson => [bucket.key, bucket.docCount]),
            ]),
    );

describe('fetchContentFilterAggregations', () => {
    beforeEach(() => {
        mocks.queryContent.mockReset();
    });

    it('queries once without paging when nothing is selected', async () => {
        mocks.queryContent.mockReturnValue(respond(4, [terms('owner', [['user:system:su', 4]])]));

        const result = await fetchContentFilterAggregations({ text: 'foo', selection: [] }, Branch.MASTER);

        expect(mocks.queryContent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ from: 0, size: 0, branch: Branch.MASTER }),
        );
        expect(result._unsafeUnwrap().totalHits).toBe(4);
        expect(summarize(result)).toEqual({ owner: [['user:system:su', 4]] });
    });

    it('counts content without a workflow and without a publish time as ready', async () => {
        mocks.queryContent.mockReturnValue(
            respond(10, [
                terms('workflow', [
                    ['in_progress', 3],
                    ['ready', 1],
                ]),
                terms('publishTimeCount', [['publishTimeCount', 2]]),
            ]),
        );

        const result = await fetchContentFilterAggregations({ text: '', selection: [] }, Branch.DRAFT);

        expect(summarize(result)).toEqual({
            workflow: [
                ['ready', 5],
                ['in_progress', 3],
            ],
        });
    });

    it('leaves out the ready bucket when nothing is ready', async () => {
        mocks.queryContent.mockReturnValue(
            respond(3, [terms('workflow', [['in_progress', 3]]), terms('publishTimeCount', [])]),
        );

        const result = await fetchContentFilterAggregations({ text: '', selection: [] }, Branch.DRAFT);

        expect(summarize(result)).toEqual({ workflow: [['in_progress', 3]] });
    });

    it('widens only the section it queries again, keeping the text, the dependency and the other filters', async () => {
        mocks.queryContent
            .mockReturnValueOnce(respond(2, [terms('owner', [['user:a', 2]]), terms('lang', [['en', 2]])]))
            .mockReturnValueOnce(
                respond(9, [
                    terms('owner', [
                        ['user:a', 2],
                        ['user:b', 7],
                    ]),
                    terms('lang', [['en', 9]]),
                ]),
            )
            .mockReturnValueOnce(
                respond(5, [
                    terms('owner', [['user:a', 5]]),
                    terms('lang', [
                        ['en', 2],
                        ['no', 3],
                    ]),
                ]),
            );
        const input = {
            text: 'foo',
            selection: [select('owner', ['user:a']), select('lang', ['en'])],
            dependency: { isInbound: false, dependencyId: 'dep-1' },
        };

        const result = await fetchContentFilterAggregations(input, Branch.MASTER);

        expect(mocks.queryContent).toHaveBeenCalledTimes(3);
        const [narrowed, withoutOwner, withoutLanguage] = mocks.queryContent.mock.calls.map(([params]) => params);
        const fieldsOf = (params: { queryFilters: object[] }): string => JSON.stringify(params.queryFilters);

        expect(fieldsOf(narrowed)).toContain('"fieldName":"owner"');
        expect(fieldsOf(narrowed)).toContain('"fieldName":"language"');
        expect(fieldsOf(withoutOwner)).not.toContain('"fieldName":"owner"');
        expect(fieldsOf(withoutOwner)).toContain('"fieldName":"language"');
        expect(fieldsOf(withoutLanguage)).toContain('"fieldName":"owner"');
        expect(fieldsOf(withoutLanguage)).not.toContain('"fieldName":"language"');

        [narrowed, withoutOwner, withoutLanguage].forEach((params) => {
            expect(params).toEqual(
                expect.objectContaining({ mustBeReferencedById: 'dep-1', branch: Branch.MASTER, from: 0, size: 0 }),
            );
            expect(JSON.stringify(params.query)).toContain('"query":"foo"');
        });

        expect(result._unsafeUnwrap().totalHits).toBe(2);
        expect(summarize(result)).toEqual({
            owner: [
                ['user:a', 2],
                ['user:b', 7],
            ],
            lang: [
                ['en', 2],
                ['no', 3],
            ],
        });
    });

    it('returns the sections in the order of the response, without the publish time count', async () => {
        mocks.queryContent
            .mockReturnValueOnce(
                respond(3, [
                    terms('owner', [['user:a', 3]]),
                    terms('workflow', [['in_progress', 1]]),
                    terms('publishTimeCount', [['publishTimeCount', 1]]),
                    terms('lang', [['en', 3]]),
                ]),
            )
            .mockReturnValueOnce(respond(5, [terms('owner', [['user:a', 5]]), terms('lang', [['en', 5]])]));

        const result = await fetchContentFilterAggregations(
            { text: '', selection: [select('owner', ['user:a'])] },
            Branch.DRAFT,
        );

        expect(result._unsafeUnwrap().aggregations.map((aggregation) => aggregation.name)).toEqual([
            'owner',
            'workflow',
            'lang',
        ]);
    });

    it('leaves out a selected section that the second response does not have', async () => {
        mocks.queryContent
            .mockReturnValueOnce(respond(2, [terms('owner', [['user:a', 2]]), terms('lang', [['en', 2]])]))
            .mockReturnValueOnce(respond(9, [terms('lang', [['en', 9]])]));

        const result = await fetchContentFilterAggregations(
            { text: '', selection: [select('owner', ['user:a'])] },
            Branch.DRAFT,
        );

        expect(summarize(result)).toEqual({ lang: [['en', 2]] });
    });

    it('fails when the first request or a repeated one fails', async () => {
        const failure = new AppError('Query failed');
        mocks.queryContent.mockReturnValueOnce(errAsync(failure));

        const first = await fetchContentFilterAggregations({ text: '', selection: [] }, Branch.DRAFT);

        expect(first._unsafeUnwrapErr()).toBe(failure);

        mocks.queryContent
            .mockReturnValueOnce(respond(2, [terms('owner', [['user:a', 2]])]))
            .mockReturnValueOnce(errAsync(failure));

        const repeated = await fetchContentFilterAggregations(
            { text: '', selection: [select('owner', ['user:a'])] },
            Branch.DRAFT,
        );

        expect(repeated._unsafeUnwrapErr()).toBe(failure);
    });

    it('keeps the start of a date range bucket and skips what it cannot read', async () => {
        mocks.queryContent.mockReturnValue(
            respond(1, [
                {
                    BucketAggregation: {
                        name: 'lastModified',
                        buckets: [
                            { DateRangeBucket: { key: 'hour', docCount: 1, from: '2026-01-02T03:04:05.000Z' } },
                            { Unknown: { key: 'x' } },
                        ],
                    },
                },
                { Unknown: {} },
            ]),
        );

        const result = await fetchContentFilterAggregations({ text: '', selection: [] }, Branch.DRAFT);

        expect(result._unsafeUnwrap().aggregations).toEqual([
            { name: 'lastModified', buckets: [{ key: 'hour', docCount: 1, from: '2026-01-02T03:04:05.000Z' }] },
        ]);
    });

    it('counts the ready bucket from the widened response when a workflow bucket is selected', async () => {
        mocks.queryContent
            .mockReturnValueOnce(respond(3, [terms('workflow', [['in_progress', 3]]), terms('publishTimeCount', [])]))
            .mockReturnValueOnce(
                respond(10, [
                    terms('workflow', [['in_progress', 3]]),
                    terms('publishTimeCount', [['publishTimeCount', 1]]),
                ]),
            );

        const result = await fetchContentFilterAggregations(
            { text: '', selection: [select('workflow', ['in_progress'])] },
            Branch.DRAFT,
        );

        const [narrowed, widened] = mocks.queryContent.mock.calls.map(([params]) => params);
        expect(narrowed.queryFilters).toHaveLength(1);
        expect(widened.queryFilters).toHaveLength(0);
        expect(result._unsafeUnwrap().totalHits).toBe(3);
        expect(summarize(result)).toEqual({
            workflow: [
                ['ready', 6],
                ['in_progress', 3],
            ],
        });
    });
});
