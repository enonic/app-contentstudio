import { Router } from '../../app/Router';
import { start as startContentFilterService } from '../features/search/model/contentFilter.service';
import { start as startBrowseActionsService } from '../pages/browse/model/browseActions.service';
import { start as startBrowseLayoutService } from '../pages/browse/model/browseLayout.service';
import { start as startBrowsePreviewService } from '../pages/browse/model/browsePreview.service';
import { routeBrowseUrl } from '../pages/browse/model/browseRoute.service';
import { start as startBrowseSearchService } from '../pages/browse/model/browseSearch.service';
import { setMode } from '../shared/app-state/mode.store';
import { start as startSidebarWidgetsService } from '../widgets/context-panel/model/sidebarWidgets.service';

/**
 * Switches the React root to the browse shell. Called from the application
 * bootstrap once the projects are resolved and one of them is active.
 */
export function startBrowseApp(): void {
    // ! Read before the sidebar service rewrites the hash to the active widget.
    const path = Router.getPath();

    startSidebarWidgetsService();
    startBrowseActionsService();
    startContentFilterService();
    startBrowseSearchService();
    startBrowsePreviewService();
    startBrowseLayoutService();
    setMode('browser');
    routeBrowseUrl(path);
}
