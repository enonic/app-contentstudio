import { DateTime } from '@enonic/ui-utils';
import { type ContentSearchQuery } from '../../../entities/content/model/ContentSearchQuery';
import { WorkflowState } from '../../../shared/lib/cms/content/WorkflowState';
import { i18n } from '../../../shared/i18n';
import { type Bucket } from '../../shared/buckets/Bucket';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';

export const CONTENT_TYPE_AGGREGATION = 'contentTypes';
export const WORKFLOW_AGGREGATION = 'workflow';
export const LAST_MODIFIED_AGGREGATION = 'lastModified';
export const MODIFIED_BY_AGGREGATION = 'modifier';
export const OWNER_AGGREGATION = 'owner';
export const LANGUAGE_AGGREGATION = 'lang';

/** The order the filter sections are shown in. */
export const CONTENT_FILTER_AGGREGATIONS: readonly string[] = [
    CONTENT_TYPE_AGGREGATION,
    WORKFLOW_AGGREGATION,
    LAST_MODIFIED_AGGREGATION,
    MODIFIED_BY_AGGREGATION,
    OWNER_AGGREGATION,
    LANGUAGE_AGGREGATION,
];

/** Counts content that has `publish.time`, for the "Ready" bucket. It is not a filter section. */
export const PUBLISH_TIME_COUNT_AGGREGATION = 'publishTimeCount';

export type ContentFilterDependencyRef = {
    isInbound: boolean;
    dependencyId: string;
};

export type ContentFilterInput = {
    text: string;
    selection: readonly BucketSelection[];
    dependency?: ContentFilterDependencyRef;
};

export type ContentFilterQuery = ContentSearchQuery & {
    aggregationQueries: object[];
};

const TEXT_FIELDS = ['displayName^5', '_name^3', '_allText'];

function getSelectedBuckets(input: ContentFilterInput, name: string): Bucket[] {
    return input.selection.find((selection) => selection.name === name)?.buckets ?? [];
}

//
// * Query
//

function createTextQuery(text: string): object {
    if (!text) return { matchAll: {} };

    return {
        boolean: {
            should: [
                {
                    boolean: {
                        should: [
                            { fulltext: { fields: TEXT_FIELDS, query: text, operator: 'AND' } },
                            { ngram: { fields: TEXT_FIELDS, query: text, operator: 'AND' } },
                        ],
                    },
                },
                { term: { field: '_id', value: text } },
            ],
        },
    };
}

function createInboundQuery(dependencyId: string): object {
    return {
        boolean: {
            must: [
                { term: { field: '_references', value: dependencyId } },
                { boolean: { mustNot: { term: { field: '_id', value: dependencyId } } } },
            ],
        },
    };
}

function createQuery({ text, dependency }: ContentFilterInput): object {
    const textQuery = createTextQuery(text);
    if (!dependency?.isInbound) return textQuery;

    return { boolean: { must: [textQuery, createInboundQuery(dependency.dependencyId)] } };
}

//
// * Filters
//

function booleanFilter(clauses: { must?: object[]; mustNot?: object[]; should?: object[] }): object {
    return {
        BooleanFilter: {
            must: clauses.must ?? [],
            mustNot: clauses.mustNot ?? [],
            should: clauses.should ?? [],
        },
    };
}

const valueFilter = (fieldName: string, value: string): object => ({ ValueFilter: { fieldName, value } });

const existsFilter = (fieldName: string): object => ({ ExistsFilter: { fieldName } });

// Ready content, or content without a workflow, that has no `publish.time`.
function createReadyFilter(): object {
    const isReady = booleanFilter({
        should: [
            valueFilter('workflow.state', WorkflowState.READY.toUpperCase()),
            booleanFilter({ mustNot: [existsFilter('workflow')] }),
        ],
    });

    return booleanFilter({ must: [isReady], mustNot: [existsFilter('publish.time')] });
}

function createWorkflowFilter(buckets: Bucket[]): object {
    return booleanFilter({
        should: buckets.map((bucket) =>
            bucket.key === WorkflowState.READY.toString()
                ? createReadyFilter()
                : valueFilter('workflow.state', bucket.key.toUpperCase()),
        ),
    });
}

