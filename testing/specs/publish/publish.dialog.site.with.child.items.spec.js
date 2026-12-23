/**
 * Created on 21.01.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const appConst = require('../../libs/app_const');

describe('publish.dialog.site.with.child.items.spec - Select a site with invalid child and try to publish it', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let SITE;
    let TEST_FOLDER;

    it('Precondition: site should be added and marked as ready in the Publish dialog, then invalid child folder should be added', async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.TEST_APPS_NAME.SIMPLE_SITE_APP]);
        await studioUtils.doAddSite(SITE);
        // 1. Select the 'Work in progress' site and click on 'Publish...' button in the browse-toolbar
        // ('Mark as ready' is no longer offered in the toolbar):
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Mark as ready' in the Publish dialog:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        // 3. Close 'Publish Wizard':
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 4. Add invalid child folder:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await studioUtils.doCloseWizardAndSwitchToGrid();
    });

    it("GIVEN existing site with invalid child is selected AND 'Publish wizard' is opened WHEN 'Include children' has been clicked THEN 'Exclude all' link should appear in the dialog", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select an existing folder with invalid child and open Publish wizard:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Include children' button
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Verify that 'All' checkbox is displayed and enabled:
        await itemsPublicationStep.dependantsControls.waitForAllDependantsCheckboxDisplayed();
        await itemsPublicationStep.dependantsControls.waitForAllDependantsCheckboxEnabled();
        // 4. Verify that "Exclude invalid items" button should be visible
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonDisplayed();
        // 5. Verify that 'Publish now' button is not displayed in the dialog:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
    });

    it("GIVEN existing site with invalid child item is selected AND 'Publish wizard' is opened WHEN invalid dependent item has been unselected THEN 'Publish now' button gets enabled in the dialog", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select an existing folder with invalid child and open Publish wizard:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Include children' button
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Unselect the checkbox for 'unnamed' (invalid) folder:
        await itemsPublicationStep.dependantsControls.clickOnCheckboxInDependentItem(
            appConst.UNNAMED_CONTENT_DISPLAY_NAME,
        );
        // 4. Apply the selection:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 5. Verify that 'Exclude invalid items' button gets not visible:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonNotDisplayed();
        // 6. Verify that 'Publish Now' button is enabled in the dialog, because of the valid child item has been excluded:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 7. Verify that 'Hide excluded' button is displayed:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        // 8. Verify that 'Content is ready for publishing' record is displayed:
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
    });

    it("GIVEN Publish wizard is opened AND 'Include children' has been clicked WHEN 'Exclude all' invalid items has been clicked THEN 'Exclude all' button gets not visible", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select an existing site with invalid child and open Publish wizard:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on Include children button
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonDisplayed();
        let depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(depItems.length, 2, 'Two dependent items should be displayed');
        // 3. Click on 'Exclude invalid' items button:
        await itemsPublicationStep.clickOnExcludeInvalidItemsButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. Verify that 'Exclude invalid items' button gets not visible:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonNotDisplayed();
        depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        depItems[0].includes(appConst.UNNAMED_CONTENT_DISPLAY_NAME)
            ? assert.ok(true, 'One invalid unnamed item should be present in the block')
            : assert.fail('Invalid item is not displayed in the dependant block');
        assert.equal(depItems.length, 2, '2 dependent items should be present in the block');
        // 5. 'Hide excluded' button gets visible:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
    });

    it("Precondition 2: 'work in progress' folder should be added in the site", async () => {
        let folderName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(folderName);
        await studioUtils.findAndSelectItem(SITE.displayName);
        await studioUtils.doAddFolder(TEST_FOLDER);
    });

    it("GIVEN Publish wizard is opened AND 'Include children' has been clicked WHEN exclude invalid and exclude 'work in progress' items have been clicked THEN both 'Exclude all' buttons get not visible", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        //1. Select an existing site with not valid child and open Publish wizard:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Include children' button
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonDisplayed();
        let depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(depItems.length, 3, 'Three dependent items should be displayed');
        await studioUtils.saveScreenshot('include_children_clicked');
        // 3. Click on 'Exclude invalid items':
        await itemsPublicationStep.clickOnExcludeInvalidItemsButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 'Publish now' button remains hidden after excluding invalid items:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        await studioUtils.saveScreenshot('exclude_work_in_pr');
        // 4. Exclude all 'work in progress' items:
        await itemsPublicationStep.clickOnExcludeItemsInProgressButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 5. Verify that 'Exclude items in progress' buttons get not visible:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonNotDisplayed();
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        // 6. 'Hide excluded' button should be visible:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        // 7. The number of displayed dependant items should be reduced:
        depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(depItems.length, 3, 'Number of displayed dependent items should be reduced');
        // 8. Publish Now button should be enabled now:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
    });

    it("WHEN 'Hide excluded' button has been clicked THEN the number of dependant items should be increased", async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select an existing site with not valid child and open Publish wizard:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Include children' checkbox
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Click on 'Exclude invalid items':
        await itemsPublicationStep.clickOnExcludeInvalidItemsButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. Exclude all 'work in progress' items:
        await itemsPublicationStep.clickOnExcludeItemsInProgressButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 5. 'Hide Excluded' button should be visible:
        await itemsPublicationStep.dependantsControls.clickOnHideExcludedItemsButton();
        // 6. The number of dependant items should be reduced to 1:
        let depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(depItems.length, 1, 'Three dependent items should be displayed');
        await studioUtils.saveScreenshot('hide_excluded_items');
        // 7. Verify that 'Show excluded items' button gets visible:
        await itemsPublicationStep.dependantsControls.waitForShowExcludedItemsButtonDisplayed();
        // 8. Click on 'Show Excluded items' button:
        await itemsPublicationStep.dependantsControls.clickOnShowExcludedItemsButton();
        // 9. Excluded items should be displayed now:
        depItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(depItems.length, 3, '3 dependent items should be displayed');
        assert.ok(
            depItems[0].includes(appConst.UNNAMED_CONTENT_DISPLAY_NAME),
            'Expected invalid item(unnamed) should be displayed in the dependant list',
        );
        assert.ok(depItems[2].includes('_templates'), 'Expected item-name should be displayed in the dependant list');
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
