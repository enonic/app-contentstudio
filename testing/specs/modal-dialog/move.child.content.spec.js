/**
 * Created on 27.01.2022. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const MoveContentDialog = require('../../page_objects/browsepanel/move.content.dialog');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const contentBuilder = require('../../libs/content.builder');
const WizardVersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const CompareContentVersionsDialog = require('../../page_objects/compare.content.versions.dialog');
const ConfirmationDialog = require('../../page_objects/confirmation.dialog');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const DetailsWidgetContentSection = require('../../page_objects/details_panel/details.widget.content.section');

describe(`move.child.content.spec: tests for moving a child folder - 'Move' dialog, deleting the former parent, 'Moved' version item and the status of the moved published folder`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let PARENT_FOLDER;
    let CHILD_FOLDER;
    let FOLDER;

    it(`Preconditions: parent folder with a child folder and one more folder in the root should be added`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let displayName1 = appConst.generateRandomName('parent');
        let displayName2 = appConst.generateRandomName('child');
        let displayName3 = appConst.generateRandomName('folder');
        PARENT_FOLDER = contentBuilder.buildFolder(displayName1);
        CHILD_FOLDER = contentBuilder.buildFolder(displayName2);
        FOLDER = contentBuilder.buildFolder(displayName3);
        // 1. Add the parent folder:
        await studioUtils.doAddFolder(PARENT_FOLDER);
        // 2. Select the parent folder:
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 3. Add a child folder in the selected parent:
        await studioUtils.doAddFolder(CHILD_FOLDER);
        await contentBrowsePanel.pause(400);
        // 4. Unselect the parent folder and add one more folder in the root directory:
        await contentBrowsePanel.clickOnRowByDisplayName(PARENT_FOLDER.displayName);
        await studioUtils.doAddFolder(FOLDER);
    });

    it(`GIVEN a target folder is selected in 'Move' dialog WHEN the selected option has been removed THEN 'Move' button gets disabled`, async () => {
        let moveContentDialog = new MoveContentDialog();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the child folder:
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        // 2. Open 'Move' dialog:
        await contentBrowsePanel.clickOnMoveButton();
        await moveContentDialog.waitForOpened();
        // 3. Select a folder in the combobox:
        await moveContentDialog.typeTextAndClickOnOption(FOLDER.displayName);
        // 4. Click on 'Remove' icon:
        await moveContentDialog.clickOnRemoveOptionIcon();
        // 5. Verify that Move button gets disabled:
        await moveContentDialog.waitForMoveButtonDisabled();
    });

    // Verifies:  https://github.com/enonic/app-contentstudio/issues/10443
    it(`GIVEN child folder has been moved to another folder WHEN its former parent folder has been deleted THEN the moved folder should not be deleted`, async () => {
        let moveContentDialog = new MoveContentDialog();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the child folder:
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        // 2. Open 'Move' dialog:
        await contentBrowsePanel.clickOnMoveButton();
        await moveContentDialog.waitForOpened();
        // 3. Move the child folder to another folder:
        await moveContentDialog.typeTextAndClickOnOption(FOLDER.displayName);
        await moveContentDialog.clickOnMoveButton();
        await moveContentDialog.waitForClosed();
        // 4. Delete the former parent folder:
        await studioUtils.doDeleteContent(PARENT_FOLDER.displayName);
        // 5. Verify that the moved folder was not deleted:
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
    });

    it(`GIVEN 'Edited' and 'Moved' items have been selected in Versions Widget WHEN 'Show changes' button has been clicked THEN the new path of the moved folder should be displayed in the dialog`, async () => {
        let wizardVersionsWidget = new WizardVersionsWidget();
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        // 1. Open the moved folder:
        await studioUtils.selectAndOpenContentInWizard(CHILD_FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Open Versions Widget:
        await contentWizard.openVersionsHistoryPanel();
        // 3. Select the latest 'Edited' item:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);

        let expectedNewPath = '/' + FOLDER.displayName + '/' + CHILD_FOLDER.displayName;
        // 4. Select the 'Moved' item:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.MOVED, 0);
        // 5. Click on 'Show changes' button and wait for the modal dialog:
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        await studioUtils.saveScreenshot('moved_version_item_compare_versions');
        // 6. Verify the new path in the dialog:
        let actualPath = await compareContentVersionsDialog.getPathProperty();
        assert.equal(
            actualPath,
            expectedNewPath,
            `Expected path should be displayed in the 'Compare Content Versions' dialog`,
        );
        await studioUtils.saveScreenshot('moved_version_item_compare_versions');
    });

    it(`Preconditions: the moved folder should be marked as ready and published in 'Publish' dialog`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the content, click on 'Publish...' and mark the content as ready in the Publish dialog:
        await studioUtils.findContentAndClickCheckBox(CHILD_FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
    });

    it(`GIVEN published folder is selected WHEN the folder has been moved to 'Project root' THEN 'Online' status should be displayed in the grid AND 'Online Moved' status with 'Ready for publishing' state should be displayed in Details widget`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let moveContentDialog = new MoveContentDialog();

        // 1. Select the published folder:
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        // 2. Open 'Move' dialog and move the folder to 'Project root':
        await contentBrowsePanel.clickOnMoveButton();
        await moveContentDialog.waitForOpened();
        await moveContentDialog.clickOnDropdownHandle();
        await moveContentDialog.clickOnOptionInDropdown('Project root');
        await moveContentDialog.clickOnMoveButton();
        await moveContentDialog.waitForClosed();
        await contentBrowsePanel.pause(1000);

        // 3. Verify that the status remains 'Online' in the grid:
        let status = await contentBrowsePanel.getContentStatus(CHILD_FOLDER.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.ONLINE, "'Online' status should be displayed in the grid");

        // 4. Select the folder again, then verify the status and the workflow state in Details widget:
        // TODO selection lost after moving the content:
        await contentBrowsePanel.clickCheckboxAndSelectRowByDisplayName(CHILD_FOLDER.displayName);
        let contentSection = new DetailsWidgetContentSection();
        await contentSection.waitForDisplayed();
        await studioUtils.saveScreenshot('moved_content_details_widget');
        let result = await contentSection.getStatusText();
        assert.equal(result, appConst.CONTENT_STATUS.ONLINE_MOVED, 'Online Moved status should be displayed');

        result = await contentSection.getWorkflowOrValidityStatus();
        assert.equal(
            result,
            'Ready for publishing',
            'Ready for publishing workflow icon should be displayed for the content',
        );
    });

    beforeEach(() => studioUtils.navigateToContentStudioApp());
    afterEach(() => studioUtils.doCloseAllWindowTabsAndNavigateToHome());
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
