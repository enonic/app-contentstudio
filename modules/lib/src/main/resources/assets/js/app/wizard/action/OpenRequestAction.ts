import { Action } from '@enonic/lib-admin-ui/ui/Action';
import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { openWizardPublishRequest } from '../../../v6/pages/wizard/model/wizardPublishRequest.service';

export class OpenRequestAction extends Action {
    constructor() {
        super(i18n('action.openRequest'));

        this.setClass('open-request');
        this.onExecuted(() => openWizardPublishRequest());
    }
}
