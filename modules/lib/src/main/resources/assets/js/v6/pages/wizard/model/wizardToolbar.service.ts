import { CONFIG } from '@enonic/lib-admin-ui/util/Config';
import { ContentName } from '../../../../app/content/ContentName';
import type { ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import { UrlHelper } from '../../../../app/util/UrlHelper';
import { getActiveProjectName } from '../../../entities/project/activeProject.store';
import { openRenameContentDialog } from '../../../features/rename/model/renameContentDialog.store';
import { normalizeContentPathName } from '../../../shared/lib/cms/content/paths';
import { isOnline } from '../../../shared/lib/cms/content/status';
import { LAYERS_WIDGET_NAME } from '../../../shared/lib/widget/layers';
import { openContextWidget } from '../../../widgets/context-panel/openContextWidget';
import { unwatchWizardCollaborators, watchWizardCollaborators } from './wizardCollaborators.service';
import { $wizardDraftName, setDraftName } from './wizardContent.store';
import { unwatchWizardPublishRequest, watchWizardPublishRequest } from './wizardPublishRequest.service';
import { $wizardToolbar, resetWizardToolbar, setWizardToolbarContent } from './wizardToolbar.store';

type RenamedListener = (newName: string) => void;

let toolbarItem: ContentSummaryAndCompareStatus | undefined;

let renamedListener: RenamedListener | undefined;

function isCollaborationEnabled(): boolean {
    return CONFIG.isTrue('enableCollaboration');
}

export function startWizardToolbar(): void {
    toolbarItem = undefined;
    resetWizardToolbar();
}

/** Shows the content in the wizard toolbar and watches its publish request and its collaborators. */
export function setWizardToolbarItem(item: ContentSummaryAndCompareStatus): void {
    toolbarItem = item;
    setWizardToolbarContent(item);
    watchWizardPublishRequest(item);

    if (isCollaborationEnabled()) {
        watchWizardCollaborators(item.getContentId().toString());
    }
}

export function stopWizardToolbar(): void {
    toolbarItem = undefined;
    renamedListener = undefined;
    unwatchWizardCollaborators();
    unwatchWizardPublishRequest();
    resetWizardToolbar();
}

/** The listener is called after the user confirms a new name; the draft name is already set. */
export function onWizardContentRenamed(listener: RenamedListener): void {
    renamedListener = listener;
}

export function openActiveProjectBrowse(): void {
    window.location.href = UrlHelper.createContentBrowseUrl(getActiveProjectName());
}

export function openWizardLayers(): void {
    openContextWidget(LAYERS_WIDGET_NAME);
}

export function renameWizardContent(): void {
    if (!$wizardToolbar.get().canRenameContentPath) return;

    const path = toolbarItem?.getPath();
    if (!path) return;

    const draftName = $wizardDraftName.get()?.toString() || '';
    const persistedName = normalizeContentPathName(path.getName());
    const summary = toolbarItem.getContentSummary();

    void openRenameContentDialog({
        parentPath: path.getParentPath(),
        initialName: normalizeContentPathName(draftName) || persistedName,
        persistedName,
        isPublished: !!summary && isOnline(summary),
    }).then((newName?: string) => {
        if (!newName) return;

        setDraftName(new ContentName(newName));
        renamedListener?.(newName);
    });
}
