/**
 * Created on 03.01.2023. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('publish.wizard.exclude.items.in.progress.spec - tests for  Exclude items in progress', function () {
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
        await studioUtils.doAddFolder(CHILD_FOLDER);
    });

    // verifies https://github.com/enonic/app-contentstudio/issues/5669
    // "Exclude" links in the Publishing wizard should only exclude dependent items #5669
    it("WHEN 'Exclude' button has been pressed for items in progress in Publication Wizard THEN only the child item should be excluded", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder(ready for publishing):
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Click on the 'Publish Tree' menu item, the child is displayed under its parent in the main list:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Verify that number (1) is displayed for in-progress items
        let actualResult = await itemsPublicationStep.getNumberOfInProgressItems();
        assert.equal(actualResult, '(1)', "(1) should be displayed in 'In progress' label");
        // 4. Click on 'Exclude' button, the selection is applied at once:
        await itemsPublicationStep.clickOnExcludeItemsInProgressButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('exclude_items_in_progress_clicked');
        // 5. Verify that 'Exclude' button gets not visible
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        // 6. Verify that 'Publish now' button is enabled
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 7. 'Dependencies' block and 'Hide excluded' button should not be displayed for 'Publish tree':
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockNotDisplayed();
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonNotDisplayed();
        // 8. Both items remain in the main list, but only the child is unselected:
        let items = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(
            items,
            [PARENT_FOLDER.displayName, CHILD_FOLDER.displayName],
            'Parent and child items should be displayed in the main list',
        );
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(CHILD_FOLDER.displayName);
        assert.equal(isSelected, false, 'Checkbox for the child item should not be selected');
        isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(PARENT_FOLDER.displayName);
        assert.ok(isSelected, 'Checkbox for the parent item should be selected');
    });

    it("GIVEN parent folder is ready for publishing AND Publication Wizard is opened WHEN checkbox for 'work in progress' child has been unselected THEN 'Publish now' button gets visible", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder(ready for publishing):
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Click on the 'Publish Tree' menu item, the child is displayed under its parent in the main list:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Verify that 'Publish now' button is not displayed, because of 'work in progress' child item:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 4. Unselect the checkbox for 'work in progress' child item:
        await itemsPublicationStep.clickOnMainItemCheckbox(CHILD_FOLDER.displayName);
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publish_w_work_in_progress_unselected');
        // 5. Verify that 'Publish now' button gets enabled after excluding 'work in progress' child item:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
    });

    it("GIVEN 'work in progress' child is excluded in Publication Wizard WHEN its checkbox has been selected then 'Apply' has been pressed THEN 'Publish now' button gets hidden", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder(ready for publishing):
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Click on the 'Publish Tree' menu item, the child is displayed under its parent in the main list:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Unselect the checkbox for 'work in progress' child item:
        await itemsPublicationStep.clickOnMainItemCheckbox(CHILD_FOLDER.displayName);
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 4. Select the checkbox for 'work in progress' child item again:
        await itemsPublicationStep.clickOnMainItemCheckbox(CHILD_FOLDER.displayName);
        // 5. 'Publish now' button should not be displayed while 'Apply' button is present
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonDisplayed();
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 6. Click on 'Apply':
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publish_w_work_in_progress_selected');
        // 7. Verify that 'Exclude' and 'Mark as ready' buttons are visible now
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        // 8. 'Publish now' button should not be displayed after re-selecting the work in progress item:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
    });

    it("GIVEN Publication Wizard is opened WHEN 'Mark as ready' button has been pressed THEN the child item gets 'Ready' AND 'Publish now' button gets enabled", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder(ready for publishing):
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        // 2. Click on the 'Publish Tree' menu item, the child is displayed under its parent in the main list:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Child item has been marked as ready:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('child_item_marked_as_ready');
        // 4. Verify that 'Exclude' and 'Mark as ready' buttons get not visible
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        // 5. 'Publish now' button gets enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 6. Checkbox for the child item remains selected and the item is 'Ready':
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(CHILD_FOLDER.displayName);
        assert.ok(isSelected, 'Checkbox for the child item should be selected');
        let readiness = await itemsPublicationStep.getItemReadiness(CHILD_FOLDER.displayName);
        assert.equal(readiness, 'Ready', "'Ready' should be displayed for the child item");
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
