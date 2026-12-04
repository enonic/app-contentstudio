// Recorded from the legacy SearchContentQueryCreator before it was removed.
export const LEGACY_CONTENT_FILTER_QUERIES: Record<string, Record<string, unknown>> = {
    empty: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        aggregationQueries: [
            {
                TermsAggregationQuery: {
                    name: 'contentTypes',
                    fieldName: 'type',
                    size: 0,
                    orderByDirection: 'DESC',
                    orderByType: 'DOC_COUNT',
                },
            },
            {
                TermsAggregationQuery: {
                    name: 'workflow',
                    fieldName: 'workflow.state',
                    size: 0,
                    orderByDirection: 'DESC',
                    orderByType: 'DOC_COUNT',
                },
            },
            {
                DateRangeAggregationQuery: {
                    name: 'publishTimeCount',
                    fieldName: 'publish.time',
                    ranges: [
                        {
                            key: 'publishTimeCount',
                            from: 'now-100y',
                            to: null,
                        },
                    ],
                },
            },
            {
                TermsAggregationQuery: {
                    name: 'modifier',
                    fieldName: 'modifier',
                    size: 0,
                    orderByDirection: 'DESC',
                    orderByType: 'DOC_COUNT',
                },
            },
            {
                TermsAggregationQuery: {
                    name: 'owner',
                    fieldName: 'owner',
                    size: 0,
                    orderByDirection: 'DESC',
                    orderByType: 'DOC_COUNT',
                },
            },
            {
                DateRangeAggregationQuery: {
                    name: 'lastModified',
                    fieldName: 'modifiedTime',
                    ranges: [
                        {
                            key: '#field.lastModified.lessHour#',
                            from: 'now-1h',
                            to: null,
                        },
                        {
                            key: '#field.lastModified.lessDay#',
                            from: 'now-1d',
                            to: null,
                        },
                        {
                            key: '#field.lastModified.lessWeek#',
                            from: 'now-1w',
                            to: null,
                        },
                    ],
                },
            },
            {
                TermsAggregationQuery: {
                    name: 'lang',
                    fieldName: 'language',
                    size: 0,
                    orderByDirection: 'DESC',
                    orderByType: 'DOC_COUNT',
                },
            },
        ],
        queryFilters: [],
        query: {
            matchAll: {},
        },
        querySort: [
            {
                field: '_score',
            },
            {
                field: '_path',
                direction: 'ASC',
            },
        ],
    },
    text: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [],
        query: {
            boolean: {
                should: [
                    {
                        boolean: {
                            should: [
                                {
                                    fulltext: {
                                        fields: ['displayName^5', '_name^3', '_allText'],
                                        query: 'foo bar',
                                        operator: 'AND',
                                    },
                                },
                                {
                                    ngram: {
                                        fields: ['displayName^5', '_name^3', '_allText'],
                                        query: 'foo bar',
                                        operator: 'AND',
                                    },
                                },
                            ],
                        },
                    },
                    {
                        term: {
                            field: '_id',
                            value: 'foo bar',
                        },
                    },
                ],
            },
        },
    },
    contentTypes: {
        contentTypeNames: ['base:folder', 'app:article'],
        mustBeReferencedById: null,
        queryFilters: [],
        query: {
            matchAll: {},
        },
    },
    workflowReady: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            BooleanFilter: {
                                must: [
                                    {
                                        BooleanFilter: {
                                            must: [],
                                            mustNot: [],
                                            should: [
                                                {
                                                    ValueFilter: {
                                                        fieldName: 'workflow.state',
                                                        value: 'READY',
                                                    },
                                                },
                                                {
                                                    BooleanFilter: {
                                                        must: [],
                                                        mustNot: [
                                                            {
                                                                ExistsFilter: {
                                                                    fieldName: 'workflow',
                                                                },
                                                            },
                                                        ],
                                                        should: [],
                                                    },
                                                },
                                            ],
                                        },
                                    },
                                ],
                                mustNot: [
                                    {
                                        ExistsFilter: {
                                            fieldName: 'publish.time',
                                        },
                                    },
                                ],
                                should: [],
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    workflowInProgress: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'workflow.state',
                                value: 'IN_PROGRESS',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    workflowBoth: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            BooleanFilter: {
                                must: [
                                    {
                                        BooleanFilter: {
                                            must: [],
                                            mustNot: [],
                                            should: [
                                                {
                                                    ValueFilter: {
                                                        fieldName: 'workflow.state',
                                                        value: 'READY',
                                                    },
                                                },
                                                {
                                                    BooleanFilter: {
                                                        must: [],
                                                        mustNot: [
                                                            {
                                                                ExistsFilter: {
                                                                    fieldName: 'workflow',
                                                                },
                                                            },
                                                        ],
                                                        should: [],
                                                    },
                                                },
                                            ],
                                        },
                                    },
                                ],
                                mustNot: [
                                    {
                                        ExistsFilter: {
                                            fieldName: 'publish.time',
                                        },
                                    },
                                ],
                                should: [],
                            },
                        },
                        {
                            ValueFilter: {
                                fieldName: 'workflow.state',
                                value: 'IN_PROGRESS',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    modifier: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'modifier',
                                value: 'user:system:su',
                            },
                        },
                        {
                            ValueFilter: {
                                fieldName: 'modifier',
                                value: 'user:system:me',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    owner: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'owner',
                                value: 'user:system:su',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    language: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'language',
                                value: 'en',
                            },
                        },
                        {
                            ValueFilter: {
                                fieldName: 'language',
                                value: 'no',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    lastModified: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            RangeFilter: {
                                fieldName: 'modifiedTime',
                                from: '2026-01-02T03:04:05Z',
                                to: null,
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            matchAll: {},
        },
    },
    emptySelection: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [],
        query: {
            matchAll: {},
        },
    },
    all: {
        contentTypeNames: ['a:b'],
        mustBeReferencedById: null,
        queryFilters: [
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            BooleanFilter: {
                                must: [
                                    {
                                        BooleanFilter: {
                                            must: [],
                                            mustNot: [],
                                            should: [
                                                {
                                                    ValueFilter: {
                                                        fieldName: 'workflow.state',
                                                        value: 'READY',
                                                    },
                                                },
                                                {
                                                    BooleanFilter: {
                                                        must: [],
                                                        mustNot: [
                                                            {
                                                                ExistsFilter: {
                                                                    fieldName: 'workflow',
                                                                },
                                                            },
                                                        ],
                                                        should: [],
                                                    },
                                                },
                                            ],
                                        },
                                    },
                                ],
                                mustNot: [
                                    {
                                        ExistsFilter: {
                                            fieldName: 'publish.time',
                                        },
                                    },
                                ],
                                should: [],
                            },
                        },
                    ],
                },
            },
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'modifier',
                                value: 'u:1',
                            },
                        },
                    ],
                },
            },
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'owner',
                                value: 'u:2',
                            },
                        },
                    ],
                },
            },
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            RangeFilter: {
                                fieldName: 'modifiedTime',
                                from: '2026-01-02T03:04:05Z',
                                to: null,
                            },
                        },
                    ],
                },
            },
            {
                BooleanFilter: {
                    must: [],
                    mustNot: [],
                    should: [
                        {
                            ValueFilter: {
                                fieldName: 'language',
                                value: 'en',
                            },
                        },
                    ],
                },
            },
        ],
        query: {
            boolean: {
                should: [
                    {
                        boolean: {
                            should: [
                                {
                                    fulltext: {
                                        fields: ['displayName^5', '_name^3', '_allText'],
                                        query: 'x',
                                        operator: 'AND',
                                    },
                                },
                                {
                                    ngram: {
                                        fields: ['displayName^5', '_name^3', '_allText'],
                                        query: 'x',
                                        operator: 'AND',
                                    },
                                },
                            ],
                        },
                    },
                    {
                        term: {
                            field: '_id',
                            value: 'x',
                        },
                    },
                ],
            },
        },
    },
    inbound: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [],
        query: {
            boolean: {
                must: [
                    {
                        matchAll: {},
                    },
                    {
                        boolean: {
                            must: [
                                {
                                    term: {
                                        field: '_references',
                                        value: 'dep-1',
                                    },
                                },
                                {
                                    boolean: {
                                        mustNot: {
                                            term: {
                                                field: '_id',
                                                value: 'dep-1',
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        },
    },
    inboundText: {
        contentTypeNames: [],
        mustBeReferencedById: null,
        queryFilters: [],
        query: {
            boolean: {
                must: [
                    {
                        boolean: {
                            should: [
                                {
                                    boolean: {
                                        should: [
                                            {
                                                fulltext: {
                                                    fields: ['displayName^5', '_name^3', '_allText'],
                                                    query: 'foo',
                                                    operator: 'AND',
                                                },
                                            },
                                            {
                                                ngram: {
                                                    fields: ['displayName^5', '_name^3', '_allText'],
                                                    query: 'foo',
                                                    operator: 'AND',
                                                },
                                            },
                                        ],
                                    },
                                },
                                {
                                    term: {
                                        field: '_id',
                                        value: 'foo',
                                    },
                                },
                            ],
                        },
                    },
                    {
                        boolean: {
                            must: [
                                {
                                    term: {
                                        field: '_references',
                                        value: 'dep-1',
                                    },
                                },
                                {
                                    boolean: {
                                        mustNot: {
                                            term: {
                                                field: '_id',
                                                value: 'dep-1',
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        },
    },
    outbound: {
        contentTypeNames: [],
        mustBeReferencedById: 'dep-2',
        queryFilters: [],
        query: {
            matchAll: {},
        },
    },
};
