import { BasePublishAction } from './BasePublishAction';
import { type ContentWizardPanel } from '../ContentWizardPanel';
import type { ContentSummary } from '../../content/ContentSummary';
import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { openPublicationDialog } from '../../../v6/features/publication/model/commands/open';

export class MarkAsReadyAction extends BasePublishAction {
    constructor(wizard: ContentWizardPanel) {
        super({
            wizard,
            label: i18n('action.markAsReady'),
            shortcut: 'ctrl+alt+r',
            errorMessage: i18n('notify.publish.invalidError'),
            markAsReady: true,
        });
    }

    protected createPromptEvent(summary: ContentSummary[]): void {
        openPublicationDialog(summary);
    }
}
