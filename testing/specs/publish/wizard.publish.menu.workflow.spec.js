/**
 * Created on 29.07.2019.  updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const ContentUnpublishDialog = require('../../page_objects/content.unpublish.dialog');
const WizardContextPanel = require('../../page_objects/wizardpanel/details/wizard.context.window.panel');
const RenameContentDialog = require('../../page_objects/wizardpanel/rename.content.dialog');
const WizardDetailsWidgetScheduleSection = require('../../page_objects/wizardpanel/details/wizard.widget.schedule.section');

describe('wizard.publish.menu.workflow.spec - publishes and unpublishes single folder in wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER;
    const NEW_DISPLAY_NAME = appConst.generateRandomName('new');

    it(`GIVEN wizard for new folder is opened WHEN the name has been set in 'Rename' dialog AND display name input is empty THEN 'Publish' should be the default action AND only 'Create issue' menu item should be enabled AND the content should be invalid`, async () => {
        let contentWizard = new ContentWizard();
        let renameContentDialog = new RenameContentDialog();
        // 1. Open wizard for new folder:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        // 2. Fill in the name(path) input
        await contentWizard.clickOnRenameContentDialogButton('<Name>');
        await renameContentDialog.waitForDialogLoaded();
        await renameContentDialog.typeInNewNameInput(appConst.generateRandomName('folder'));
        await renameContentDialog.clickOnRenameButton();
        await renameContentDialog.waitForDialogClosed();
        // 3. The content should be automatically saved:
        await contentWizard.waitForNotificationMessage();
        // 4. The content should be invalid:
        let isInvalid = await contentWizard.isContentInvalid();
        assert.ok(isInvalid, 'The content should be invalid');
        // 5. 'Publish' is the default action, a publish request can be created for the invalid content in Publication Wizard:
        await contentWizard.waitForPublishButtonDisplayed();
        // 6. Click on dropdown handle and verify the menu items:
        await contentWizard.openPublishMenu();
        await studioUtils.saveScreenshot('publish_menu_invalid_content');
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
        await contentWizard.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.MARK_AS_READY);
        await contentWizard.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.PUBLISH_TREE);
    });

    it(`GIVEN 'Ready for publishing' folder is opened WHEN the folder has been published THEN 'Online' status should be displayed in the toolbar AND 'Unpublish' button gets visible`, async () => {
        let contentWizard = new ContentWizard();
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddReadyFolderByApi(TEST_FOLDER);
        await studioUtils.selectAndOpenContentInWizard(TEST_FOLDER.displayName);
        // 1. Publish the folder:
        await contentWizard.doPublish();
        await contentWizard.pause(1000);
        // 2. Verify that the status gets 'Online' in the wizard toolbar
        await studioUtils.saveScreenshot('check_default_action_unpublish');
        let status = await contentWizard.getContentStatusInToolbar();
        assert.equal(status, appConst.CONTENT_STATUS.ONLINE);
        // 3. Verify that 'Unpublish' is the default action now
        await contentWizard.waitForUnpublishButtonDisplayed();
    });

    it(`GIVEN existing 'published' folder is opened WHEN publish menu has been expanded THEN only 'Create issue' menu item should be enabled AND 'Publish', 'Publish tree', 'Mark as ready' should be disabled`, async () => {
        let contentWizard = new ContentWizard();
        // 1. Open the 'published' folder
        await studioUtils.selectAndOpenContentInWizard(TEST_FOLDER.displayName);
        // 2. Click on dropdown handle and open Publish Menu:
        await contentWizard.openPublishMenu();
        await studioUtils.saveScreenshot('publish_menu_items2');
        // 3. Verify that only one menu item is enabled
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
        await contentWizard.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await contentWizard.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.PUBLISH);
        await contentWizard.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.MARK_AS_READY);
        // 4. Update the display name and save: the folder gets 'Modified' for the next tests
        await contentWizard.clearDisplayNameInput();
        await contentWizard.typeDisplayName(NEW_DISPLAY_NAME);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
    });

    it(`GIVEN existing 'modified' folder is opened WHEN publish menu has been expanded THEN 'Create issue', 'Unpublish' and 'Publish' menu items should be enabled`, async () => {
        let contentWizard = new ContentWizard();
        await studioUtils.selectByDisplayNameAndOpenContent(NEW_DISPLAY_NAME);
        // Click on dropdown handle and open Publish Menu:
        await contentWizard.openPublishMenu();
        await studioUtils.saveScreenshot('publish_menu_items3');
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.UNPUBLISH);
        await contentWizard.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.PUBLISH);
    });

    it(`GIVEN existing 'modified' folder is opened WHEN 'Unpublish' menu item has been selected AND confirmed in the modal dialog THEN 'Offline' status should appear in the toolbar AND 'Mark as Ready' button gets visible AND the workflow state should be 'In progress' AND Schedule item should be hidden in Details widget`, async () => {
        let contentWizard = new ContentWizard();
        let wizardContextPanel = new WizardContextPanel();
        let wizardDetailsWidgetScheduleSection = new WizardDetailsWidgetScheduleSection();
        // 1. Open the modified content:
        await studioUtils.selectByDisplayNameAndOpenContent(NEW_DISPLAY_NAME);
        // 2. Verify that Schedule widget item should be present in the Details widget:
        await wizardDetailsWidgetScheduleSection.waitForLoaded();
        let result = await wizardDetailsWidgetScheduleSection.getOnlineFromValue();
        assert.ok(
            /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(result),
            `'Online from' should match 'YYYY-MM-DD HH:mm:ss' format, but was: ${result}`,
        );
        // 'Unpublish' is not the default action for 'modified' content,
        // so need to open the publish-menu and select 'Unpublish' menu item
        await contentWizard.openPublishMenuSelectItem(appConst.PUBLISH_MENU.UNPUBLISH);
        // 3. open 'Unpublish Content' Dialog:
        let contentUnpublishDialog = new ContentUnpublishDialog();
        await contentUnpublishDialog.waitForDialogOpened();
        // 4. Click on Unpublish button in the dialog:
        await contentUnpublishDialog.clickOnUnpublishButton();
        await contentUnpublishDialog.waitForDialogClosed();
        // 5. Status should be 'Offline' and 'Mark as Ready' button should be visible
        await contentWizard.waitForContentStatusInToolbar(appConst.CONTENT_STATUS.OFFLINE);
        //  Verify the bug  https://github.com/enonic/app-contentstudio/issues/11045
        await contentWizard.waitForMarkAsReadyButtonVisible();
        // 6. Verify the workflow state:
        let workflow = await contentWizard.getContentWorkflowState();
        // Verify the  bug  https://github.com/enonic/app-contentstudio/issues/11045
        assert.equal(workflow, appConst.ICON_WORKFLOW_STATE.IN_PROGRESS);
        // 7. Schedule widget item gets not visible in the Details widget:
        await wizardContextPanel.waitForScheduleWidgetItemNotDisplayed();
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
