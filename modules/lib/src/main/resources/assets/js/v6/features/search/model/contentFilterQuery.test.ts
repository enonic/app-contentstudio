import { describe, expect, it } from 'vitest';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';
import { type ContentFilterInput, createContentFilterQuery, formatDateRangeStart } from './contentFilterQuery';
import { LEGACY_CONTENT_FILTER_QUERIES as legacy } from './contentFilterQuery.fixtures';

const select = (name: string, keys: string[]): BucketSelection => ({
    name,
    buckets: keys.map((key) => ({ key, docCount: 1 })),
});

const selectDate = (from: string): BucketSelection => ({
    name: 'lastModified',
    buckets: [{ key: 'k', docCount: 1, from }],
});

const DATE = '2026-01-02T03:04:05.000Z';

const cases: Record<string, Partial<ContentFilterInput>> = {
    empty: {},
    text: { text: 'foo bar' },
    contentTypes: { selection: [select('contentTypes', ['base:folder', 'app:article'])] },
    workflowReady: { selection: [select('workflow', ['ready'])] },
    workflowInProgress: { selection: [select('workflow', ['in_progress'])] },
    workflowBoth: { selection: [select('workflow', ['ready', 'in_progress'])] },
    modifier: { selection: [select('modifier', ['user:system:su', 'user:system:me'])] },
    owner: { selection: [select('owner', ['user:system:su'])] },
    language: { selection: [select('lang', ['en', 'no'])] },
    lastModified: { selection: [selectDate(DATE)] },
    emptySelection: { selection: [select('owner', [])] },
    all: {
        text: 'x',
        selection: [
            select('contentTypes', ['a:b']),
            select('workflow', ['ready']),
            select('modifier', ['u:1']),
            select('owner', ['u:2']),
            select('lang', ['en']),
            selectDate(DATE),
        ],
    },
    inbound: { dependency: { isInbound: true, dependencyId: 'dep-1' } },
    inboundText: { text: 'foo', dependency: { isInbound: true, dependencyId: 'dep-1' } },
    outbound: { dependency: { isInbound: false, dependencyId: 'dep-2' } },
};

describe('createContentFilterQuery', () => {
    it.each(Object.keys(cases))('builds the same query as the legacy creator: %s', (name) => {
        const query = createContentFilterQuery({ text: '', selection: [], ...cases[name] });

        expect(JSON.parse(JSON.stringify(query))).toEqual({
            aggregationQueries: legacy.empty.aggregationQueries,
            querySort: legacy.empty.querySort,
            ...legacy[name],
        });
    });

    it('covers every recorded case', () => {
        expect(Object.keys(cases).sort()).toEqual(Object.keys(legacy).sort());
    });

    it('formats the start of a date range without milliseconds', () => {
        const [bucket] = selectDate(DATE).buckets;

        expect(formatDateRangeStart(bucket)).toBe('2026-01-02T03:04:05Z');
        expect(formatDateRangeStart({ key: 'k', docCount: 1 })).toBeNull();
    });
});
