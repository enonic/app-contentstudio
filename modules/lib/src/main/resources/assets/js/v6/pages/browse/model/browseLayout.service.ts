import {
    $contextPanelMode,
    $isContextLayoutMeasured,
    setContextOpen,
    setMobilePreviewOpen,
    shouldCollapseContextInitially,
} from '../../../shared/app-state/browsePanels.store';
import { $activeWidgetId } from '../../../widgets/context-panel/model/contextWidgets.store';

//
// * Browse Layout Service
//
// Applies the rules of the browse panels that depend on the measured width:
// the context panel opens on a wide screen once, and the mobile preview closes
// when the layout is no longer mobile.
// Started explicitly with the browse app; never a side effect of importing.
//

let unsubscribers: (() => void)[] = [];

function watchInitialContextOpen(): () => void {
    let isHandled = false;

    return $isContextLayoutMeasured.subscribe((measured) => {
        if (!measured || isHandled) return;
        isHandled = true;

        if (!shouldCollapseContextInitially() && $activeWidgetId.get() != null) {
            setContextOpen(true);
        }
    });
}

export const start = (): void => {
    if (unsubscribers.length > 0) return;

    unsubscribers = [
        $contextPanelMode.subscribe((mode, previousMode) => {
            const isMobile = mode === 'mobile';
            if (previousMode !== undefined && isMobile === (previousMode === 'mobile')) return;

            if (!isMobile) setMobilePreviewOpen(false);
        }),
        watchInitialContextOpen(),
    ];
};

export const stop = (): void => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
};
