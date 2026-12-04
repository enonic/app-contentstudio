import type { AppError } from '@enonic/ui-utils';
import { ResultAsync, okAsync } from 'neverthrow';
import { queryContent } from '../../../entities/content/api/contentQuery.api';
import { type Branch } from '../../../shared/lib/cms/content/Branch';
import { WorkflowState } from '../../../shared/lib/cms/content/WorkflowState';
import { type Bucket } from '../../shared/buckets/Bucket';
import { type BucketAggregation } from '../../shared/buckets/BucketAggregation';
import {
    type ContentFilterInput,
    createContentFilterQuery,
    PUBLISH_TIME_COUNT_AGGREGATION,
    WORKFLOW_AGGREGATION,
} from '../model/contentFilterQuery';

export type ContentFilterAggregations = {
    aggregations: BucketAggregation[];
    totalHits: number;
};

//
// * Parsing
//

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

// A bucket comes wrapped by its type: `{ BucketJson: {…} }` or `{ DateRangeBucket: {…} }`.
function parseBucket(json: unknown): Bucket | undefined {
    if (!isRecord(json)) return undefined;

    const bucket = json.DateRangeBucket ?? json.BucketJson;
    if (!isRecord(bucket) || typeof bucket.key !== 'string') return undefined;

    return {
        key: bucket.key,
        docCount: typeof bucket.docCount === 'number' ? bucket.docCount : 0,
        from: typeof bucket.from === 'string' ? bucket.from : undefined,
    };
}

function parseAggregation(json: unknown): BucketAggregation | undefined {
    const aggregation = isRecord(json) ? json.BucketAggregation : undefined;
    if (!isRecord(aggregation) || typeof aggregation.name !== 'string') return undefined;

    const buckets = Array.isArray(aggregation.buckets) ? aggregation.buckets : [];

    return {
        name: aggregation.name,
        buckets: buckets.map(parseBucket).filter((bucket) => bucket != null),
    };
}

function parseAggregations(json: unknown): BucketAggregation[] {
    if (!Array.isArray(json)) return [];

    return json.map(parseAggregation).filter((aggregation) => aggregation != null);
}

//
// * Requests
//

function queryAggregations(
    input: ContentFilterInput,
    branch: Branch,
): ResultAsync<ContentFilterAggregations, AppError> {
    return queryContent({ ...createContentFilterQuery(input), from: 0, size: 0, branch }).map((result) => ({
        aggregations: parseAggregations(result.aggregations),
        totalHits: result.totalHits,
    }));
}

function countPublished(aggregations: BucketAggregation[]): number {
    const aggregation = aggregations.find((current) => current.name === PUBLISH_TIME_COUNT_AGGREGATION);

    return aggregation?.buckets[0]?.docCount ?? 0;
}

// Content without a workflow is not counted by the aggregation, but is treated as ready.
function withReadyBucket(aggregation: BucketAggregation, response: ContentFilterAggregations): BucketAggregation {
    if (aggregation.name !== WORKFLOW_AGGREGATION) return aggregation;

    const inProgressBucket = aggregation.buckets.find((bucket) => bucket.key === WorkflowState.IN_PROGRESS);
    const inProgressCount = inProgressBucket?.docCount ?? 0;
    // ? Assumes in progress content never has `publish.time`
    const readyCount = response.totalHits - inProgressCount - countPublished(response.aggregations);
    const buckets: Bucket[] = [];

    if (readyCount > 0) buckets.push({ key: WorkflowState.READY, docCount: readyCount });
    if (inProgressBucket) buckets.push(inProgressBucket);

    return { ...aggregation, buckets };
}

function hasSelectedBuckets(input: ContentFilterInput, name: string): boolean {
    return input.selection.some((selection) => selection.name === name && selection.buckets.length > 0);
}

function withoutSelection(input: ContentFilterInput, name: string): ContentFilterInput {
    return { ...input, selection: input.selection.filter((selection) => selection.name !== name) };
}

// A section with selected buckets is queried again as if none were selected, to get all its buckets with their counts.
function fetchUnfilteredAggregation(
    name: string,
    input: ContentFilterInput,
    branch: Branch,
): ResultAsync<BucketAggregation | undefined, AppError> {
    return queryAggregations(withoutSelection(input, name), branch).map((response) => {
        const aggregation = response.aggregations.find((current) => current.name === name);

        return aggregation && withReadyBucket(aggregation, response);
    });
}

/**
 * Fetch the number of matches and the buckets of every filter section for the given filter (project-scoped).
 * Used by: features/search/model/contentFilter.service.
 */
export function fetchContentFilterAggregations(
    input: ContentFilterInput,
    branch: Branch,
): ResultAsync<ContentFilterAggregations, AppError> {
    return queryAggregations(input, branch).andThen((response) => {
        const requests = response.aggregations
            .filter((aggregation) => aggregation.name !== PUBLISH_TIME_COUNT_AGGREGATION)
            .map((aggregation) =>
                hasSelectedBuckets(input, aggregation.name)
                    ? fetchUnfilteredAggregation(aggregation.name, input, branch)
                    : okAsync<BucketAggregation | undefined, AppError>(withReadyBucket(aggregation, response)),
            );

        return ResultAsync.combine(requests).map((aggregations) => ({
            aggregations: aggregations.filter((aggregation) => aggregation != null),
            totalHits: response.totalHits,
        }));
    });
}
