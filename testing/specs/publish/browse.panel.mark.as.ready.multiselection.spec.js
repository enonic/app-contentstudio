/**
 * Created on 05.09.2019.  updated on 16.12.2026
 * 'Mark as ready' is removed from the browse-toolbar publish button (#11791),
 * so several selected items are marked as ready in Publication Wizard, without the confirmation dialog.
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('browse.panel.mark.as.ready.multiselection.spec - select 2 folders and do Mark as Ready action in Publication Wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER1;
    let TEST_FOLDER2;

    it(`GIVEN 2 'Work in progress' folders are selected AND 'Publish...' button has been pressed WHEN 'Mark as ready' has been clicked in Publication Wizard THEN both items get 'Ready' AND 'Publish now' button gets enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let name1 = contentBuilder.generateRandomName('folder');
        let name2 = contentBuilder.generateRandomName('folder');
        TEST_FOLDER1 = contentBuilder.buildFolder(name1);
        TEST_FOLDER2 = contentBuilder.buildFolder(name2);
        // 1. Two folders have been added:
        await studioUtils.doAddFolderByApi(TEST_FOLDER1);
        await studioUtils.doAddFolderByApi(TEST_FOLDER2);
        // 2. Click on checkboxes and select both folders:
        await studioUtils.findContentAndClickCheckBox(name1);
        await studioUtils.findContentAndClickCheckBox(name2);
        // 3. 'Publish...' should be the default action in the browse-toolbar, click on it:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'In progress (2)' and 'Mark as ready' button are displayed, 'Publish now' is not displayed:
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        let number = await itemsPublicationStep.getNumberOfInProgressItems();
        assert.equal(number, '(2)', "2 items should be 'In progress'");
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        for (let name of [name1, name2]) {
            let readiness = await itemsPublicationStep.getItemReadiness(name);
            assert.equal(readiness, 'In progress', `'In progress' should be displayed for the item: ${name}`);
        }
        // 5. Click on 'Mark as ready' button in the wizard (confirmation dialog should not appear):
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('mark_as_ready_multiselection');
        // 6. Verify that 'Mark as ready' button gets not visible and both items are ready:
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        for (let name of [name1, name2]) {
            let readiness = await itemsPublicationStep.getItemReadiness(name);
            assert.equal(readiness, 'Ready', `'Ready' should be displayed for the item: ${name}`);
        }
        // 7. Verify that 'Publish now (2)' and 'Next' buttons are enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        number = await itemsPublicationStep.getNumberItemsToPublish();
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
