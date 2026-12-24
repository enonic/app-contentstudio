/**
 * Created on 23.09.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('publish.tree.check.child.spec - Publish Tree action - publish a content with child', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let PARENT_FOLDER;
    let CHILD_FOLDER;
    it(`Precondition: parent and child folders should be added`, async () => {
        let parentFolder = contentBuilder.generateRandomName('parent');
        let childFolderName = contentBuilder.generateRandomName('child');
        PARENT_FOLDER = contentBuilder.buildFolder(parentFolder);
        CHILD_FOLDER = contentBuilder.buildFolder(childFolderName);
        await studioUtils.doAddReadyFolder(PARENT_FOLDER);
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        await studioUtils.doAddReadyFolder(CHILD_FOLDER);
    });

    // Verifies XP-4754 Publish Dialog - Lazy loader stops loading items after turning "Include child items" off and on again
    it(`GIVEN child item has been excluded in Publication Wizard(Publish tree) WHEN the wizard has been reopened THEN the child item should be loaded and selected again`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder:
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Click on the 'Publish Tree' menu item
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Child items are displayed under the parent in the main list:
        let items1 = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(
            items1,
            [PARENT_FOLDER.displayName, CHILD_FOLDER.displayName],
            'Parent and child items should be displayed in the main list',
        );
        // 4. Exclude the child item:
        await itemsPublicationStep.clickOnMainItemCheckbox(CHILD_FOLDER.displayName);
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(CHILD_FOLDER.displayName);
        assert.equal(isSelected, false, 'Checkbox for the child item should not be selected');
        // 5. Close the modal dialog
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 6. Click on the 'Publish Tree' menu item and reopen the modal dialog:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 7. Verify that the items are the same and the child item is selected again:
        let items2 = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(items2, items1, 'The same items should be displayed in the reopened dialog');
        isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(CHILD_FOLDER.displayName);
        assert.ok(isSelected, 'Checkbox for the child item should be selected in the reopened dialog');
    });

    it(`GIVEN existing folder with child WHEN parent folder has been published THEN PUBLISH TREE  should be default action for the parent folder`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the parent folder
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. open 'Publish dialog' and click on 'Publish Now' button:(Children items are not included by default in Publish dialog)
        await studioUtils.openDialogAndPublishSelectedContent();
        // 3. Verify - PUBLISH TREE should be default action now:
        await contentBrowsePanel.waitForPublishTreeButtonVisible();
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        let status = await contentBrowsePanel.getContentStatus(CHILD_FOLDER.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.OFFLINE, "Content's status should be 'Offline'");
    });

    it(`GIVEN existing folder(PUBLISHED) with child(NEW) WHEN 'Publish Tree' button has been pressed THEN Default action  gets 'UNPUBLISH...'`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder(published)
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Verify that 'Publish Tree' is default action(click on it):
        await contentBrowsePanel.clickOnPublishTreeButton();
        await itemsPublicationStep.waitForLoaded();
        // 3. Verify that only the child is displayed in the main list, the parent is already 'Online':
        let items = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(items, [CHILD_FOLDER.displayName], 'Only the child item should be displayed in the dialog');
        // 4. Click on 'Publish Now' button:
        await itemsPublicationStep.clickOnPublishNowButton();
        // 5. Dialog should close
        await itemsPublicationStep.waitForDialogClosed();
        // 6. Notification message should appear:
        await contentBrowsePanel.waitForNotificationMessage();
        // 7. Verify - UNPUBLISH... should be default action for the parent folder
        await contentBrowsePanel.waitForUnPublishButtonVisible();
        // 8. Select the folder, verify the status
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        let status = await contentBrowsePanel.getContentStatus(CHILD_FOLDER.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.ONLINE, "Content's status should be 'Online'");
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
