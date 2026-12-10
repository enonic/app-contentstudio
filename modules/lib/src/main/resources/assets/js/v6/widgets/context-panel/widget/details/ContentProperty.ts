/** One row of the details widget: what the property is called and what it holds. */
export type ContentProperty = {
    id: string;
    label: string;
    value: string;
    /** Shown on hover, e.g. the key behind a display name. */
    title?: string;
};
