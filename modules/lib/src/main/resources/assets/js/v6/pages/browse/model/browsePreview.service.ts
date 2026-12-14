import { $activeWidget } from '../../../widgets/inspectors/model/liveViewWidgets.store';
import {
    refreshBrowsePreview,
    renderBrowsePreviewWith,
    resetBrowsePreview,
    syncBrowsePreviewLoading,
} from './browsePreview.store';
import { $previewRefreshRequested } from '../../../widgets/preview-panel/model/previewPanel.store';
import { $previewResolution } from '../../../widgets/preview-panel/model/previewResolution.store';

let unsubscribers: (() => void)[] = [];

// ! Browse only: the wizard resolves its own preview through the same store.
export const start = (): void => {
    if (unsubscribers.length > 0) return;

    unsubscribers = [
        $previewResolution.subscribe(syncBrowsePreviewLoading),
        $previewRefreshRequested.listen(refreshBrowsePreview),
        $activeWidget.listen(renderBrowsePreviewWith),
    ];
};

export const stop = (): void => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
    resetBrowsePreview();
};
