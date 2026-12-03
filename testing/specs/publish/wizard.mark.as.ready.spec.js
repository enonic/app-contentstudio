/**
 * Created on 15.08.2019.  updated on 13.07.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const ContentPublishDialog = require('../../page_objects/content.publish.dialog');

describe('wizard.mark.as.ready.spec - marks a new folder as ready and creates a publish request in wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER;

    // verifies https://github.com/enonic/app-contentstudio/issues/792
    // workflow state icons are not updated after the content has been marked as ready
    it(`GIVEN new folder-wizard is opened AND a display name has been typed WHEN 'Mark as ready' button has been pressed AND 'Publish' dialog has been closed THEN the workflow state should be 'Ready for publishing' AND 'Publish' button gets visible in the toolbar`, async () => {
        let contentWizard = new ContentWizard();
        let contentPublishDialog = new ContentPublishDialog();
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(displayName);
        // 1. Open new folder wizard and type a display name:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeDisplayName(displayName);
        // 2. Click on 'Mark as ready' button, then close the 'Publish' dialog that opens:
        await contentWizard.clickOnMarkAsReadyButton();
        await contentPublishDialog.waitForDialogOpened();
        await contentPublishDialog.clickOnCloseButton();
        await contentPublishDialog.waitForDialogClosed();
        // 3. Get 'workflow state' in content-icon in the wizard-toolbar:
        let iconState = await contentWizard.getContentWorkflowState();
        assert.equal(
            iconState,
            appConst.ICON_WORKFLOW_STATE.READY_FOR_PUBLISHING,
            "The content should be 'Ready for publishing'",
        );
        await contentWizard.waitForPublishButtonDisplayed();
    });

    // verifies https://github.com/enonic/app-contentstudio/issues/717, https://github.com/enonic/app-contentstudio/issues/792
    // Default action is not updated after creation of a new Publish Request
    it(`GIVEN new folder has been marked as ready in the wizard WHEN new publish request has been created AND publish menu has been expanded THEN 'Open Request...' menu item should be enabled AND the workflow state should remain 'Ready for publishing'`, async () => {
        let contentWizard = new ContentWizard();
        let contentPublishDialog = new ContentPublishDialog();
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(displayName);
        // 1. Open new folder wizard, type a display name and mark the folder as ready:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeDisplayName(displayName);
        await contentWizard.clickOnMarkAsReadyButton(displayName);
        await contentPublishDialog.waitForDialogOpened();
        await contentPublishDialog.clickOnCloseButton();
        await contentPublishDialog.waitForDialogClosed();
        // 2. Open Request Publishing dialog and create new request:
        await contentWizard.openPublishMenuAndCreateRequestPublish('my changes');
        // 3. Expand the publish menu:
        await contentWizard.clickOnPublishMenuDropdownHandle();
        await studioUtils.saveScreenshot('wizard_publish_menu_request');
        // 4. Verify that 'Open Request...' menu item is enabled AND the workflow state is not changed:
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.OPEN_REQUEST);
        let iconState = await contentWizard.getContentWorkflowState();
        assert.equal(iconState, appConst.ICON_WORKFLOW_STATE.READY_FOR_PUBLISHING);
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
