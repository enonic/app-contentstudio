import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { type ContentWizardPanel } from '../ContentWizardPanel';
import { openRequestPublishDialog } from '../../../v6/features/request-publish/model/requestPublishDialog.store';
import { BasePublishAction } from './BasePublishAction';
import type { ContentSummary } from '../../content/ContentSummary';

export class RequestPublishAction extends BasePublishAction {
    constructor(wizard: ContentWizardPanel) {
        super({
            wizard,
            label: i18n('action.requestPublish'),
        });
    }

    protected createPromptEvent(summary: ContentSummary[]): void {
        openRequestPublishDialog(summary);
    }
}
