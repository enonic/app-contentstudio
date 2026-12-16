import { type ReactElement } from 'react';
import { BrowseMobileDependencies } from '../../../features/search/ui/BrowseFilterPanel';
import { ContentTreeList } from '../../../widgets/browse-grid/ContentTreeList';
import { TreeListToolbar } from '../../../widgets/browse-tree/TreeListToolbar';
import { executeBrowseAction } from '../model/browseActions.commands';
import { BrowseTreeContextMenu } from './BrowseTreeContextMenu';

const BROWSE_GRID_PANEL_NAME = 'BrowseGridPanel';

const editCurrentItems = (): void => executeBrowseAction('edit');

export const BrowseGridPanel = (): ReactElement => {
    return (
        <div data-component={BROWSE_GRID_PANEL_NAME} className="flex size-full flex-col overflow-hidden">
            <BrowseMobileDependencies />
            <TreeListToolbar />
            <ContentTreeList contextMenu={BrowseTreeContextMenu} onEdit={editCurrentItems} />
        </div>
    );
};

BrowseGridPanel.displayName = BROWSE_GRID_PANEL_NAME;
