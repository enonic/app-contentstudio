import { BasePublishAction } from './BasePublishAction';
import { type ContentWizardPanel } from '../ContentWizardPanel';
import type { ContentSummary } from '../../content/ContentSummary';
import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { openPublicationDialog } from '../../../v6/features/publication/model/commands/open';

export class PublishAction extends BasePublishAction {
    constructor(wizard: ContentWizardPanel) {
        super({
            wizard,
            label: i18n('action.publish'),
            shortcut: 'ctrl+alt+p',
            errorMessage: i18n('notify.publish.invalidError'),
        });
        this.setClass('publish');
    }

    protected createPromptEvent(summary: ContentSummary[]): void {
        openPublicationDialog(summary);
    }
}
