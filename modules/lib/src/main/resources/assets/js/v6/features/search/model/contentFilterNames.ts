import { type AppError, isPrincipalKey } from '@enonic/ui-utils';
import { ResultAsync, okAsync } from 'neverthrow';
import { fetchLocales } from '../../../entities/language/api/locales.api';
import { resolvePrincipalsByKeys } from '../../../entities/principal/api/principals.api';
import { fetchAllContentTypes } from '../../../entities/schema/api/contentTypes.api';
import { i18n } from '../../../shared/i18n';
import { getCurrentUser } from '../../../shared/lib/cms/security/auth';
import { capitalize } from '../../../shared/lib/format/capitalize';
import { type Bucket } from '../../shared/buckets/Bucket';
import { type BucketAggregation } from '../../shared/buckets/BucketAggregation';
import {
    CONTENT_TYPE_AGGREGATION,
    LANGUAGE_AGGREGATION,
    MODIFIED_BY_AGGREGATION,
    OWNER_AGGREGATION,
    WORKFLOW_AGGREGATION,
} from './contentFilterQuery';

type Names = Map<string, string>;

const principalNames: Names = new Map();

let languageNames: Names | undefined;

let contentTypeTitles: Names | undefined;

const WORKFLOW_LABEL_KEYS: Record<string, string> = {
    ready: 'field.workflow.status.ready',
    in_progress: 'field.workflow.status.inProgress',
};

const withBuckets = (aggregation: BucketAggregation, buckets: Bucket[]): BucketAggregation => ({
    ...aggregation,
    buckets,
});

function nameWorkflowBuckets(aggregation: BucketAggregation): BucketAggregation {
    return withBuckets(
        aggregation,
        aggregation.buckets.map((bucket) => {
            const labelKey = WORKFLOW_LABEL_KEYS[bucket.key];

            return labelKey ? { ...bucket, displayName: i18n(labelKey) } : bucket;
        }),
    );
}

function fetchLanguageNames(): ResultAsync<Names, AppError> {
    return fetchLocales().map(
        (locales) => new Map(locales.map((locale) => [locale.getId().toLowerCase(), locale.getDisplayName()])),
    );
}

function nameLanguageBuckets(aggregation: BucketAggregation): ResultAsync<BucketAggregation, AppError> {
    const loaded = languageNames == null ? fetchLanguageNames() : okAsync<Names, AppError>(languageNames);

    return loaded.map((names) => {
        languageNames = names;

        return withBuckets(
            aggregation,
            aggregation.buckets.map((bucket) => {
                const displayName = names.get(bucket.key);

                return displayName ? { ...bucket, displayName } : bucket;
            }),
        );
    });
}

function fetchContentTypeTitles(): ResultAsync<Names, AppError> {
    return fetchAllContentTypes().map(
        (contentTypes) => new Map(contentTypes.map(({ name, title }) => [name.toString().toLowerCase(), title])),
    );
}

function nameContentTypeBuckets(aggregation: BucketAggregation): ResultAsync<BucketAggregation, AppError> {
    const loaded = contentTypeTitles == null ? fetchContentTypeTitles() : okAsync<Names, AppError>(contentTypeTitles);

    return loaded.map((titles) => {
        contentTypeTitles = titles;

        return withBuckets(
            aggregation,
            aggregation.buckets.map((bucket) => ({ ...bucket, displayName: titles.get(bucket.key) || bucket.key })),
        );
    });
}

function comparePrincipalBuckets(a: Bucket, b: Bucket, currentUserKey?: string): number {
    if (a.key === currentUserKey) return -1;
    if (b.key === currentUserKey) return 1;

    return b.docCount - a.docCount;
}

function namePrincipalBuckets(aggregation: BucketAggregation): ResultAsync<BucketAggregation, AppError> {
    const currentUserKey = getCurrentUser()?.key;
    const unknownKeys = aggregation.buckets
        .map((bucket) => bucket.key)
        .filter((key) => !principalNames.has(key) && key !== currentUserKey)
        .filter(isPrincipalKey);

    return resolvePrincipalsByKeys(unknownKeys).map((principals) => {
        principals.forEach((principal) => principalNames.set(principal.key, principal.displayName || principal.key));

        const buckets = aggregation.buckets.map((bucket) => {
            const name = bucket.key === currentUserKey ? capitalize(i18n('field.me')) : principalNames.get(bucket.key);

            return { ...bucket, displayName: name || bucket.key };
        });

        return withBuckets(
            aggregation,
            buckets.sort((a, b) => comparePrincipalBuckets(a, b, currentUserKey)),
        );
    });
}

function nameBuckets(aggregation: BucketAggregation): ResultAsync<BucketAggregation, AppError> {
    switch (aggregation.name) {
        case WORKFLOW_AGGREGATION:
            return okAsync(nameWorkflowBuckets(aggregation));
        case LANGUAGE_AGGREGATION:
            return nameLanguageBuckets(aggregation);
        case CONTENT_TYPE_AGGREGATION:
            return nameContentTypeBuckets(aggregation);
        case OWNER_AGGREGATION:
        case MODIFIED_BY_AGGREGATION:
            return namePrincipalBuckets(aggregation);
        default:
            return okAsync(aggregation);
    }
}

/**
 * Gives the buckets the names to show: translated workflow states, language and content type titles, and the
 * display names of owners and modifiers, with the current user first.
 */
export function nameContentFilterBuckets(
    aggregations: BucketAggregation[],
): ResultAsync<BucketAggregation[], AppError> {
    return ResultAsync.combine(aggregations.map(nameBuckets));
}
