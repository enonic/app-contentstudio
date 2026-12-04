import { type Bucket } from './Bucket';

/** The buckets selected in one filter section. */
export type BucketSelection = {
    name: string;
    buckets: Bucket[];
};
