/** One value of a filter section with the number of matches. */
export type Bucket = {
    key: string;
    docCount: number;
    displayName?: string;
    /** The start of a date range bucket, as the server sends it. */
    from?: string;
};
