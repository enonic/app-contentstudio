import { type ContentSummary } from '../content/ContentSummary';
import type Q from 'q';
import { type ContentTypeSummary } from '@enonic/lib-admin-ui/schema/content/ContentTypeSummary';
import { type AggregateContentTypesResult } from '../resource/AggregateContentTypesResult';
import { AggregateContentTypesByPathRequest } from '../resource/AggregateContentTypesByPathRequest';
import { ContentPath } from '../content/ContentPath';
import { ContentTypeName } from '@enonic/lib-admin-ui/schema/content/ContentTypeName';
import { type Project } from '../settings/data/project/Project';

export class ContentTypesHelper {
    static getAggregatedTypesByContent(
        parent?: ContentSummary,
        project?: Project | Readonly<Project>,
    ): Q.Promise<AggregateContentTypesResult> {
        return new AggregateContentTypesByPathRequest(
            parent?.getPath() || ContentPath.getRoot(),
            project,
        ).sendAndParse();
    }

    static isMediaChildContentAllowedByType(type: ContentTypeSummary): boolean {
        return (
            type.isAllowChildContent() &&
            ContentTypesHelper.isMediaChildContentAllowed(type.getAllowedChildContentTypes())
        );
    }

    static isMediaChildContentAllowed(allowedTypes: string[]): boolean {
        return (
            !allowedTypes ||
            allowedTypes.length === 0 ||
            allowedTypes
                .map((typeName: string) => new ContentTypeName(typeName))
                .some((type: ContentTypeName) => type.isMedia() || type.isDescendantOfMedia())
        );
    }
}
