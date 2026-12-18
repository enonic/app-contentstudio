import { PreviewActionHelper } from '../../../../app/action/PreviewActionHelper';
import { getCurrentItems } from '../../../entities/content';
import { openDeleteDialog } from '../../../features/delete/model/deleteDialog.store';
import { openDuplicateDialog } from '../../../features/duplicate/model/duplicateDialog.store';
import { openNewIssueDialog } from '../../../features/issues/model/newIssueDialog.store';
import { openMoveDialog } from '../../../features/move/model/moveDialog.store';
import { openNewContentDialog } from '../../../features/new-content/model/newContentDialog.store';
import { openPublishDialog } from '../../../features/publish/model/publishDialog.commands';
import { openRequestPublishDialog } from '../../../features/request-publish/model/requestPublishDialog.store';
import { openSortDialog } from '../../../features/sort/model/sortDialog.store';
import { openUnpublishDialog } from '../../../features/unpublish/model/unpublishDialog.store';
import { i18n } from '../../../shared/i18n';
import { openEditContentTab } from '../../../shared/lib/url/navigation';
import { notifyWarning } from '../../../shared/notifications';
import { $activeWidget } from '../../../widgets/inspectors/model/liveViewWidgets.store';
import { getResolvedPreviewExtension } from '../../../widgets/preview-panel/model/previewResolution.store';
import { $browseActions, type BrowseActionId } from './browseActions.store';
import { toggleBrowseSearch } from './browseSearch.service';

// ! Kept apart from the store: the preview widgets store loads its data on import,
// ! so nothing that starts with the application may import this file.

const MAX_ITEMS_TO_EDIT = 50;
const MAX_ITEMS_TO_PREVIEW = 10;

let previewHelper: PreviewActionHelper | undefined;

function editCurrentItems(): void {
    const contents = [...getCurrentItems()];

    if (contents.length > MAX_ITEMS_TO_EDIT) {
        notifyWarning(i18n('notify.edit.tooMuch'));
    } else {
        contents.forEach((content) => openEditContentTab(content.getId()));
    }
}

function sortCurrentItem(): void {
    const item = getCurrentItems().at(0);

    if (item != null) openSortDialog(item);
}

function previewCurrentItems(): void {
    const items = [...getCurrentItems()];

    if (items.length >= MAX_ITEMS_TO_PREVIEW) {
        notifyWarning(i18n('notify.preview.tooMuch', MAX_ITEMS_TO_PREVIEW));
        return;
    }

    previewHelper ??= new PreviewActionHelper();
    previewHelper.openWindows(items, getResolvedPreviewExtension() ?? $activeWidget.get());
}

const COMMANDS: Record<BrowseActionId, () => void> = {
    new: () => openNewContentDialog(getCurrentItems()[0]),
    edit: editCurrentItems,
    archive: () => openDeleteDialog([...getCurrentItems()]),
    duplicate: () => openDuplicateDialog([...getCurrentItems()]),
    move: () => openMoveDialog([...getCurrentItems()]),
    sort: sortCurrentItem,
    preview: previewCurrentItems,
    publish: () => openPublishDialog([...getCurrentItems()], false),
    publishTree: () => openPublishDialog([...getCurrentItems()], true),
    unpublish: () => openUnpublishDialog([...getCurrentItems()]),
    requestPublish: () => openRequestPublishDialog([...getCurrentItems()]),
    createIssue: () => openNewIssueDialog([...getCurrentItems()]),
    search: toggleBrowseSearch,
};

/** Runs the action only while the store reports it enabled. */
export function executeBrowseAction(id: BrowseActionId): void {
    if (!$browseActions.get()[id].enabled) return;

    COMMANDS[id]();
}
