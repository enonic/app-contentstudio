/**
 * Created on 04.02.2022 updated on 09.06.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const SortContentDialog = require('../../page_objects/browsepanel/sort.content.dialog');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentBrowseDetailsPanel = require('../../page_objects/browsepanel/detailspanel/browse.context.window.panel');
const BrowseVersionsWidget = require('../../page_objects/browsepanel/detailspanel/browse.versions.widget');
const CompareContentVersionsDialog = require('../../page_objects/compare.content.versions.dialog');

describe(`sort.content.dialog.spec: tests for 'Sort' content dialog and 'Sorted' version items`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    const DISPLAY_NAME_A_Z_FIRST_ITEM = 'book';
    const MODIFIED_DATE_OLD_TO_NEW_FIRST_ITEM = 'monet-004';

    it(`GIVEN newly created folder is selected WHEN 'Sort' dialog has been opened THEN the default order should be selected in the dropdown`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        let displayName1 = contentBuilder.generateRandomName('folder');
        let folder = contentBuilder.buildFolder(displayName1);
        // 1. Open wizard for new folder, fill in the name input and save it:
        await studioUtils.doAddFolder(folder);
        // 2. Select the folder and open 'Sort' dialog:
        await contentBrowsePanel.clickOnRowByDisplayName(folder.displayName);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 3. Verify the default order:
        let actualOrder = await sortContentDialog.getSelectedOrder();
        assert.equal(
            actualOrder,
            appConst.SORTING_ORDER.MODIFIED_DATE_OLD_TO_NEW,
            "'Modified date old to new' should be selected by default",
        );
    });

    it(`GIVEN 'Sort' dialog is opened WHEN the dropdown handle has been clicked THEN 9 sorting options should be displayed in the dropdown`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the folder with children and open 'Sort' dialog:
        await contentBrowsePanel.clickOnRowByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 2. Click on Dropdown handle button:
        await sortContentDialog.clickOndropDownHandle();
        await studioUtils.saveScreenshot('sort_dlg_menu_items');
        // 3. Verify the number of options in the dropdown:
        let items = await sortContentDialog.getMenuItems();
        assert.equal(items.length, 9, '9 options should be present in the selector');
        // 4. Click on the dropdown handle again - close the dropdown:
        await sortContentDialog.clickOndropDownHandle();
        // 5. Press 'Close' button:
        await sortContentDialog.clickOnCloseButton();
        // 6. Verify that the modal dialog is closed:
        await sortContentDialog.waitForDialogClosed();
    });

    it(`GIVEN collapsed folder is selected AND 'Sort' dialog is opened WHEN 'Display name (A-Z)' order has been selected and saved THEN the new order should be applied to the child items in the grid`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the folder with children and open 'Sort' dialog:
        await studioUtils.findAndSelectItemByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 2. Select the order in the dropdown and save:
        await sortContentDialog.clickOndropDownHandle();
        // Set the order - Display name (A-Z)
        await sortContentDialog.clickOnSortItemOption(appConst.SORTING_ORDER.DISPLAY_NAME_A_Z);
        await sortContentDialog.waitForSaveButtonEnabled();
        await sortContentDialog.clickOnSaveButton();
        await sortContentDialog.waitForDialogClosed();
        // 3. Expand the folder and verify that the new order is applied in the grid:
        await contentBrowsePanel.clickOnExpanderIcon(appConst.TEST_FOLDER_WITH_IMAGES_NAME);
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        assert.ok(items[1] === DISPLAY_NAME_A_Z_FIRST_ITEM);
    });

    it(`GIVEN collapsed folder is selected AND 'Sort' dialog is opened WHEN 'Modified date (Old to new)' order has been selected and saved THEN the new order should be applied to the child items in the grid`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the folder with children and open 'Sort' dialog:
        await studioUtils.findAndSelectItemByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 2. Select the order in the dropdown and save:
        await sortContentDialog.clickOndropDownHandle();
        await sortContentDialog.clickOnSortItemOption(appConst.SORTING_ORDER.MODIFIED_DATE_OLD_TO_NEW);
        await sortContentDialog.waitForSaveButtonEnabled();
        await sortContentDialog.clickOnSaveButton();
        await sortContentDialog.waitForDialogClosed();
        // 3. Expand the folder and verify that the new order is applied in the grid:
        await contentBrowsePanel.clickOnExpanderIcon(appConst.TEST_FOLDER_WITH_IMAGES_NAME);
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        assert.ok(items[1] === MODIFIED_DATE_OLD_TO_NEW_FIRST_ITEM);
    });

    it(`GIVEN sorted folder is selected AND Versions Widget is opened WHEN 'Sorted' version item has been clicked THEN 'Restore' button should not be displayed in the item`, async () => {
        let contentBrowseDetailsPanel = new ContentBrowseDetailsPanel();
        let browseVersionsWidget = new BrowseVersionsWidget();
        // 1. Select the folder that was sorted in the previous tests:
        await studioUtils.findAndSelectItemByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        // 2. Open Versions Widget:
        await contentBrowseDetailsPanel.openVersionHistory();
        // 3. Click on the latest 'Sorted' version item:
        await browseVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.SORTED, 0);
        // 4. Verify that 'Restore' button is not displayed in the 'Sorted' item:
        await browseVersionsWidget.waitForRestoreButtonNotDisplayed();
    });

    it(`GIVEN sorted folder is selected AND Versions Widget is opened WHEN two 'Sorted' items have been selected AND 'Show changes' button has been clicked THEN 'By Super User' should be displayed in the 'Sorted' item AND 'childOrder' property should be displayed in the dialog`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let browseVersionsWidget = new BrowseVersionsWidget();
        let contentBrowseDetailsPanel = new ContentBrowseDetailsPanel();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the sorted folder and open Versions Widget:
        await studioUtils.findAndSelectItemByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowseDetailsPanel.openVersionHistory();
        // 2. Verify that two 'Sorted' items are displayed:
        let numberOfSortedItems = await browseVersionsWidget.countSortedItems();
        assert.equal(numberOfSortedItems, 2, '2 sorted item should be present in the versions widget');
        // 3. Verify the user-name in the latest 'Sorted' item:
        let byUser = await browseVersionsWidget.getUserNameInItemByHeader(appConst.VERSIONS_ITEM_HEADER.SORTED, 0);
        assert.equal(byUser, 'By Super User', 'user-name should be displayed in Sorted version item');

        await browseVersionsWidget.waitForVersionCheckboxDisplayed(appConst.VERSIONS_ITEM_HEADER.SORTED, 0);
        // 4. Select the latest 'Sorted' item - click on its checkbox:
        await browseVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.SORTED, 0);
        // 5. Select the previous 'Sorted' item - click on its checkbox:
        await browseVersionsWidget.waitForVersionCheckboxDisplayed(appConst.VERSIONS_ITEM_HEADER.SORTED, 1);
        await browseVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.SORTED, 1);
        // 6. Click on 'Show changes' button in the widget:
        await browseVersionsWidget.clickOnShowChangesButton();
        // 7. Verify that the modal dialog is loaded:
        await compareContentVersionsDialog.waitForDialogOpened();
        await studioUtils.saveScreenshot('compare_versions_dlg_sorted_1');
        // 8. Verify that 'childOrder' property is displayed in the modal dialog:
        let result = await compareContentVersionsDialog.getChildOrderProperty();
        assert.ok(
            result.includes(`"modifiedtime DESC"`),
            `Expected current order should be displayed in the dialog -  'modifiedtime DESC'`,
        );
    });

    // Verify Content grid is not refreshed after content sorting. #10744
    // https://github.com/enonic/app-contentstudio/issues/10744
    it.skip(`GIVEN expanded folder is selected AND 'Sort' dialog is opened WHEN 'Display name (A-Z)' order has been selected and saved THEN the grid should be refreshed AND the new order should be applied`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the folder with children and open 'Sort' dialog:
        await studioUtils.findAndSelectItemByDisplayName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowsePanel.clickOnExpanderIcon(appConst.TEST_FOLDER_WITH_IMAGES_NAME);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 2. Select the order in the dropdown and save:
        await sortContentDialog.clickOndropDownHandle();
        // Display name (A-Z)
        await sortContentDialog.clickOnSortItemOption(appConst.SORTING_ORDER.DISPLAY_NAME_A_Z);
        await sortContentDialog.waitForSaveButtonEnabled();
        await sortContentDialog.clickOnSaveButton();
        await sortContentDialog.waitForDialogClosed();
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        assert.ok(items[1] === DISPLAY_NAME_A_Z_FIRST_ITEM);
    });

    // Verify Content grid is not refreshed after content sorting. #10744
    // https://github.com/enonic/app-contentstudio/issues/10744
    it.skip(`GIVEN the grid is not filtered AND expanded folder is selected AND 'Sort' dialog is opened WHEN 'Modified date (Old to new)' order has been selected and saved THEN the grid should be refreshed AND the new order should be applied`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let sortContentDialog = new SortContentDialog();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select the folder with children and open 'Sort' dialog:
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(appConst.TEST_FOLDER_WITH_IMAGES);
        await contentBrowsePanel.clickOnExpanderIcon(appConst.TEST_FOLDER_WITH_IMAGES_NAME);
        await contentBrowsePanel.clickOnSortButton();
        await sortContentDialog.waitForDialogVisible();
        // 2. Select the order in the dropdown and save:
        await sortContentDialog.clickOndropDownHandle();
        // Modified date (Old to new)
        await sortContentDialog.clickOnSortItemOption(appConst.SORTING_ORDER.MODIFIED_DATE_OLD_TO_NEW);
        await sortContentDialog.waitForSaveButtonEnabled();
        await sortContentDialog.clickOnSaveButton();
        await sortContentDialog.waitForDialogClosed();
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        assert.ok(items[1] === MODIFIED_DATE_OLD_TO_NEW_FIRST_ITEM);
    });

    it(`WHEN two folders in the root directory have been selected THEN 'Sort' button should be disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        await contentBrowsePanel.waitForSpinnerNotVisible();
        // 1. Select 2 folders:
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(appConst.TEST_FOLDER_WITH_IMAGES_NAME);
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(appConst.TEST_FOLDER_WITH_IMAGES_NAME_2);
        await studioUtils.saveScreenshot('sort_button_2_items');
        // 2. Verify that 'Sort' button is disabled:
        await contentBrowsePanel.waitForSortButtonDisabled();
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
