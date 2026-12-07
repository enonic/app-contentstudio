/**
 * Created on 15.02.2022
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const WizardVersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const DetailsWidgetContentSection = require('../../page_objects/details_panel/details.widget.content.section');

describe('revert.published.content.spec: restore a previous version of published content', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER;

    it(`GIVEN new folder is opened AND a language is selected WHEN the folder has been marked as ready AND published THEN 'Online' status should be displayed in the wizard`, async () => {
        let contentWizard = new ContentWizard();
        let displayName = contentBuilder.generateRandomName('folder');
        FOLDER = contentBuilder.buildFolder(displayName);
        // 1. Add new folder:
        await studioUtils.doAddFolder(FOLDER);
        // 2. Open the folder in the wizard and open 'Details' widget:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        await contentWizard.openDetailsWidget();
        // 3. Open 'Edit Settings' modal dialog, select the language and apply (new 'Edited' version is created):
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        await editSettingsDialog.filterOptionsAndSelectLanguage(appConst.LANGUAGES.EN);
        await editSettingsDialog.clickOnApplyButton();
        await contentWizard.waitForNotificationMessage();
        // 4. Mark the folder as ready and publish it:
        await contentWizard.clickOnMarkAsReadyButton();
        await studioUtils.doPublish();
        // 5. Verify that 'Online' status is displayed in the wizard:
        await contentWizard.waitForContentStatusInToolbar(appConst.CONTENT_STATUS.ONLINE);
    });

    it(`GIVEN published folder is opened WHEN the previous 'Edited' version has been restored THEN 'Online Modified' status AND 'In progress' workflow state should be displayed in the Details widget`, async () => {
        let contentWizard = new ContentWizard();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let detailsWidgetContentSection = new DetailsWidgetContentSection();
        // 1. Open the published folder and open 'Versions' widget:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        await contentWizard.openVersionsHistoryPanel();
        // 2. Expand the latest 'Edited' version item and click on 'Restore' button:
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.EDITED, 1);
        await wizardVersionsWidget.clickOnRestoreButton();
        // 3. Verify the notification message:
        let actualMessage = await contentWizard.waitForNotificationMessage();
        assert.ok(
            actualMessage.includes(appConst.NOTIFICATION_MESSAGES.CONTENT_REVERTED),
            'Expected notification message should appear',
        );
        // 4. Open 'Details' widget:
        await contentWizard.openDetailsWidget();
        await detailsWidgetContentSection.waitForDisplayed();
        await studioUtils.saveScreenshot('published_content_reverted_details_widget');
        // 5. Verify that 'Online Modified' status is displayed in the content section of the widget:
        let status = await detailsWidgetContentSection.getStatusText();
        assert.equal(
            status,
            appConst.CONTENT_STATUS.ONLINE_MODIFIED,
            `'Online Modified' status should be displayed after the previous version has been restored`,
        );
        // 6. Verify that 'In progress' workflow state is displayed in the content section of the widget:
        let workflowInWidget = await detailsWidgetContentSection.getWorkflowOrValidityStatus();
        assert.equal(
            workflowInWidget,
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
            `'In progress' workflow state should be displayed in the Details widget`,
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
