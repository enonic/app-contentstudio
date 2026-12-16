import { ResponsiveManager } from '@enonic/lib-admin-ui/ui/responsive/ResponsiveManager';
import { cn } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { createPortal, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type { Layout } from 'react-resizable-panels';
import {
    $contextPanelMode,
    $isContextOpen,
    $isMobilePreviewOpen,
    setContextLayoutMetrics,
} from '../../../../shared/app-state/browsePanels.store';
import { LayoutTokens } from '../../../../shared/ui/layout.tokens';
import { SplitView } from '../../../../shared/ui/split-view';
import {
    $isContentFilterOpen,
    $isDependencySearchPending,
} from '../../../../features/search/model/contentFilter.store';
import { BrowseFilterPanel } from '../../../../features/search/ui/BrowseFilterPanel';
import { ContextPanelView } from '../../../../widgets/context-panel/ui/ContextPanelView';
import { FloatingContextPanel } from '../../../../widgets/context-panel/ui/FloatingContextPanel';
import { BrowseGridPanel } from '../BrowseGridPanel';
import { BrowsePreviewPanel } from '../BrowsePreviewPanel';
import { GRID_PANEL_ID, resolveBrowsePanelLayout } from './resolveBrowsePanelLayout';

const CONTEXT_MIN_WIDTH = LayoutTokens.contextPanel.minWidth;
const RESIZE_NOTIFY_DELAY_MS = 200;
// An opening filter comes out of the preview, a docking context out of the
// grid, so the panel in between keeps its width. Every hosted panel keeps a
// usable minimum.
const GRID_DEFAULT_SIZE = '38%';
const PANEL_MIN_WIDTH_PX = 300;
const PANEL_MIN_WIDTH = `${PANEL_MIN_WIDTH_PX}px`;
const FILTER_DEFAULT_WIDTH_PX = 300;
const FILTER_DEFAULT_WIDTH = `${FILTER_DEFAULT_WIDTH_PX}px`;

const PANEL_IDS = [GRID_PANEL_ID, 'preview'];
const PANEL_IDS_WITH_FILTER = ['filter', ...PANEL_IDS];
const PANEL_IDS_WITH_CONTEXT = [...PANEL_IDS, 'context'];
const PANEL_IDS_WITH_FILTER_AND_CONTEXT = ['filter', ...PANEL_IDS, 'context'];

const getPanelIds = (withFilter: boolean, withContext: boolean): string[] => {
    if (withFilter) return withContext ? PANEL_IDS_WITH_FILTER_AND_CONTEXT : PANEL_IDS_WITH_FILTER;
    return withContext ? PANEL_IDS_WITH_CONTEXT : PANEL_IDS;
};

//
// * BrowseFilterSlot
//

type BrowseFilterSlotProps = {
    node: HTMLElement;
};

// The place where the filter panel is shown: the split panel on desktop, the overlay on mobile.
const BrowseFilterSlot = ({ node }: BrowseFilterSlotProps): ReactElement => {
    const hostRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const host = hostRef.current;
        if (host == null) return;

        host.appendChild(node);

        return () => {
            // ! The next slot may already hold the node.
            if (node.parentElement === host) node.remove();
        };
    }, [node]);

    return <div ref={hostRef} className="size-full" />;
};

BrowseFilterSlot.displayName = 'BrowseFilterSlot';

function createFilterNode(): HTMLElement {
    const node = document.createElement('div');
    node.className = 'size-full';

    return node;
}

//
// * BrowseLayout
//

const BROWSE_LAYOUT_NAME = 'BrowseLayout';
const STORAGE_ID = 'browse-layout';

