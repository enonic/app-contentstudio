import { IdProvider } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import type { ReactElement } from 'react';
import { render } from 'react-dom';
import { initFormTypes } from '../features/shared/form/input-types';
import { start as startApplicationCachesService } from './applicationCaches.service';
import { start as startKeyBindingsGuard } from './keyBindingsGuard.service';
import { start as startProjectSwitchService } from './projectSwitch.service';
import { startSocketService } from '../shared/socket';
import { startApplicationEvents } from '../entities/application';
import { startContentService } from '../entities/content';
import { start as startDeleteDialogService } from '../features/delete/model/deleteDialog.service';
import { start as startDuplicateDialogService } from '../features/duplicate/model/duplicateDialog.service';
import { start as startIssueDialogService } from '../features/issues/model/issueDialog.service';
import { start as startIssueDialogDetailsService } from '../features/issues/model/issueDialogDetails.service';
import { start as startNewIssueDialogService } from '../features/issues/model/newIssueDialog.service';
import { start as startProjectDialogService } from '../features/manage-project/model/projectDialog.service';
import { start as startPublicationDialogService } from '../features/publication/model/publicationDialog.service';
import { start as startPublishDialogService } from '../features/publish/model/publishDialog.service';
import { start as startSortDialogService } from '../features/sort/model/sortDialog.service';
import { start as startUnpublishDialogService } from '../features/unpublish/model/unpublishDialog.service';
import { start as startContextContentService } from '../widgets/context-panel/model/contextContent.service';
import { start as startContextWidgetsService } from '../widgets/context-panel/model/contextWidgets.service';
import { start as startPreviewPanelService } from '../widgets/preview-panel/model/previewPanel.service';
import { setActiveProjectResolver } from '../shared/lib/url/cms';
import { $isWizard } from '../shared/app-state/app.store';
import { getRequestProjectId } from '../entities/project';
import { BrowsePage } from '../pages/browse/BrowsePage';
import { setBrowseSidebarOpen } from '../pages/browse/model/browseSidebar.store';
import { WizardPage } from '../pages/wizard/ui/WizardPage';
import { BROWSE_MAIN_ID, PRIMARY_CONTENT_FOCUS_SELECTOR, WIZARD_MAIN_ID } from '../shared/lib/dom/mainContent';
import { ConfirmDialogHost } from '../shared/ui/dialogs/ConfirmDialogHost';
import { SkipToContent } from '../shared/ui/SkipToContent';

const APP_NAME = 'App';

/**
 * The application root. The browse page owns the whole browse layout; the
 * wizard page still renders only dialogs next to the legacy wizard panel.
 */
const App = (): ReactElement => {
    const isWizard = useStore($isWizard);

    return (
        <>
            <SkipToContent
                targetId={isWizard ? WIZARD_MAIN_ID : BROWSE_MAIN_ID}
                primaryTargetSelector={isWizard ? undefined : PRIMARY_CONTENT_FOCUS_SELECTOR}
                onBeforeFocus={isWizard ? undefined : () => setBrowseSidebarOpen(false)}
            />
            {isWizard ? <WizardPage /> : <BrowsePage />}
            <ConfirmDialogHost />
        </>
    );
};

App.displayName = APP_NAME;

let host: HTMLElement | undefined;

/**
 * Starts the app-wide services and renders the application root into the body.
 * Called once from the application bootstrap; later calls are no-ops.
 */
export function mountApp(): void {
    if (host) {
        return;
    }

    initFormTypes();
    setActiveProjectResolver(getRequestProjectId);
    startSocketService();
    startApplicationEvents();
    startContentService();
    startApplicationCachesService();
    startProjectSwitchService();
    startKeyBindingsGuard();
    startContextContentService();
    startContextWidgetsService();
    startPreviewPanelService();
    startDeleteDialogService();
    startDuplicateDialogService();
    startIssueDialogService();
    startIssueDialogDetailsService();
    startNewIssueDialogService();
    startProjectDialogService();
    startPublishDialogService();
    startPublicationDialogService();
    startSortDialogService();
    startUnpublishDialogService();

    host = document.createElement('div');
    host.dataset.component = APP_NAME;
    host.className = 'contents';
    document.body.prepend(host);

    render(
        <IdProvider prefix={APP_NAME}>
            <App />
        </IdProvider>,
        host,
    );
}
