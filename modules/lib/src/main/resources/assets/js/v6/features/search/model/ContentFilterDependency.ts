import { type ContentSummary } from '../../../../app/content/ContentSummary';

/** The content whose inbound or outbound dependencies the filter is limited to. */
export type ContentFilterDependency = {
    item: ContentSummary;
    inbound: boolean;
};