export const BrowseLayout = (): ReactElement => {
    const isContextOpen = useStore($isContextOpen);
    const mode = useStore($contextPanelMode);
    const isMobilePreviewOpen = useStore($isMobilePreviewOpen);
    const isFilterOpen = useStore($isContentFilterOpen);
    const isDependencySearchPending = useStore($isDependencySearchPending);

    // ! The filter panel is rendered once, into a node that the slots move. It stays mounted while it is closed
    // ! and through the change between desktop and mobile, so it keeps its state: the opened lists, the typed text.
    const [filterNode] = useState(createFilterNode);

    const rootRef = useRef<HTMLDivElement>(null);
    const totalWidthRef = useRef(0);

    const publishMetrics = useCallback(() => {
        const totalWidth = totalWidthRef.current;
        // ! Mode uses the docked panel's min width, never the live-dragged width:
        // dragging the panel wider must not flip it to floating mid-drag.
        setContextLayoutMetrics({ totalWidth, contextWidth: CONTEXT_MIN_WIDTH, windowWidth: window.innerWidth });
    }, []);

    useEffect(() => {
        const root = rootRef.current;
        if (root == null) return;

        const observer = new ResizeObserver(() => {
            const width = root.getBoundingClientRect().width;
            // A hidden app (e.g. Archive in CS+) reports 0 and must not clobber the shared metrics.
            if (width <= 0) return;

            totalWidthRef.current = width;
            publishMetrics();
        });
        observer.observe(root);

        return () => observer.disconnect();
    }, [publishMetrics]);

    // The preview panel and its toolbar measure again only on ResponsiveManager events.
    // ? The timer is owned here instead of AppHelper.debounce, which returns
    // no handle to cancel a pending fire before unmount.
    const resizeTimerRef = useRef<number>(undefined);

    useEffect(() => () => window.clearTimeout(resizeTimerRef.current), []);

    const handlePanelResize = useCallback(() => {
        window.clearTimeout(resizeTimerRef.current);
        resizeTimerRef.current = window.setTimeout(() => ResponsiveManager.fireResizeEvent(), RESIZE_NOTIFY_DELAY_MS);
    }, []);

    const handleResolveLayout = useCallback(
        (previous: Layout, next: Layout): Layout | undefined =>
            resolveBrowsePanelLayout(previous, next, {
                totalWidth: totalWidthRef.current,
                panelMinWidth: PANEL_MIN_WIDTH_PX,
                filterDefaultWidth: FILTER_DEFAULT_WIDTH_PX,
                contextDefaultWidth: CONTEXT_MIN_WIDTH,
            }),
        [],
    );

    const isMobile = mode === 'mobile';

    // ! Grid and preview stay mounted through mode changes: re-parenting would
    // reload the preview iframe. Mobile visibility is collapse, not unmount.
    const gridCollapsed = isMobile && isMobilePreviewOpen;
    const previewCollapsed = isMobile && !isMobilePreviewOpen;

    const showFilterSplitPanel = isFilterOpen && !isMobile;
    const showMobileFilter = isFilterOpen && isMobile;
    const showDockedContext = isContextOpen && mode === 'docked';
    const showFloatingContext = isContextOpen && mode === 'floating';
    const showMobileContext = isContextOpen && isMobile;

    const panelIds = getPanelIds(showFilterSplitPanel, showDockedContext);

    // top-15 clears the 60px toolbar.
    return (
        <div
            ref={rootRef}
            data-component={BROWSE_LAYOUT_NAME}
            className={cn('absolute inset-x-0 bottom-0 top-15', isMobile && 'overflow-hidden')}
        >
            <SplitView
                orientation="horizontal"
                storageId={STORAGE_ID}
                panelIds={panelIds}
                resolveLayoutOnPanelsChange={handleResolveLayout}
                className="size-full"
            >
                {showFilterSplitPanel && (
                    <>
                        <SplitView.Panel
                            id="filter"
                            defaultSize={FILTER_DEFAULT_WIDTH}
                            minSize={FILTER_DEFAULT_WIDTH}
                            groupResizeBehavior="preserve-pixel-size"
                            onResize={handlePanelResize}
                        >
                            <BrowseFilterSlot node={filterNode} />
                        </SplitView.Panel>
                        <SplitView.Handle id="filter-handle" variant="thin" />
                    </>
                )}
                <SplitView.Panel
                    id={GRID_PANEL_ID}
                    data-primary-content-hidden={
                        gridCollapsed ||
                        showMobileContext ||
                        (showMobileFilter && !isDependencySearchPending) ||
                        undefined
                    }
                    defaultSize={GRID_DEFAULT_SIZE}
                    minSize={isMobile ? undefined : PANEL_MIN_WIDTH}
                    collapsible={isMobile}
                    collapsed={gridCollapsed}
                    onResize={handlePanelResize}
                >
                    <BrowseGridPanel />
                </SplitView.Panel>
                {!isMobile && <SplitView.Handle id="grid-preview-handle" variant="thin" />}
                <SplitView.Panel
                    id="preview"
                    minSize={isMobile ? undefined : PANEL_MIN_WIDTH}
                    collapsible={isMobile}
                    collapsed={previewCollapsed}
                    onResize={handlePanelResize}
                >
                    <BrowsePreviewPanel />
                </SplitView.Panel>
                {showDockedContext && (
                    <>
                        <SplitView.Handle id="context-handle" variant="thin" />
                        <SplitView.Panel
                            id="context"
                            defaultSize={`${CONTEXT_MIN_WIDTH}px`}
                            minSize={`${CONTEXT_MIN_WIDTH}px`}
                            groupResizeBehavior="preserve-pixel-size"
                            onResize={handlePanelResize}
                        >
                            <ContextPanelView />
                        </SplitView.Panel>
                    </>
                )}
            </SplitView>
            {createPortal(<BrowseFilterPanel />, filterNode)}
            {showFloatingContext && (
                <FloatingContextPanel boundsSelector='[data-component="BrowseLayout"]' onResized={handlePanelResize}>
                    <ContextPanelView className="min-w-0 grow" />
                </FloatingContextPanel>
            )}
            {showMobileContext && (
                <div data-component="BrowseLayout.MobileContext" className="absolute inset-0 bg-surface-neutral">
                    <ContextPanelView selector={false} />
                </div>
            )}
            {showMobileFilter && (
                <div
                    data-component="BrowseLayout.MobileFilter"
                    aria-hidden={isDependencySearchPending || undefined}
                    className={cn(
                        'absolute inset-0 bg-surface-neutral',
                        isDependencySearchPending && 'invisible pointer-events-none',
                    )}
                >
                    <BrowseFilterSlot node={filterNode} />
                </div>
            )}
        </div>
    );
};

BrowseLayout.displayName = BROWSE_LAYOUT_NAME;
