/**
 * Created on 19.08.2019.  updated on 16.12.2026
 */
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const PublishRequestDetailsDialog = require('../../page_objects/issue/publish.request.details.dialog');

describe('publish.request.dialog.add.items.spec - adds an item in Request Details dialog and checks `Publish Now` button', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER1;
    let ASSIGNEE;

    it(`Precondition: new user should be created via API`, async () => {
        // An assignee is required for a publish request, the user should be able to publish in the 'Default' project:
        let userName = contentBuilder.generateRandomName('assignee');
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE, appConst.SYSTEM_ROLES.CM_ADMIN];
        ASSIGNEE = contentBuilder.buildUser(
            userName,
            appConst.PASSWORD.MEDIUM,
            contentBuilder.generateEmail(userName),
            roles,
        );
        await studioUtils.createSystemUserViaApi(ASSIGNEE);
    });

    it(`GIVEN new publish request is created in Publication Wizard AND Request Details dialog is opened WHEN one 'Work in progress' folder has been added THEN 'Publish Now' button gets disabled in the modal dialog`, async () => {
        let contentWizard = new ContentWizard();
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        let displayName1 = contentBuilder.generateRandomName('folder');
        let displayName2 = contentBuilder.generateRandomName('folder');
        TEST_FOLDER1 = contentBuilder.buildFolder(displayName1);
        // 1. Add `Work in progress` folder:
        await studioUtils.doAddFolderByApi(TEST_FOLDER1);
        // 2. Open wizard for the second folder, type a name and click on 'Mark as ready', Publication Wizard should be opened:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeDisplayName(displayName2);
        await contentWizard.clickOnMarkAsReadyButton();
        // 3. Go through all the steps in Publication Wizard and create new publish request:
        await studioUtils.doRequestPublishing('req title', ASSIGNEE.displayName);
        await contentWizard.waitForExpectedNotificationMessage(appConst.NOTIFICATION_MESSAGES.REQUEST_CREATED_MESSAGE);
        // 4. Verify that Request Details dialog is not opened after creating the request:
        await publishRequestDetailsDialog.waitForClosed();
        // 5. Open Request Details dialog in the publish menu, 'Publish Now' button should be enabled:
        await contentWizard.openPublishMenuSelectItem(appConst.PUBLISH_MENU.OPEN_REQUEST);
        await publishRequestDetailsDialog.waitForTabLoaded();
        await publishRequestDetailsDialog.pause(500);
        await publishRequestDetailsDialog.waitForPublishNowButtonEnabled();
        // 6. Add 'Work in Progress' folder:
        await publishRequestDetailsDialog.doAddItem(TEST_FOLDER1.displayName);
        await studioUtils.saveScreenshot('request_publish_button_disabled');
        // 7. 'Publish Now' button gets disabled:(one of the items is 'Work in Progress')
        await publishRequestDetailsDialog.waitForPublishNowButtonDisabled();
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
