/**
 * Created on 10.10.2023. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const appConst = require('../../libs/app_const');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const ShortcutForm = require('../../page_objects/wizardpanel/shortcut.form.panel');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');

describe('publish.wizard.complex.dependencies.spec - tests for config with non required dependencies', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let SITE;
    let CHILD_FOLDER;
    const SHORTCUT_NAME = studioUtils.generateRandomName('shortcut');
    const SHORTCUT_NAME_2 = studioUtils.generateRandomName('shortcut');
    const EXPECTED_NUMBER_ALL = 'All (2)';

    const SHORTCUT_NAME_3 = contentBuilder.generateRandomName('shortcut');
    let TEST_FOLDER;
    const FOLDER_DISPLAY_NAME_2 = appConst.generateRandomName('folder');

    it('Precondition: site with child folder should be added', async () => {
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.TEST_APPS_NAME.APP_CONTENT_TYPES]);
        await studioUtils.doAddSite(SITE);
        let folderName = contentBuilder.generateRandomName('child');
        CHILD_FOLDER = contentBuilder.buildFolder(folderName);
        // Select the site and add a child folder:
        await studioUtils.findAndSelectItem(SITE.displayName);
        await studioUtils.doAddReadyFolder(CHILD_FOLDER);
    });

    // Verify the property: publishingWizard.excludeDependencies=true
    it("GIVEN site's child folder has been selected in the shortcut wizard WHEN checkbox for the child-item has been selected in dependant block THEN the parent site gets required AND its checkbox gets selected and disabled", async () => {
        let shortcutForm = new ShortcutForm();
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Open shortcut-wizard:
        await studioUtils.openContentWizard(appConst.contentTypes.SHORTCUT);
        await contentWizard.typeDisplayName(SHORTCUT_NAME);
        // 2. Select the folder in the target selector:
        await shortcutForm.filterOptionsAndSelectTarget(CHILD_FOLDER.displayName);
        // 3. Click on 'Mark as ready' button and open 'Publish wizard':
        await contentWizard.pause(400);
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'Hide Excluded' Items button is displayed:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        // 5. Verify that the child-item and its parent site are displayed and not selected in the dependant block:
        let items = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(items.length, 2, 'Two dependent-items should be displayed in the block');
        assert.ok(
            items.some((item) => item.includes(CHILD_FOLDER.displayName)),
            'The child-item should be displayed in the dependant block',
        );
        let isSelected = await itemsPublicationStep.dependantsControls.isDependantCheckboxSelected(
            CHILD_FOLDER.displayName,
        );
        assert.equal(isSelected, false, 'The child-item should not be selected, excludeDependencies=true');
        // 6. Click on the checkbox:  and check the dependent child folder(include the child folder)
        await itemsPublicationStep.dependantsControls.clickOnCheckboxInDependentItem(CHILD_FOLDER.displayName);
        // 7. Click on 'Apply selection' button:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publish_wizard_with_selected_parent_item');
        // 8. Verify that the parent site is required now, its checkbox gets disabled:
        let isEnabled = await itemsPublicationStep.dependantsControls.isDependantCheckboxEnabled(SITE.displayName);
        assert.ok(isEnabled === false, 'The parent-item should be disabled in the dependant block');
        // Publishing Wizard: parent item is not checked when its child is selected in the dependencies list #11183
        isSelected = await itemsPublicationStep.dependantsControls.isDependantCheckboxSelected(SITE.displayName);
        assert.ok(isSelected, 'The parent-item should be selected in the dependant block');
        isSelected = await itemsPublicationStep.dependantsControls.isDependantCheckboxSelected(
            CHILD_FOLDER.displayName,
        );
        // 9. Verify that item for the child folder should be selected as well:
        assert.ok(isSelected, 'The child-item should be selected in the dependant block');
        // 10. Verify that 'Publish now' button gets hidden, because the just selected site is 'work in progress'
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 11. Verify that 'Mark as ready' button gets visible in the modal dialog, 'work in progress' item is selected now:
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
    });

    it("GIVEN wizard for new shortcut is opened AND site's child folder has been selected in the target selector WHEN checkbox for the child-item has been selected in Publish Wizard THEN 'Hide Excluded' Items button gets hidden", async () => {
        let shortcutForm = new ShortcutForm();
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Open shortcut-wizard:
        await studioUtils.openContentWizard(appConst.contentTypes.SHORTCUT);
        await contentWizard.typeDisplayName(SHORTCUT_NAME_2);
        // 2. Select the folder in the target selector:
        await shortcutForm.filterOptionsAndSelectTarget(CHILD_FOLDER.displayName);
        // 3. Click on 'Mark as ready' button and open  'Publish wizard':
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that Hide Excluded Items button is displayed(the child folder is not required):
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        // 5. Select the item for the child folder:
        await itemsPublicationStep.dependantsControls.clickOnCheckboxInDependentItem(CHILD_FOLDER.displayName);
        // 6. Click on 'Apply selection' button:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publish_wizard_with_selected_child_item');
        // 7. Verify the number of items in the All-checkbox:
        let actualNumber = await itemsPublicationStep.dependantsControls.getNumberInAllCheckbox();
        assert.equal(actualNumber, EXPECTED_NUMBER_ALL, "'All (2)' should be displayed in the checkbox");
        // 12. Verify that Hide/Show Excluded Items buttons are hidden:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonNotDisplayed();
        await itemsPublicationStep.dependantsControls.waitForShowExcludedItemsButtonNotDisplayed();
    });

    it("GIVEN checkbox for 'work in progress' item has been selected in 'dependent block' WHEN 'mark as ready button' has been clicked in the dialog THEN 'Publish Now' button gets enabled", async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Open the existing content:
        await studioUtils.selectAndOpenContentInWizard(SHORTCUT_NAME_2);
        let contentBrowsePanel = new ContentBrowsePanel();
        // 2. Click on 'PUBLISH...' button and open  'Publish wizard':
        await contentWizard.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 3. Select the item for the child folder:
        await itemsPublicationStep.dependantsControls.clickOnCheckboxInDependentItem(CHILD_FOLDER.displayName);
        // 4. Click on 'Apply selection' button:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publish_wizard_with_selected_parent_item_2');
        // 5. Verify that 'Mark as ready' button is displayed on the modal dialog, click on it:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 6. Verify that 'Hide Excluded' Items button is hidden, all dependent items are selected now
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonNotDisplayed();
        // 7. Verify that 'Publish now' gets enabled, because Mark as ready button was clicked:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 8. Click on 'Publish now' button:
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 9. Close the wizard and switch to Browse panel:
        await studioUtils.doCloseWindowTabAndSwitchToBrowsePanel();
        // 10. Verify that the parent site is published:
        await studioUtils.findAndSelectItem(SITE.displayName);
        let status = await contentBrowsePanel.getContentStatus(SITE.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.ONLINE, "the parent site should be with 'Published' status");
        // 11. Verify that the child folder is published as well:
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.ONLINE, "the child folder should be with 'Published' status");
    });

    // Verify https://github.com/enonic/app-contentstudio/issues/6997
    //  Dependencies section is displayed in the Publishing Wizard when all dependencies are published
    it("GIVEN published shortcut has been modified WHEN 'Mark as ready' button has been pressed THEN 'Hide/Show Excluded' button should not be visible", async () => {
        let contentWizard = new ContentWizard();
        let shortcutForm = new ShortcutForm();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Open the existing shortcut:
        await studioUtils.selectAndOpenContentInWizard(SHORTCUT_NAME_2);
        // 2. Modify the shortcut - add a parameter:
        await shortcutForm.clickOnAddParametersButton();
        await shortcutForm.typeParameterName('par1');
        await shortcutForm.typeParameterValue('value1');
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 3. Click on 'Mark as ready' button, open Publish Wizard:
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('shortcut_publish_wizard_issue_6997');
        // 4. Verify that Show/Hide excluded buttons are not displayed:
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonNotDisplayed();
        await itemsPublicationStep.dependantsControls.waitForShowExcludedItemsButtonNotDisplayed();
    });

    it('Precondition: modified folder should be added', async () => {
        let folderName = appConst.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(folderName);
        await studioUtils.doAddReadyFolder(TEST_FOLDER);
        await studioUtils.findAndSelectItem(TEST_FOLDER.displayName);
        // 1. Publish the folder:
        await studioUtils.openDialogAndPublishSelectedContent();

        let contentBrowsePanel = new ContentBrowsePanel();
        let contentWizard = new ContentWizard();
        // 2. Update the folder(gets modified):
        await contentBrowsePanel.clickOnEditButton();
        await studioUtils.switchToContentTabWindow(TEST_FOLDER.displayName);
        await contentWizard.waitForOpened();
        await contentWizard.clearDisplayNameInput();
        await contentWizard.typeDisplayName(FOLDER_DISPLAY_NAME_2);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
    });

    // Verify - Modified dependencies are not displayed in the Publishing Wizard #7005
    // https://github.com/enonic/app-contentstudio/issues/7005
    it(`GIVEN existing 'modified' folder has been selected in the shortcut form WHEN 'Publish wizard' has been opened THEN modified dependency should be displayed in the Publish Wizard`, async () => {
        let contentWizard = new ContentWizard();
        let shortcutForm = new ShortcutForm();
        let itemsPublicationStep = new ItemsPublicationStep();
        await studioUtils.openContentWizard(appConst.contentTypes.SHORTCUT);
        // 1. Fill in the name input:
        await contentWizard.typeDisplayName(SHORTCUT_NAME_3);
        // 2. select the target:
        await shortcutForm.filterOptionsAndSelectTarget(FOLDER_DISPLAY_NAME_2);
        // 3. Click on 'Mark as ready' button and open Publish Wizard
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'Hide excluded' button is displayed
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        // 5. Verify that 'Modified' content is displayed in the dependencies list
        let actualItems = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(actualItems.length, 1, 'One item should be present in the list');
        assert.ok(
            actualItems[0].includes(TEST_FOLDER.displayName),
            'Expected folder-name(path) should be present in the dependencies list',
        );
    });

    it(`GIVEN existing 'published' folder is selected in the shortcut form WHEN 'Publish wizard' has been opened THEN 'published' dependency should not be displayed in the Publish Wizard`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        await studioUtils.findAndSelectItem(TEST_FOLDER.displayName);
        // 1. Mark the folder as ready in the Publish dialog, then publish it:
        await studioUtils.openPublishDialogAndMarkAsReady();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 2. Open the shortcut:
        await studioUtils.selectAndOpenContentInWizard(SHORTCUT_NAME_3);
        // 3. Click on 'Publish' button and open Publish Wizard
        await contentWizard.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'Hide excluded' button is not displayed
        await itemsPublicationStep.dependantsControls.waitForHideExcludedItemsButtonNotDisplayed();
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockNotDisplayed();
        // 5. Verify Publish button is enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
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
