/**
 * Created on 03.01.2022. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../libs/WebDriverHelper');
const appConst = require('../libs/app_const');
const ContentWizard = require('../page_objects/wizardpanel/content.wizard.panel');
const studioUtils = require('../libs/studio.utils.js');
const contentBuilder = require('../libs/content.builder');
const ContentBrowsePanel = require('../page_objects/browsepanel/content.browse.panel');
const ItemsPublicationStep = require('../page_objects/publication-wizard/items.publication.step');

describe('browse.panel.grid.context.menu.spec - tests for availability of menu items in the context menu of the content grid', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER_1;
    let TEST_FOLDER_2;

    it(`GIVEN 'Ready for publishing' folder is selected WHEN the context menu has been opened THEN 'New', 'Edit', 'Delete', 'Duplicate', 'Move', 'Sort', 'Publish' menu items should be enabled AND 'Preview' should be disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Add new 'Ready for publishing' folder and select it in the grid:
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER_1 = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddReadyFolderByApi(TEST_FOLDER_1);
        await studioUtils.findAndSelectItem(TEST_FOLDER_1.displayName);
        // 2. Do right click on the folder:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_1.displayName);
        // 3. Verify that 'Delete', 'New', 'Edit', 'Move', 'Publish', 'Duplicate' menu items are enabled in the context menu:
        await studioUtils.saveScreenshot('folder-context-menu-1');
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.DELETE);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.NEW);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.EDIT);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.MOVE);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.PUBLISH);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.DUPLICATE);
        // 4. Verify that 'Preview' menu item is disabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.PREVIEW);
        // 5. Verify that 'Sort' menu item is enabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.SORT);
    });

    it(`GIVEN two folders are selected WHEN the context menu has been opened THEN 'New', 'Sort', 'Preview' menu items should be disabled AND 'Edit', 'Delete', 'Duplicate', 'Move', 'Publish' should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Add the second folder ('Work in progress'), then select both folders:
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER_2 = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddFolderByApi(TEST_FOLDER_2);
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_1.displayName);
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_2.displayName);
        // 2. Do right click on the folder that was filtered last, only this row is displayed in the grid:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_2.displayName);
        // 3. Verify that 'Delete', 'Edit', 'Move', 'Publish', 'Duplicate' menu items are enabled in the context menu:
        await studioUtils.saveScreenshot('folder-context-menu-2');
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.DELETE);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.EDIT);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.MOVE);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.PUBLISH);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.DUPLICATE);
        // 4. Verify that 'New', 'Sort' menu items are disabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.NEW);
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.SORT);
        // 5. Verify that 'Preview' menu item is disabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.PREVIEW);
    });

    it(`GIVEN Publication Wizard has been opened via the context menu WHEN the folder has been published THEN 'Unpublish' menu item should be enabled AND 'Publish' should not be displayed in the context menu`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the 'Ready for publishing' folder:
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_1.displayName);
        // 2. Do right click on the selected folder and click on 'Publish' menu item, Publication Wizard should be loaded:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_1.displayName);
        await contentBrowsePanel.clickOnMenuItem(appConst.GRID_CONTEXT_MENU.PUBLISH);
        await itemsPublicationStep.waitForLoaded();
        // 3. Click on 'Publish now' button in the 'Items' step and wait for the notification message:
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        let msg = await contentBrowsePanel.waitForNotificationMessage();
        await contentBrowsePanel.pause(400);
        // 4. Do right click on the published folder:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_1.displayName);
        await studioUtils.saveScreenshot('folder-context-menu-3');
        // 5. Verify that 'Unpublish' menu item gets enabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.UNPUBLISH);
        // 6. Verify that 'Publish' menu item is not displayed in the context menu:
        await contentBrowsePanel.waitForContextMenuItemNotDisplayed(appConst.GRID_CONTEXT_MENU.PUBLISH);
    });

    it(`GIVEN published and 'Work in progress' folders are selected WHEN the context menu has been opened THEN both 'Publish' and 'Unpublish' menu items should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the published folder and the 'Work in progress' folder:
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_1.displayName);
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_2.displayName);
        // 2. Do right click on the folder that was filtered last, only this row is displayed in the grid:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_2.displayName);
        // 3. Verify that 'Publish', 'Unpublish' menu items are enabled in the context menu:
        await studioUtils.saveScreenshot('folder-context-menu-4');
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.PUBLISH);
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.UNPUBLISH);
    });

    it(`GIVEN the context menu is opened for a folder WHEN 'Edit' menu item has been clicked THEN the folder should be opened in the wizard in a new browser tab`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the folder:
        await studioUtils.findContentAndClickCheckBox(TEST_FOLDER_1.displayName);
        // 2. Do right click on the selected folder then click on 'Edit' menu item:
        await contentBrowsePanel.rightClickOnItemByDisplayName(TEST_FOLDER_1.displayName);
        await contentBrowsePanel.clickOnMenuItem(appConst.GRID_CONTEXT_MENU.EDIT);
        await contentBrowsePanel.pause(1000);
        // 3. Switch to the new browser tab with the wizard:
        await studioUtils.doSwitchToNextTab();
        // 4. Verify that the folder is opened in the wizard:
        await studioUtils.saveScreenshot('folder-context-menu-5');
        let contentWizard = new ContentWizard();
        let displayName = await contentWizard.getDisplayName();
        assert.equal(
            displayName,
            TEST_FOLDER_1.displayName,
            'The display name of the selected folder should be displayed in the wizard',
        );
    });

    it(`GIVEN an image is selected WHEN the context menu has been opened THEN 'New', 'Sort' menu items should be disabled AND 'Preview' should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select an image:
        await studioUtils.findAndSelectItem(appConst.TEST_IMAGES.RENAULT);
        // 2. Do right click on the image:
        await contentBrowsePanel.rightClickOnItemByDisplayName(appConst.TEST_IMAGES.RENAULT);
        // 3. Verify that 'Sort', 'New' menu items are disabled in the context menu:
        await studioUtils.saveScreenshot('image-context-menu-1');
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.SORT);
        await contentBrowsePanel.waitForContextMenuItemDisabled(appConst.GRID_CONTEXT_MENU.NEW);
        // 4. Verify that 'Preview' menu item is enabled in the context menu:
        await contentBrowsePanel.waitForContextMenuItemEnabled(appConst.GRID_CONTEXT_MENU.PREVIEW);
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
