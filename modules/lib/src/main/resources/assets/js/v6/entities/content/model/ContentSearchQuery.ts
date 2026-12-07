/** A content search in the shape the query endpoint takes, without paging and aggregations. */
export type ContentSearchQuery = {
    contentTypeNames: string[];
    mustBeReferencedById: string | null;
    queryFilters: object[];
    query: object;
    querySort: object[];
};
