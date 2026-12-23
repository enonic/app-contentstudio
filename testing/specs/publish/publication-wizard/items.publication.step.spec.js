/**
 * Created on 22.07.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../../libs/WebDriverHelper');
const appConst = require('../../../libs/app_const');
const ContentBrowsePanel = require('../../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../../libs/studio.utils.js');
const contentBuilder = require('../../../libs/content.builder');
const ContentWizard = require('../../../page_objects/wizardpanel/content.wizard.panel');
const ShortcutForm = require('../../../page_objects/wizardpanel/shortcut.form.panel');
const ItemsPublicationStep = require('../../../page_objects/publication-wizard/items.publication.step');

describe("items.publication.step.spec: tests for '1. Items' step in Publication Wizard", function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER1_NAME;
    let PARENT_FOLDER;
    let CHILD_FOLDER;
    let SHORTCUT_NAME;
    let TARGET_FOLDER;
    let IN_PROGRESS_PARENT;
    let IN_PROGRESS_CHILD;

    it(`GIVEN new 'Ready for publishing' folder is selected WHEN Publication Wizard has been opened THEN 'Offline New' status should be displayed AND 'Next' and 'Publish now' buttons should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Create a 'Ready for publishing' folder via API:
        let testFolder = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.doAddReadyFolderByApi(testFolder);
        // 2. Select the folder and open the 'Items' step:
        await studioUtils.findAndSelectItem(testFolder.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_items_step');
        // 3. Verify the content status:
        let actualStatus = await itemsPublicationStep.getContentStatus(testFolder.displayName);
        assert.equal(actualStatus, appConst.CONTENT_STATUS.OFFLINE_NEW, "'Offline New' status should be displayed");
        // 4. Verify that 'Next' button is enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
        // 5. Verify that 'Publish now' button is enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
    });

    it(`GIVEN 2 items are checked in the grid AND Publication Wizard has been opened WHEN one of the items has been unchecked THEN checkbox for the second item gets disabled AND 'Publish now' and 'Next' buttons remain enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // Precondition: 2 'Ready for publishing' folders are created via API:
        let folder1 = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        let folder2 = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.doAddReadyFolderByApi(folder1);
        await studioUtils.doAddReadyFolderByApi(folder2);
        // 1. Check 2 items in the grid:
        await studioUtils.findContentAndClickCheckBox(folder1.displayName);
        await studioUtils.findContentAndClickCheckBox(folder2.displayName);
        // 2. Click on 'Publish' button, 'Items' step should be loaded:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_2_items_selected');
        // 3. Verify that the both items are displayed in the main list:
        let items = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(
            items.sort(),
            [folder1.displayName, folder2.displayName].sort(),
            'Two selected items should be displayed in the main list',
        );
        // 4. Verify that the both checkboxes are selected and enabled:
        for (let name of [folder1.displayName, folder2.displayName]) {
            let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(name);
            assert.ok(isSelected, `Checkbox should be selected for the item: ${name}`);
            let isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(name);
            assert.ok(isEnabled, `Checkbox should be enabled for the item: ${name}`);
        }
        // 5. Uncheck the first item:
        await itemsPublicationStep.clickOnMainItemCheckbox(folder1.displayName);
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publication_wizard_1_item_unchecked');
        let isFirstSelected = await itemsPublicationStep.isMainItemCheckboxSelected(folder1.displayName);
        assert.equal(isFirstSelected, false, 'Checkbox for the first item should not be selected');
        // 6. Verify that the checkbox for the second item gets disabled and remains selected:
        let isSecondEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(folder2.displayName);
        assert.equal(isSecondEnabled, false, 'Checkbox for the second item should be disabled');
        let isSecondSelected = await itemsPublicationStep.isMainItemCheckboxSelected(folder2.displayName);
        assert.ok(isSecondSelected, 'Checkbox for the second item should remain selected');
        // 7. Verify that 'Publish now' and 'Next' buttons are enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    // Set the property before the test - publishingWizard.excludeDependencies=false (com.enonic.app.contentstudio.cfg)
    it(`GIVEN shortcut with selected target is opened WHEN Publication Wizard has been opened THEN 'Dependencies' block should be displayed AND checkbox for the main item should be disabled AND 2 items should be ready for publishing`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        let shortcutForm = new ShortcutForm();
        SHORTCUT_NAME = contentBuilder.generateRandomName('shortcut');
        // Precondition: 'Ready for publishing' folder is created via API, it will be the target:
        TARGET_FOLDER = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.doAddReadyFolderByApi(TARGET_FOLDER);
        // 1. Open wizard for new shortcut:
        await studioUtils.openContentWizard(appConst.contentTypes.SHORTCUT);
        await contentWizard.typeDisplayName(SHORTCUT_NAME);
        // 2. Select the target in the selector:
        await shortcutForm.filterOptionsAndSelectTarget(TARGET_FOLDER.displayName);
        // 3. Click on 'Mark as ready', 'Items' step should be loaded:
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'Dependencies' block is displayed:
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_shortcut_dependencies');
        // 5. Verify that the checkbox for the main item is selected and disabled:
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(SHORTCUT_NAME);
        assert.ok(isSelected, 'Checkbox for the main item should be selected');
        let isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(SHORTCUT_NAME);
        assert.equal(isEnabled, false, 'Checkbox for the main item should be disabled');
        // 6. Verify that 'All' checkbox is selected by default:  publishingWizard.excludeDependencies=false
        isSelected = await itemsPublicationStep.dependantsControls.isAllDependantsCheckboxSelected();
        assert.ok(
            isSelected,
            "'All' (dependencies items) checkbox should be selected by default, excludeDependencies=false",
        );
        // 7. Verify that the dependant-checkbox is selected and enabled:
        isSelected = await itemsPublicationStep.dependantsControls.isDependantCheckboxSelected(TARGET_FOLDER.name);
        assert.ok(isSelected, 'The dependant item-checkbox should be selected by default');
        isEnabled = await itemsPublicationStep.dependantsControls.isDependantCheckboxEnabled(TARGET_FOLDER.name);
        assert.ok(isEnabled, 'The dependant item-checkbox should be enabled by default');
        // 8. Verify that 'Content is ready for publishing' message is displayed:
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        // 9. Verify the number of items in 'Publish now (2)' button:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '2', "The shortcut and its target should be counted in 'Publish now' button");
        // 10. Verify that 'Next' button is enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN existing shortcut is selected AND Publication Wizard is opened WHEN 'All' checkbox has been unselected AND 'Apply' button has been pressed THEN the dependant item should be excluded AND 'Publish now' button should be displayed without a number`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the shortcut that was created in the previous test and open the wizard:
        await studioUtils.findAndSelectItem(SHORTCUT_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Unselect 'All' checkbox:
        await itemsPublicationStep.dependantsControls.clickOnAllDependantsCheckbox();
        // 3. Verify that 'Next' button is disabled while 'Apply' button is displayed:
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_shortcut_apply_button');
        await itemsPublicationStep.waitForNextButtonDisabled();
        // 4. Click on 'Apply' button:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonNotDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_shortcut_dependency_excluded');
        // 5. Verify that 'All' checkbox and the dependant-checkbox are not selected:
        let isSelected = await itemsPublicationStep.dependantsControls.isAllDependantsCheckboxSelected();
        assert.equal(isSelected, false, "'All' checkbox should not be selected");
        isSelected = await itemsPublicationStep.dependantsControls.isDependantCheckboxSelected(TARGET_FOLDER.name);
        assert.equal(isSelected, false, 'The dependant item-checkbox should not be selected');
        // 6. Verify that 'Publish now' button is enabled and has no number, only the shortcut will be published:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '', "'Publish now' button should be displayed without a number");
        // 7. Verify that 'Next' button gets enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    ///
    it(`GIVEN wizard for new folder is opened WHEN 'Mark as ready' button has been pressed THEN the single item with 'Offline New' status should be displayed in Publication Wizard AND its checkbox should be disabled`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        FOLDER1_NAME = contentBuilder.generateRandomName('folder');
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeDisplayName(FOLDER1_NAME);
        // 1. Click on 'MARK AS READY' default action:
        await contentWizard.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_single_folder');
        // 2. 'Offline New' status should be displayed in the 'Items' step:
        let status = await itemsPublicationStep.getContentStatus(FOLDER1_NAME);
        assert.equal(status, appConst.CONTENT_STATUS.OFFLINE_NEW, "'Offline New' status should be displayed");
        // 3. The single item can not be excluded, its checkbox should be selected and disabled:
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(FOLDER1_NAME);
        assert.ok(isSelected, 'Checkbox for the single item should be selected');
        let isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(FOLDER1_NAME);
        assert.equal(isEnabled, false, 'Checkbox for the single item should be disabled');
        // 4. 'Include child items' checkbox should not be displayed, the folder has no children!
        let isDisplayed = await itemsPublicationStep.isIncludeChildrenCheckboxDisplayed();
        assert.equal(isDisplayed, false, "'Include child items' checkbox should not be displayed");
    });

    it(`GIVEN existing folder with a child is selected WHEN 'Publish' button(browse toolbar) has been pressed THEN expected control elements should be displayed in Publication Wizard`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // Precondition: 'Ready for publishing' parent and child folders are created via API:
        let parentFolder = contentBuilder.buildFolder(contentBuilder.generateRandomName('parent'));
        let childFolder = contentBuilder.buildFolder(contentBuilder.generateRandomName('child'));
        await studioUtils.doAddReadyFolderByApi(parentFolder);
        await studioUtils.doAddReadyFolderByApi(childFolder, { parentPath: '/' + parentFolder.name });
        // 1. Select the parent folder:
        await studioUtils.findAndSelectItem(parentFolder.displayName);
        // 2. Click on 'Publish...' button
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_parent_folder');
        // 3. Verify that 'Offline New' status is displayed:
        let status = await itemsPublicationStep.getContentStatus(parentFolder.displayName);
        assert.equal(status, appConst.CONTENT_STATUS.OFFLINE_NEW, "'Offline New' status should be displayed");
        // 4. Checkbox should be disabled for the parent item:
        let isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(parentFolder.displayName);
        assert.equal(isEnabled, false, 'Checkbox for the parent item should be disabled');
        // 5. 'Include child items' checkbox should be displayed:
        let isDisplayed = await itemsPublicationStep.isIncludeChildrenCheckboxDisplayed();
        assert.ok(isDisplayed, "'Include child items' checkbox should be displayed");
        // 6. 'Publish now' button should be enabled!
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 7. Verify that 'Next' button is enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN existing folder with images is selected AND Publication Wizard is opened WHEN 'Include child items' checkbox has been clicked THEN all child items should be displayed in 'Dependencies' block AND 14 items should be ready for publishing`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the imported folder with images and click on 'Publish...' button:
        await studioUtils.findAndSelectItem(appConst.TEST_FOLDER_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Verify that 'Dependencies' block is not displayed, child items are not included by default:
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockNotDisplayed();
        // 3. Click on 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. 'Dependencies' block and 'All' checkbox get visible:
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_include_children');
        let isSelected = await itemsPublicationStep.dependantsControls.isAllDependantsCheckboxSelected();
        assert.ok(isSelected, "'All' checkbox should be selected");
        // 5. Verify the number of child items in the 'All' checkbox:
        let label = await itemsPublicationStep.dependantsControls.getNumberInAllCheckbox();
        assert.equal(label, 'All (13)', '13 child items should be displayed in the checkbox label');
        // 6. Verify the number in 'Publish now' button, the parent folder and its 13 child items:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '14', "14 items to publish should be displayed in 'Publish now' button");
        // 7. Verify that 'Next' button is enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN Publication Wizard is opened WHEN 'Close' button has been clicked THEN the wizard should be closed`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Folder with children is selected and 'Publish' button pressed
        await studioUtils.findAndSelectItem(appConst.TEST_FOLDER_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Click on 'Close' button in the top of the wizard:
        await itemsPublicationStep.clickOnCloseButton();
        // 3. The wizard is closing. Otherwise, exception will be thrown after the timeout.
        await itemsPublicationStep.waitForDialogClosed();
    });

    // Verifies the bug  https://github.com/enonic/app-contentstudio/issues/11038
    // Publish menu is not updated after creating a child item #11038
    it(`GIVEN parent folder with a child is selected WHEN 'Publish tree' menu item has been clicked THEN parent and child items should be displayed in the main list AND 2 items should be ready for publishing`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let displayName1 = contentBuilder.generateRandomName('folder');
        let displayName2 = contentBuilder.generateRandomName('child');
        PARENT_FOLDER = contentBuilder.buildFolder(displayName1);
        CHILD_FOLDER = contentBuilder.buildFolder(displayName2);
        await studioUtils.doAddReadyFolder(PARENT_FOLDER);
        // 1. Select the parent folder and add a child item (in the UI, see the bug #11038):
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        await studioUtils.doAddReadyFolder(CHILD_FOLDER);
        // 2. Click on 'Publish tree' menu item:
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_publish_tree');
        // 3. Verify that the child item is displayed under its parent in the main list:
        let items = await itemsPublicationStep.getMainItemsDisplayName();
        assert.deepEqual(
            items,
            [PARENT_FOLDER.displayName, CHILD_FOLDER.displayName],
            'Parent and child items should be displayed in the main list',
        );
        // 4. 'Dependencies' block and 'Include child items' checkbox should not be displayed for 'Publish tree':
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockNotDisplayed();
        let isDisplayed = await itemsPublicationStep.isIncludeChildrenCheckboxDisplayed();
        assert.equal(isDisplayed, false, "'Include child items' checkbox should not be displayed");
        // 5. Checkbox for the parent item should be selected and disabled:
        let isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(PARENT_FOLDER.displayName);
        assert.ok(isSelected, 'Checkbox for the parent item should be selected');
        let isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(PARENT_FOLDER.displayName);
        assert.equal(isEnabled, false, 'Checkbox for the parent item should be disabled');
        // 6. Checkbox for the child item should be selected and enabled:
        isSelected = await itemsPublicationStep.isMainItemCheckboxSelected(CHILD_FOLDER.displayName);
        assert.ok(isSelected, 'Checkbox for the child item should be selected');
        isEnabled = await itemsPublicationStep.isMainItemCheckboxEnabled(CHILD_FOLDER.displayName);
        assert.ok(isEnabled, 'Checkbox for the child item should be enabled');
        // 7. Verify the number in 'Publish now (2)' button:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '2', "2 items to publish should be displayed in 'Publish now' button");
        // 8. Verify that 'Next' button is enabled:
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN 'Include child items' checkbox is selected in Publication Wizard WHEN the checkbox has been unselected THEN 'Dependencies' block should be hidden AND 'Publish now' button should be displayed without a number`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder (one child item) and click on 'Publish...' button:
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Select 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.dependantsControls.waitForAllDependantsCheckboxDisplayed();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '2', "2 items to publish should be displayed in 'Publish now' button");
        // 3. Unselect 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. Verify that 'Dependencies' block and 'All' checkbox get hidden:
        await itemsPublicationStep.dependantsControls.waitForDependantsBlockNotDisplayed();
        await itemsPublicationStep.dependantsControls.waitForAllDependantsCheckboxNotDisplayed();
        // 5. Verify that only the parent folder will be published:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '', "'Publish now' button should be displayed without a number");
    });

    it(`GIVEN child items are included in Publication Wizard WHEN 'All' checkbox has been unselected THEN 'Apply' button gets visible AND 'Publish now' button gets hidden AND 'Next' button gets disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder (one child item) and click on 'Publish...' button:
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Select 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Unselect 'All' checkbox:
        await itemsPublicationStep.dependantsControls.clickOnAllDependantsCheckbox();
        // 4. Verify that 'Apply' button gets visible:
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_all_unselected');
        // 5. Verify that 'Publish now' button gets hidden and 'Next' button gets disabled:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        await itemsPublicationStep.waitForNextButtonDisabled();
    });

    it(`GIVEN child items are included in Publication Wizard WHEN 'All' checkbox has been unselected then selected again THEN 'Apply' button should not be visible AND 'Publish now' and 'Next' buttons should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder (one child item) and click on 'Publish...' button:
        await studioUtils.findAndSelectItem(PARENT_FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Select 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Unselect 'All' checkbox:
        await itemsPublicationStep.dependantsControls.clickOnAllDependantsCheckbox();
        // 4. Verify that 'Apply' button gets visible:
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonDisplayed();
        // 5. Select 'All' checkbox again:
        await itemsPublicationStep.dependantsControls.clickOnAllDependantsCheckbox();
        // 6. Verify that 'Apply' button gets hidden, 'Publish now' and 'Next' buttons get enabled:
        await itemsPublicationStep.dependantsControls.waitForApplySelectionButtonNotDisplayed();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN existing parent folder(ready to publish) is opened AND child items are included in Publication Wizard WHEN the child has been excluded AND 'Publish now' has been pressed THEN only parent folder should be published`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentWizard = new ContentWizard();
        // 1. Open the parent folder:
        await studioUtils.selectContentAndOpenWizard(PARENT_FOLDER.displayName);
        // 2. Open Publication Wizard and include child items:
        await contentWizard.clickOnPublishButton();
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 3. Uncheck the child item in 'Dependencies' block:
        await itemsPublicationStep.dependantsControls.clickOnCheckboxInDependentItem(CHILD_FOLDER.displayName);
        // 4. Verify that 'Apply' button gets visible then click on it:
        await itemsPublicationStep.dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 5. Click on 'Publish now':
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 6. Go to grid and verify statuses of the parent and its child content:
        await studioUtils.doCloseWizardAndSwitchToGrid();
        await contentBrowsePanel.pause(1000);
        await studioUtils.saveScreenshot('status_in_browse_panel');
        let parentFolderStatus = await contentBrowsePanel.getContentStatus(PARENT_FOLDER.displayName);
        assert.equal(parentFolderStatus, appConst.CONTENT_STATUS.ONLINE, `Parent folder should be 'Online'`);
        await studioUtils.findAndSelectItem(CHILD_FOLDER.displayName);
        let childStatus = await contentBrowsePanel.getContentStatus(CHILD_FOLDER.displayName);
        assert.equal(childStatus, appConst.CONTENT_STATUS.OFFLINE, `child folder should be 'Offline'`);
    });

    it(`GIVEN child items are included in Publication Wizard WHEN all child items have been excluded THEN 'Hide excluded' button gets visible AND excluded items can be hidden and shown again`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let dependantsControls = itemsPublicationStep.dependantsControls;
        // 1. Select the imported folder with 10 images and include its child items:
        await studioUtils.findAndSelectItem(appConst.TEST_DATA.FOLDER_WITH_IMAGES_2_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 2. Unselect 'All' checkbox, 'Apply' and 'Cancel' buttons get visible:
        // Verifies the bug https://github.com/enonic/app-contentstudio/issues/11046
        await dependantsControls.clickOnAllDependantsCheckbox();
        await dependantsControls.waitForApplySelectionButtonDisplayed();
        await dependantsControls.waitForCancelSelectionButtonDisplayed();
        // 3. Click on 'Apply' button:
        await dependantsControls.clickOnApplySelectionButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. Verify that 'Hide excluded' button gets visible, excluded items remain visible but they are not selected:
        await dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_hide_excluded');
        let items = await dependantsControls.getDisplayNameInDependentItems();
        assert.equal(items.length, 10, '10 excluded items should be displayed in the dependencies block');
        let isSelected = await dependantsControls.isAllDependantsCheckboxSelected();
        assert.ok(isSelected === false, "'All' checkbox should not be selected");
        // 5. Click on 'Hide excluded' button:
        await dependantsControls.clickOnHideExcludedItemsButton();
        // 6. 'Show excluded' button gets visible, 'All' checkbox gets hidden because all the items are excluded:
        await dependantsControls.waitForShowExcludedItemsButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_show_excluded');
        await dependantsControls.waitForAllDependantsCheckboxNotDisplayed();
        // 7. The folder can be published without its child items:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.waitForNextButtonEnabled();
        // 8. Click on 'Show excluded' button, the items should be displayed again:
        await dependantsControls.clickOnShowExcludedItemsButton();
        await dependantsControls.waitForHideExcludedItemsButtonDisplayed();
        items = await dependantsControls.getDisplayNameInDependentItems();
        assert.equal(items.length, 10, '10 excluded items should be displayed again');
    });

    it(`GIVEN folder with invalid child items is selected AND child items are included in Publication Wizard WHEN 'Exclude' button has been clicked for invalid items THEN 'Invalid' warning gets hidden AND 'Publish now' button gets visible`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the imported folder with invalid child items:
        await studioUtils.findAndSelectItem(appConst.TEST_DATA.SELENIUM_TESTS_FOLDER_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Child items are not included, the folder is ready for publishing:
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        // 3. Click on 'Include child items' checkbox:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 4. 'Exclude' button for invalid items gets visible, 'Publish now' button gets hidden:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_invalid_items');
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 5. Click on 'Exclude' button:
        await itemsPublicationStep.clickOnExcludeInvalidItemsButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publication_wizard_invalid_items_excluded');
        // 6. Verify that the warning gets hidden, remaining items can be published:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonNotDisplayed();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await itemsPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN 'Invalid' warning is displayed in Publication Wizard WHEN the wizard has been reopened for a folder with valid child items THEN the warning should not be displayed`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the folder with invalid child items and include them:
        await studioUtils.findAndSelectItem(appConst.TEST_DATA.SELENIUM_TESTS_FOLDER_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonDisplayed();
        // 2. Close the wizard:
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 3. Reopen the wizard for another folder, all its child items are valid:
        await studioUtils.findAndSelectItem(appConst.TEST_FOLDER_NAME);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publication_wizard_reopened');
        // 4. Verify that the warning is not displayed:
        await itemsPublicationStep.waitForExcludeInvalidItemsButtonNotDisplayed();
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
    });

    it(`Precondition: 'Work in progress' parent and child folders should be added`, async () => {
        IN_PROGRESS_PARENT = contentBuilder.buildFolder(appConst.generateRandomName('parent'));
        IN_PROGRESS_CHILD = contentBuilder.buildFolder(appConst.generateRandomName('child'));
        await studioUtils.doAddFolder(IN_PROGRESS_PARENT);
        // Select the parent folder and add a child folder:
        await studioUtils.findAndSelectItem(IN_PROGRESS_PARENT.displayName);
        await studioUtils.doAddFolder(IN_PROGRESS_CHILD);
    });

    it(`GIVEN 'Work in progress' parent and child folders are included in Publication Wizard WHEN 'Exclude' button has been clicked for items in progress THEN only the child should be excluded AND 'Mark as ready' button remains visible`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder and open Publication Wizard:
        await studioUtils.findAndSelectItem(IN_PROGRESS_PARENT.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. The main item can not be excluded, so only 'Mark as ready' button should be displayed:
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        // 3. Include the child item, 'Exclude' button gets visible:
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        await studioUtils.saveScreenshot('publication_wizard_items_in_progress');
        let number = await itemsPublicationStep.getNumberOfInProgressItems();
        assert.equal(number, '(2)', '2 items should be in progress');
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 4. Click on 'Exclude' button:
        await itemsPublicationStep.clickOnExcludeItemsInProgressButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publication_wizard_items_in_progress_excluded');
        // 5. Only the parent folder remains in progress:
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        number = await itemsPublicationStep.getNumberOfInProgressItems();
        assert.equal(number, '(1)', 'Only the parent folder should be in progress');
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
    });

    it(`GIVEN 'Work in progress' parent and child folders are included in Publication Wizard WHEN 'Mark as ready' button has been clicked THEN 'Publish now' button gets visible AND 2 items should be ready for publishing`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the parent folder, open Publication Wizard and include the child item:
        await studioUtils.findAndSelectItem(IN_PROGRESS_PARENT.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnIncludeChildrenCheckbox();
        await itemsPublicationStep.waitForItemsResolved();
        // 2. Click on 'Mark as ready' button, notification message should appear:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await contentBrowsePanel.waitForNotificationMessage();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('publication_wizard_items_marked_as_ready');
        // 3. 'Exclude' and 'Mark as ready' buttons get hidden:
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        // 4. Both items can be published:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        let number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '2', "2 items to publish should be displayed in 'Publish now' button");
        await itemsPublicationStep.waitForNextButtonEnabled();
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
