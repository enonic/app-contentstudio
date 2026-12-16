/**
 * Created on 09.09.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');

describe('browse.panel.mark.as.ready.single.content.spec - select a folder and do Mark as Ready action in Publication Wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER;

    it(`GIVEN 'Work in progress' folder is selected AND 'Publish' button has been clicked WHEN 'Mark as ready' has been clicked in Publication Wizard THEN the folder gets 'Ready' AND 'Publish now' button gets enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let name = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(name);
        // 1. 'Work in progress' folder has been added:
        await studioUtils.doAddFolderByApi(TEST_FOLDER);
        // 2. Click on checkbox and select the folder:
        await studioUtils.findContentAndClickCheckBox(name);
        // 3. Click on 'Publish' button
        await contentBrowsePanel.clickOnPublishButton();
        // 4. Verify that 'Items' step is loaded and the folder is 'In progress':
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        let readiness = await itemsPublicationStep.getItemReadiness(name);
        assert.equal(readiness, 'In progress', "'In progress' should be displayed for the folder");
        // 5. Verify that 'Exclude' button is not displayed, the single item can not be excluded:
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        // 'Publish now' button should not be displayed:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 6. Click on 'Mark as ready' button in the wizard:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await studioUtils.saveScreenshot('content_gets_ready_to_publish');
        // 7. Verify that the folder gets 'Ready' and 'Publish now' button gets enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        readiness = await itemsPublicationStep.getItemReadiness(name);
        assert.equal(readiness, 'Ready', "'Ready' should be displayed for the folder");
        let status = await itemsPublicationStep.getContentStatus(name);
        assert.equal(status, appConst.CONTENT_STATUS.OFFLINE_NEW, "'Offline New' status should be displayed");
        let numberItems = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(
            numberItems,
            '',
            'Number of items to publish should not be displayed when the single content is selected',
        );
    });

    // 'Request publishing' menu item is removed, a publish request is created in the second step of Publication Wizard:
    it(`GIVEN 'Publishing' step is opened for 'Work in progress' folder AND 'Assign to' is required WHEN the folder has been marked as ready in 'Items' step THEN 'Assign to' gets optional`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let name = contentBuilder.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(name);
        // 1. 'Work in progress' folder has been added:
        await studioUtils.doAddFolderByApi(TEST_FOLDER);
        // 2. Click on checkbox and select the folder
        await studioUtils.findContentAndClickCheckBox(name);
        // 3. Click on 'Publish' button and go to the 'Publishing' step:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('request_publishing_work_in_progress');
        // 4. Only a request can be created for 'Work in progress' folder, so 'Assign to' is displayed without the checkbox:
        await publishingPublicationStep.waitForAssignToCheckboxNotDisplayed();
        await publishingPublicationStep.waitForAssigneesInputDisplayed();
        await publishingPublicationStep.waitForTitleInputDisplayed();
        // 'Next' button is disabled, the assignee and the title are not set:
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 5. Go back to the 'Items' step and click on 'Mark as ready' button:
        await publishingPublicationStep.clickOnPreviousButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        let status = await itemsPublicationStep.getContentStatus(name);
        assert.equal(status, appConst.CONTENT_STATUS.OFFLINE_NEW, "'Offline New' status should be displayed");
        // 6. Go to the 'Publishing' step again, 'Assign to' checkbox gets visible and it is not selected:
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('request_publishing_ready_folder');
        let isSelected = await publishingPublicationStep.isAssignToCheckboxSelected();
        assert.equal(isSelected, false, "'Assign to' checkbox should not be selected");
        await publishingPublicationStep.waitForTitleInputNotDisplayed();
        // 7. Verify that 'Next' button gets enabled:
        await publishingPublicationStep.waitForNextButtonEnabled();
    });

    beforeEach(() => studioUtils.navigateToContentStudioApp());
    afterEach(async () => {
        await studioUtils.doPressEscape();
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
    });
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
