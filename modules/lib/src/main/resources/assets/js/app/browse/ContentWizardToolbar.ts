import { type ToolbarConfig } from '@enonic/lib-admin-ui/ui/toolbar/Toolbar';
import { CONFIG } from '@enonic/lib-admin-ui/util/Config';
import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { normalizeContentPathName } from '../../v6/shared/lib/cms/content/paths';
import { ContentName } from '../content/ContentName';
import { type ContentSummaryAndCompareStatus } from '../content/ContentSummaryAndCompareStatus';
import { UrlHelper } from '../util/UrlHelper';
import { type ContentWizardActions } from '../wizard/action/ContentWizardActions';
import {
    $wizardToolbar,
    resetWizardToolbar,
    setWizardToolbarContent,
} from '../../v6/pages/wizard/model/wizardToolbar.store';
import { $wizardDraftName, setDraftName } from '../../v6/pages/wizard/model/wizardContent.store';
import {
    unwatchWizardCollaborators,
    watchWizardCollaborators,
} from '../../v6/pages/wizard/model/wizardCollaborators.service';
import {
    unwatchWizardPublishRequest,
    watchWizardPublishRequest,
} from '../../v6/pages/wizard/model/wizardPublishRequest.service';
import { getActiveProjectName } from '../../v6/entities/project/activeProject.store';
import { openRenameContentDialog } from '../../v6/features/rename/model/renameContentDialog.store';
import { LAYERS_WIDGET_NAME } from '../../v6/shared/lib/widget/layers';
import { ContentWizardToolbarElement as V6ContentWizardToolbarElement } from '../../v6/widgets/browse-toolbar/ContentWizardToolbar';
import { openContextWidget } from '../../v6/widgets/context-panel/openContextWidget';

export type ContentWizardToolbarConfig = ToolbarConfig & {
    actions: ContentWizardActions;
    onContentRenameConfirmed?: (newName: string) => void;
};

class ContentWizardToolbarElement extends V6ContentWizardToolbarElement {
    ariaLabel: string = i18n('wcag.contenteditor.toolbar.label');

    private readonly config: ContentWizardToolbarConfig;

    private item: ContentSummaryAndCompareStatus;

    constructor(config: ContentWizardToolbarConfig) {
        super({
            onProjectBack: () => {
                this.handleProjectBackClicked();
            },
            onLayersClick: () => {
                this.handleLayersClicked();
            },
            onContentPathClick: () => {
                this.handleContentPathClicked();
            },
        });

        this.config = config;
        this.getHTMLElement().classList.remove('contents');

        this.initElements();
        this.initListeners();
    }

    private initElements(): void {
        resetWizardToolbar();

        if (this.isCollaborationEnabled() && this.getItem()) {
            watchWizardCollaborators(this.getItem().getContentId().toString());
        }
    }

    private initListeners(): void {
        this.onRemoved(() => {
            unwatchWizardCollaborators();
            unwatchWizardPublishRequest();
            resetWizardToolbar();
        });
    }

    setItem(item: ContentSummaryAndCompareStatus): void {
        this.item = item;
        setWizardToolbarContent(item);
        watchWizardPublishRequest(item);

        if (this.isCollaborationEnabled()) {
            watchWizardCollaborators(item.getContentId().toString());
        }
    }

    getItem(): ContentSummaryAndCompareStatus {
        return this.item;
    }

    private handleProjectBackClicked(): void {
        window.location.href = UrlHelper.createContentBrowseUrl(getActiveProjectName());
    }

    private handleContentPathClicked(): void {
        if (!$wizardToolbar.get().canRenameContentPath) {
            return;
        }

        const path = this.item?.getPath();
        if (!path) {
            return;
        }

        const draftName = $wizardDraftName.get()?.toString() || '';
        const initialName = normalizeContentPathName(draftName) || normalizeContentPathName(path.getName());
        const persistedName = normalizeContentPathName(path.getName());

        void openRenameContentDialog({
            parentPath: path.getParentPath(),
            initialName,
            persistedName,
            isPublished: this.config.actions.isOnline(),
        }).then((newName?: string) => {
            if (!newName) {
                return;
            }

            setDraftName(new ContentName(newName));

            this.config.onContentRenameConfirmed?.(newName);

            const saveAction = this.config.actions.getSaveAction();
            saveAction.setEnabled(true);
            saveAction.execute();
        });
    }

    private handleLayersClicked(): void {
        openContextWidget(LAYERS_WIDGET_NAME);
    }

    private isCollaborationEnabled(): boolean {
        return CONFIG.isTrue('enableCollaboration');
    }
}

export { ContentWizardToolbarElement as ContentWizardToolbar };
