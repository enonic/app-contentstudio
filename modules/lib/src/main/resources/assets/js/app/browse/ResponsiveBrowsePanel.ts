import { BrowsePanel } from '@enonic/lib-admin-ui/app/browse/BrowsePanel';
import { Body } from '@enonic/lib-admin-ui/dom/Body';
import { Panel } from '@enonic/lib-admin-ui/ui/panel/Panel';
import { Toolbar, type ToolbarConfig } from '@enonic/lib-admin-ui/ui/toolbar/Toolbar';
import type Q from 'q';
import { type BrowseHostConfig, BrowseLayoutElement } from '../../v6/pages/browse/ui/layout/BrowseLayout';
import {
    $contextPanelMode,
    $isContextLayoutMeasured,
    setContextOpen,
    setMobilePreviewOpen,
    shouldCollapseContextInitially,
} from '../../v6/shared/app-state/browsePanels.store';
import { $isContentFilterOpen, setContentFilterOpen } from '../../v6/features/search/model/contentFilter.store';
import { $activeWidgetId } from '../../v6/widgets/context-panel/model/contextWidgets.store';
import { updateBrowsePreview } from '../../v6/pages/browse/model/browsePreview.store';

export abstract class ResponsiveBrowsePanel extends BrowsePanel {
    static MOBILE_MODE_CLASS = 'mobile-mode';

    declare protected browseToolbar: Toolbar<ToolbarConfig>;
    protected browseLayout: BrowseLayoutElement;

    // Bypasses BrowsePanel splits: placement is owned by the v6 BrowseLayout.
    protected initElements(): void {
        this.selectableListBoxPanel = this.createListBoxPanel();
        this.keyNavigator = this.createKeyNavigator();
        this.browseToolbar = this.createToolbar();

        this.browseLayout = new BrowseLayoutElement({
            gridPanel: this.selectableListBoxPanel,
            ...this.getBrowseHostConfig(),
        });

        this.selectableListBoxPanel.getWrapper().setSkipFirstClickOnFocus(true);
    }

    protected initListeners(): void {
        super.initListeners();

        $contextPanelMode.subscribe((mode, prevMode) => {
            const isMobile = mode === 'mobile';
            if (prevMode !== undefined && isMobile === (prevMode === 'mobile')) return;

            if (!isMobile) {
                setMobilePreviewOpen(false);
            }

            Body.get().toggleClass(ResponsiveBrowsePanel.MOBILE_MODE_CLASS, isMobile);
            this.toggleClass(ResponsiveBrowsePanel.MOBILE_MODE_CLASS, isMobile);
            this.selectableListBoxPanel.toggleClass(ResponsiveBrowsePanel.MOBILE_MODE_CLASS, isMobile);
        });

        // Auto-open on wide screens once the layout reports its first measurement.
        let unsubscribeInitialOpen: (() => void) | undefined;
        unsubscribeInitialOpen = $isContextLayoutMeasured.subscribe((measured: boolean) => {
            if (!measured) return;
            unsubscribeInitialOpen?.();
            unsubscribeInitialOpen = undefined;

            if (!shouldCollapseContextInitially() && $activeWidgetId.get() != null) {
                setContextOpen(true);
            }
        });
    }

    // Filter state lives in $isContentFilterOpen; BrowseLayout renders it.
    toggleFilterPanel(): void {
        setContentFilterOpen(!$isContentFilterOpen.get());
    }

    protected showFilterPanel(): void {
        setContentFilterOpen(true);
    }

    protected hideFilterPanel(): void {
        setContentFilterOpen(false);
    }

    protected filterPanelIsHidden(): boolean {
        return !$isContentFilterOpen.get();
    }

    // The one place a subclass (Archive in CS+) configures the v6 layout.
    protected getBrowseHostConfig(): BrowseHostConfig {
        return { storageId: 'browse-layout' };
    }

    protected createToolbar(): Toolbar<ToolbarConfig> {
        return new Toolbar();
    }

    // The preview is the v6 BrowsePreviewPanel inside BrowseLayout.
    protected updatePreviewItem(): void {
        updateBrowsePreview();
    }

    protected togglePreviewPanelDependingOnScreenSize(): void {
        // Preview visibility is owned by BrowseLayout.
    }

    // Bypasses BrowsePanel.doRender.
    doRender(): Q.Promise<boolean> {
        return Panel.prototype.doRender.call(this).then(() => {
            this.browseToolbar.addClass('browse-toolbar');
            this.appendChild(this.browseToolbar);
            this.appendChild(this.browseLayout);
            this.addClass('responsive-browse-panel');

            return true;
        });
    }
}