function createPropertyFilter(buckets: Bucket[], fieldName: string): object {
    return booleanFilter({ should: buckets.map((bucket) => valueFilter(fieldName, bucket.key)) });
}

/** The start of a date range bucket in the format the query filters and the export take. */
export function formatDateRangeStart(bucket: Bucket): string | null {
    if (bucket.from == null) return null;

    return DateTime.fromDate(new Date(bucket.from)).toString();
}

function createDateFilter(buckets: Bucket[], fieldName: string): object {
    return booleanFilter({
        should: buckets.map((bucket) => ({
            RangeFilter: { fieldName, from: formatDateRangeStart(bucket), to: null },
        })),
    });
}

function createQueryFilters(input: ContentFilterInput): object[] {
    const filters: object[] = [];

    const workflow = getSelectedBuckets(input, WORKFLOW_AGGREGATION);
    if (workflow.length > 0) filters.push(createWorkflowFilter(workflow));

    const modifiers = getSelectedBuckets(input, MODIFIED_BY_AGGREGATION);
    if (modifiers.length > 0) filters.push(createPropertyFilter(modifiers, MODIFIED_BY_AGGREGATION));

    const owners = getSelectedBuckets(input, OWNER_AGGREGATION);
    if (owners.length > 0) filters.push(createPropertyFilter(owners, OWNER_AGGREGATION));

    const lastModified = getSelectedBuckets(input, LAST_MODIFIED_AGGREGATION);
    if (lastModified.length > 0) filters.push(createDateFilter(lastModified, 'modifiedTime'));

    const languages = getSelectedBuckets(input, LANGUAGE_AGGREGATION);
    if (languages.length > 0) filters.push(createPropertyFilter(languages, 'language'));

    return filters;
}

//
// * Aggregations
//

const termsAggregation = (name: string, fieldName: string): object => ({
    TermsAggregationQuery: { name, fieldName, size: 0, orderByDirection: 'DESC', orderByType: 'DOC_COUNT' },
});

const dateRangeAggregation = (name: string, fieldName: string, ranges: { key: string; from: string }[]): object => ({
    DateRangeAggregationQuery: {
        name,
        fieldName,
        ranges: ranges.map(({ key, from }) => ({ key, from, to: null })),
    },
});

function createAggregationQueries(): object[] {
    return [
        termsAggregation(CONTENT_TYPE_AGGREGATION, 'type'),
        termsAggregation(WORKFLOW_AGGREGATION, 'workflow.state'),
        // No upper bound, so the single bucket counts every content that has the field.
        dateRangeAggregation(PUBLISH_TIME_COUNT_AGGREGATION, 'publish.time', [
            { key: PUBLISH_TIME_COUNT_AGGREGATION, from: 'now-100y' },
        ]),
        termsAggregation(MODIFIED_BY_AGGREGATION, MODIFIED_BY_AGGREGATION),
        termsAggregation(OWNER_AGGREGATION, OWNER_AGGREGATION),
        dateRangeAggregation(LAST_MODIFIED_AGGREGATION, 'modifiedTime', [
            { key: i18n('field.lastModified.lessHour'), from: 'now-1h' },
            { key: i18n('field.lastModified.lessDay'), from: 'now-1d' },
            { key: i18n('field.lastModified.lessWeek'), from: 'now-1w' },
        ]),
        termsAggregation(LANGUAGE_AGGREGATION, 'language'),
    ];
}

/** Builds the search for the text, the selected buckets and the dependency of the browse filter. */
export function createContentFilterQuery(input: ContentFilterInput): ContentFilterQuery {
    const { dependency } = input;

    return {
        contentTypeNames: getSelectedBuckets(input, CONTENT_TYPE_AGGREGATION).map((bucket) => bucket.key),
        mustBeReferencedById: dependency != null && !dependency.isInbound ? dependency.dependencyId : null,
        aggregationQueries: createAggregationQueries(),
        queryFilters: createQueryFilters(input),
        query: createQuery(input),
        querySort: [{ field: '_score' }, { field: '_path', direction: 'ASC' }],
    };
}
