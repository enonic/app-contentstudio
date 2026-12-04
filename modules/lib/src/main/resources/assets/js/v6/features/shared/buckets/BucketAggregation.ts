import { type Bucket } from './Bucket';

/** A filter section: the buckets a field is grouped into. */
export type BucketAggregation = {
    name: string;
    buckets: Bucket[];
};
