// Params are type aliases: an interface is not assignable to the index signature of `RequestParams` in `@enonic-types/core`.

/**
 * Paging and search params that Content Studio sends to a CustomSelector extension or service.
 * Which ones are set depends on the call: resolving already selected options sends only `ids`,
 * while searching and paging sends `start` and `count`, and `query` once the user has typed something.
 * Like all request params, they arrive as strings.
 */
export type CustomSelectorQueryParams = {
    /**
     * Comma-separated ids of options that are already selected, and must be resolved.
     */
    ids?: string;
    /**
     * Search text the user has typed.
     */
    query?: string;
    /**
     * Offset of the first hit to return, used for paging.
     */
    start?: string;
    /**
     * Maximum number of hits to return.
     */
    count?: string;
};

/**
 * The content being edited, sent with every request to a CustomSelector extension.
 */
export type CustomSelectorContextParams = {
    /**
     * Id of the content that holds the input.
     */
    contentId: string;
    /**
     * Repository of the content's project, `com.enonic.cms.<project>`.
     */
    repository: string;
    /**
     * Branch of the content, `draft` while it is edited.
     */
    branch: string;
};

/**
 * Params of a request to the extension of a CustomSelector input (`contentstudio.customselector`).
 * The `params` of the input config are sent too, and can be added with an intersection.
 * Do not give config params the names of the params below: Content Studio sends its own values
 * under those names, so the controller gets a `string[]` or loses the config value.
 *
 * @example Request<{params: CustomSelectorParams & {region?: string}}>
 */
export type CustomSelectorParams = CustomSelectorQueryParams & CustomSelectorContextParams;

/**
 * Params of a request to the service of a CustomSelector input. The service runs in the site context
 * of the content, so it gets no context params.
 *
 * @deprecated Use an extension with {@link CustomSelectorParams}. The `service` config is deprecated.
 */
export type CustomSelectorServiceParams = CustomSelectorQueryParams;

/**
 * One option returned by a CustomSelector extension or service.
 */
export interface CustomSelectorHit {
    id: string;
    displayName: string;
    description?: string;
    /**
     * URL of an image shown as the option's icon. Ignored when `icon` is set.
     */
    iconUrl?: string;
    /**
     * Inline icon. `data` is SVG markup, sanitized before it is shown.
     */
    icon?: {
        data: string;
        type?: string;
    };
}

/**
 * Response body that a CustomSelector extension or service must return.
 *
 * @example Response<{body: CustomSelectorResponseBody}>
 */
export interface CustomSelectorResponseBody {
    /**
     * Number of hits that match the request, across all pages.
     */
    total: number;
    /**
     * Number of hits in this response.
     */
    count: number;
    hits: CustomSelectorHit[];
}
