import { RepositoryEvent } from '@enonic/lib-admin-ui/content/event/RepositoryEvent';
import { $currentIds, hasCurrentItems } from '../../../entities/content';
import { onActiveProjectChanged } from '../../../entities/project';
import { createDebounce } from '../../../shared/lib/timing/createDebounce';
import { createRunOnceAndDebounce } from '../../../shared/lib/timing/createRunOnceAndDebounce';
import {
    $contentArchived,
    $contentCreated,
    $contentDeleted,
    $contentDuplicated,
    $contentMoved,
    $contentPermissionsUpdated,
    $contentPublished,
    $contentUnpublished,
    $contentUpdated,
} from '../../../shared/socket/socket.store';
import { $activeWidget } from '../../../widgets/inspectors/model/liveViewWidgets.store';
import { $previewRefreshRequested } from '../../../widgets/preview-panel/model/previewPanel.store';
import { $previewResolution } from '../../../widgets/preview-panel/model/previewResolution.store';
import {
    refreshBrowsePreview,
    renderBrowsePreviewWith,
    resetBrowsePreview,
    syncBrowsePreviewLoading,
    updateBrowsePreview,
} from './browsePreview.store';

//
// * Browse Preview Service
//
// Keeps the browse preview in step with the selection, with the content changes
// the server reports and with the preview extension.
// Started explicitly with the browse app; never a side effect of importing.
//

const SELECTION_SETTLE_DELAY_MS = 50;
const SELECTION_REPEAT_DELAY_MS = 250;
const CONTENT_CHANGE_DELAY_MS = 300;

const CONTENT_CHANGES = [
    $contentCreated,
    $contentUpdated,
    $contentDeleted,
    $contentArchived,
    $contentMoved,
    $contentPublished,
    $contentUnpublished,
    $contentDuplicated,
    $contentPermissionsUpdated,
];

let unsubscribers: (() => void)[] = [];

// The first selection shows at once. While the selection keeps changing, for example
// with the arrow keys, the preview waits for the last of the changes.
const updateForSelection = createRunOnceAndDebounce(updateBrowsePreview, SELECTION_REPEAT_DELAY_MS);

// ? One click can change the selection twice: it clears the old one and sets the new one.
const handleSelectionChanged = createDebounce(updateForSelection, SELECTION_SETTLE_DELAY_MS);

const updateForContent = createDebounce(updateBrowsePreview, CONTENT_CHANGE_DELAY_MS);

function handleContentChanged(event: unknown): void {
    if (event == null || !hasCurrentItems()) return;

    updateForContent();
}

function watchRepository(): () => void {
    const handler = (event: RepositoryEvent): void => {
        if (event.isRestored()) updateBrowsePreview();
    };

    RepositoryEvent.on(handler);

    return () => RepositoryEvent.un(handler);
}

// ! Browse only: the wizard resolves its own preview through the same store.
export const start = (): void => {
    if (unsubscribers.length > 0) return;

    unsubscribers = [
        $previewResolution.subscribe(syncBrowsePreviewLoading),
        $previewRefreshRequested.listen(refreshBrowsePreview),
        $activeWidget.listen(renderBrowsePreviewWith),
        $currentIds.listen(handleSelectionChanged),
        ...CONTENT_CHANGES.map((store) => store.listen(handleContentChanged)),
        watchRepository(),
        onActiveProjectChanged(updateBrowsePreview),
    ];
};

export const stop = (): void => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
    handleSelectionChanged.cancel();
    updateForSelection.cancel();
    updateForContent.cancel();
    resetBrowsePreview();
};
