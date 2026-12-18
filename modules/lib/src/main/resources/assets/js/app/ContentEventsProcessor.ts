import { type ContentSummary } from './content/ContentSummary';
import { type NewContentEvent } from './create/NewContentEvent';
import { type ContentUpdatedEvent } from './event/ContentUpdatedEvent';
import { type EditContentEvent } from './event/EditContentEvent';
import { ContentUrlHelper } from './util/ContentUrlHelper';
import { ContentCreateParams } from './wizard/ContentCreateParams';
import { ContentEditParams } from './wizard/ContentEditParams';
import { toLegacyContentTypeName } from '../v6/shared/lib/cms/schema/legacy';

export class ContentEventsProcessor {
    static handleNew(newContentEvent: NewContentEvent): void {
        const params: ContentCreateParams = ContentCreateParams.create()
            .setParentContentId(newContentEvent.getParentContent()?.getContentId())
            .setContentTypeName(toLegacyContentTypeName(newContentEvent.getContentTypeName()))
            .build();

        ContentUrlHelper.openNewContentTab(params);
    }

    static handleEdit(event: EditContentEvent): void {
        event.getModels().forEach((contentSummary: ContentSummary) => {
            const editParams: ContentEditParams = ContentEditParams.create()
                .setContentId(contentSummary.getContentId())
                .setProjectName(event.getProjectName())
                .setLocalized(event.isLocalized())
                .setDisplayAsNew(event.isDisplayAsNew())
                .build();

            ContentUrlHelper.openEditContentTab(editParams);
        });
    }

    static handleUpdated(event: ContentUpdatedEvent): void {
        // do something when content is updated
    }
}
