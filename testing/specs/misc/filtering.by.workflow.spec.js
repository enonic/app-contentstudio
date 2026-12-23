/**
 * Created on 27.04.2022. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const contentBuilder = require('../../libs/content.builder');
const FilterPanel = require('../../page_objects/browsepanel/content.filter.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('filtering.by.workflow.spec: tests for Workflow aggregation in Filter Panel', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const FOLDER_NAME_1 = contentBuilder.generateRandomName('folder');

    it(`WHEN existing 'work in progress' folder is filtered THEN only 'Work in progress' checkbox should be displayed in Workflow aggregation AND its counter should be equal to the number of items in the grid`, async () => {
        let filterPanel = new FilterPanel();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Add a new 'work in progress' folder:
        let folder = contentBuilder.buildFolder(FOLDER_NAME_1);
        await studioUtils.doAddFolderByApi(folder);
        // 2. Type the name of the folder in the search input and select the folder:
        await studioUtils.findAndSelectItem(folder.displayName);
        // 3. Verify that 'Work in progress' checkbox is displayed in Workflow aggregation in Filter Panel:
        await filterPanel.waitForCheckboxDisplayed(
            appConst.FILTER_PANEL_AGGREGATION_BLOCK.WORKFLOW,
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
        );
        // 4. Verify that 'Ready for publishing' checkbox is not displayed in Workflow aggregation:
        await filterPanel.waitForCheckboxNotDisplayed(
            appConst.FILTER_PANEL_AGGREGATION_BLOCK.WORKFLOW,
            appConst.WORKFLOW_STATE.READY_FOR_PUBLISHING,
        );
        // 5. Get the counter in 'Work in progress' checkbox:
        let numberInCheckbox = await filterPanel.getNumberOfItemsInAggregationView(
            'Workflow',
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
        );
        // 6. Get the number of items in the grid:
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        // 7. Verify that the numbers are equal:
        assert.equal(
            numberInCheckbox,
            items.length,
            "The number of items in the grid should be equal to the counter in 'Work in progress' checkbox",
        );
    });

    it(`GIVEN existing 'work in progress' folder is filtered WHEN the folder has been marked as ready THEN 'Work in progress' checkbox should be replaced with 'Ready for publishing' checkbox AND its counter should be equal to the number of items in the grid`, async () => {
        let filterPanel = new FilterPanel();
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Type the name of the folder in the search input and select the folder:
        await studioUtils.findAndSelectItem(FOLDER_NAME_1);
        // 2. Verify that 'Work in progress' checkbox is displayed in Workflow aggregation:
        await filterPanel.waitForCheckboxDisplayed(
            appConst.FILTER_PANEL_AGGREGATION_BLOCK.WORKFLOW,
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
        );
        // 3. Open Publish dialog, click on 'Mark as ready' then close the dialog:
        await studioUtils.openPublishDialogAndMarkAsReady();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        await studioUtils.saveScreenshot('filtered_by_workflow_content_marked_as_ready');
        // 4. Verify that 'Work in progress' checkbox gets not visible in Workflow aggregation:
        await filterPanel.waitForCheckboxNotDisplayed(
            appConst.FILTER_PANEL_AGGREGATION_BLOCK.WORKFLOW,
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
        );

        // 5. Verify that 'Ready for publishing' checkbox gets displayed in Workflow aggregation:
        await filterPanel.waitForCheckboxDisplayed(
            appConst.FILTER_PANEL_AGGREGATION_BLOCK.WORKFLOW,
            appConst.WORKFLOW_STATE.READY_FOR_PUBLISHING,
        );
        // 6. Get the counter in 'Ready for publishing' checkbox:
        let numberInCheckbox = await filterPanel.getNumberOfItemsInAggregationView(
            'Workflow',
            appConst.WORKFLOW_STATE.READY_FOR_PUBLISHING,
        );
        // 7. Get the number of items in the grid:
        let items = await contentBrowsePanel.getDisplayNamesInGrid();
        // 8. Verify that the numbers are equal:
        assert.equal(
            numberInCheckbox,
            items.length,
            "The number of items in the grid should be equal to the counter in 'Ready for publishing' checkbox",
        );
    });

    beforeEach(() => studioUtils.navigateToContentStudioApp());
    afterEach(function () {
        return studioUtils.doCloseAllWindowTabsAndNavigateToHome();
    });
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
