/**
 * Created on 22.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../../libs/WebDriverHelper');
const appConst = require('../../../libs/app_const');
const studioUtils = require('../../../libs/studio.utils.js');
const contentBuilder = require('../../../libs/content.builder');
const ContentBrowsePanel = require('../../../page_objects/browsepanel/content.browse.panel');
const ItemsPublicationStep = require('../../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../../page_objects/publication-wizard/publishing.publication.step');
const SummaryPublicationStep = require('../../../page_objects/publication-wizard/summary.publication.step');

describe("summary.publication.step.spec: tests for '3. Summary' step in Publication Wizard", function () {
    this.timeout(appConst.SUITE_TIMEOUT);

    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const PASSWORD = appConst.PASSWORD.MEDIUM;
    const ONLINE_FROM = '2099-01-01 12:00';
    const EXPIRES = '2099-02-01 12:00';
    const REQUEST_TITLE = 'test issue';
    const COMMENT = 'test comment';
    let TEST_FOLDER;
    let ASSIGNEE;

    // Selects the folder, opens Publication Wizard, fills in all fields in the 'Publishing' step and goes to the 'Summary' step:
    async function fillAllFieldsAndOpenSummaryStep() {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let summaryPublicationStep = new SummaryPublicationStep();
        // Select the folder, open Publication Wizard and go to the 'Publishing' step:
        await studioUtils.findAndSelectItem(TEST_FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        // Select 'Scheduled publish' checkbox, fill in 'Online from' and 'Expires':
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await publishingPublicationStep.typeInOnlineFrom(ONLINE_FROM);
        await publishingPublicationStep.typeInExpires(EXPIRES);
        // Select 'Assign to' checkbox and select the user:
        await publishingPublicationStep.clickOnAssignToCheckbox();
        await publishingPublicationStep.selectUserInAssignees(ASSIGNEE.displayName);
        // Fill in 'Title' and 'Comment':
        await publishingPublicationStep.typeTextInTitleInput(REQUEST_TITLE);
        await publishingPublicationStep.typeTextInCommentInput(COMMENT);
        await studioUtils.saveScreenshot('publication_wizard_publishing_step_all_fields');
        // Go to the 'Summary' step:
        await publishingPublicationStep.clickOnNextButton();
        await summaryPublicationStep.waitForLoaded();
    }

    it(`Precondition: 'Ready for publishing' folder and the assignee should be created via API`, async () => {
        await studioUtils.navigateToContentStudioApp();
        // 1. Create 'Ready for publishing' folder:
        TEST_FOLDER = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.doAddReadyFolderByApi(TEST_FOLDER);
        // 2. Create the assignee, the user should be able to publish in the 'Default' project:
        let assigneeName = contentBuilder.generateRandomName('assignee');
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE, appConst.SYSTEM_ROLES.CM_ADMIN];
        ASSIGNEE = contentBuilder.buildUser(assigneeName, PASSWORD, contentBuilder.generateEmail(assigneeName), roles);
        await studioUtils.createSystemUserViaApi(ASSIGNEE);
    });

    it(`GIVEN all fields are filled in 'Publishing' step(schedule, assignee, title and comment) WHEN 'Summary' step has been opened THEN all the entered data should be displayed AND only 'Previous' and 'Request publishing' buttons should be available`, async () => {
        let summaryPublicationStep = new SummaryPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Fill in all fields in the 'Publishing' step and go to the 'Summary' step:
        await fillAllFieldsAndOpenSummaryStep();
        await studioUtils.saveScreenshot('publication_wizard_summary_step_request');
        // 2. Verify the title of the publish request:
        let title = await summaryPublicationStep.getPublicationTitle();
        assert.equal(title, REQUEST_TITLE, 'Expected title of the request should be displayed');
        // 3. Verify the dates, they are only suggested in a publish request:
        let onlineFrom = await summaryPublicationStep.getOnlineFrom();
        assert.equal(onlineFrom, `${ONLINE_FROM} · suggested`, "Expected date should be displayed in 'Online from'");
        let expires = await summaryPublicationStep.getExpires();
        assert.equal(expires, `${EXPIRES} · suggested`, "Expected date should be displayed in 'Expires'");
        // 4. Verify the assignee and the comment:
        let assignees = await summaryPublicationStep.getAssignees();
        assert.equal(assignees, ASSIGNEE.displayName, "Expected user should be displayed in 'Assign to'");
        let comment = await summaryPublicationStep.getComment();
        assert.equal(comment, COMMENT, 'Expected comment should be displayed');
        // 5. Verify 'Checks' and 'Publishing' entries:
        let checksText = await summaryPublicationStep.getChecksText();
        assert.equal(checksText, '1 of 1 item ready', "Expected text should be displayed in 'Checks'");
        let checksStatus = await summaryPublicationStep.getChecksStatus();
        assert.equal(checksStatus, 'ready', "'Ready' icon should be displayed in 'Checks'");
        let publishingStatus = await summaryPublicationStep.getPublishingStatus();
        assert.equal(publishingStatus, 'Will be requested', "Expected status should be displayed in 'Publishing'");
        // 6. Verify that 'Previous' and 'Request publishing' buttons are enabled:
        await summaryPublicationStep.waitForPreviousButtonEnabled();
        await summaryPublicationStep.waitForRequestPublishingButtonEnabled();
        // 7. Verify that 'Next', 'Publish now' and 'Schedule publish' buttons are not displayed:
        await summaryPublicationStep.waitForNextButtonNotDisplayed();
        await summaryPublicationStep.waitForPublishNowButtonNotDisplayed();
        await summaryPublicationStep.waitForSchedulePublishButtonNotDisplayed();
    });

    it(`GIVEN 'Summary' step of a publish request is opened WHEN 'Previous' button has been pressed AND 'Assign to' checkbox has been unselected THEN 'Schedule publish' button should be displayed in the 'Summary' step instead of 'Request publishing'`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let summaryPublicationStep = new SummaryPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Fill in all fields in the 'Publishing' step and go to the 'Summary' step:
        await fillAllFieldsAndOpenSummaryStep();
        await summaryPublicationStep.waitForRequestPublishingButtonEnabled();
        // 2. Click on 'Previous' button, go back to the 'Publishing' step:
        await summaryPublicationStep.clickOnPreviousButton();
        await publishingPublicationStep.waitForLoaded();
        // 3. Unselect 'Assign to' checkbox, the assignee selector and 'Title' get hidden:
        await publishingPublicationStep.clickOnAssignToCheckbox();
        let isSelected = await publishingPublicationStep.isAssignToCheckboxSelected();
        assert.equal(isSelected, false, "'Assign to' checkbox should not be selected");
        await publishingPublicationStep.waitForAssigneesInputNotDisplayed();
        await publishingPublicationStep.waitForTitleInputNotDisplayed();
        // 4. Click on 'Next' button, go to the 'Summary' step again:
        await publishingPublicationStep.clickOnNextButton();
        await summaryPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publication_wizard_summary_step_schedule');
        // 5. Verify that 'Schedule publish' button is enabled, 'Request publishing' and 'Publish now' are not displayed:
        await summaryPublicationStep.waitForSchedulePublishButtonEnabled();
        await summaryPublicationStep.waitForRequestPublishingButtonNotDisplayed();
        await summaryPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 6. Verify that the title of the request and the assignee are not displayed:
        let title = await summaryPublicationStep.getPublicationTitle();
        assert.equal(title, 'New publication', 'Default title should be displayed');
        await summaryPublicationStep.waitForAssigneesNotDisplayed();
        // 7. Verify that the dates and the description are kept, the dates are not 'suggested' now:
        let onlineFrom = await summaryPublicationStep.getOnlineFrom();
        assert.equal(onlineFrom, ONLINE_FROM, "Expected date should be displayed in 'Online from'");
        let expires = await summaryPublicationStep.getExpires();
        assert.equal(expires, EXPIRES, "Expected date should be displayed in 'Expires'");
        let description = await summaryPublicationStep.getComment();
        assert.equal(description, COMMENT, 'Expected description should be displayed');
        // 8. Verify 'Checks' and 'Publishing' entries:
        let checksText = await summaryPublicationStep.getChecksText();
        assert.equal(checksText, '1 of 1 item ready', "Expected text should be displayed in 'Checks'");
        let publishingStatus = await summaryPublicationStep.getPublishingStatus();
        assert.equal(publishingStatus, 'Schedule', "Expected status should be displayed in 'Publishing'");
    });

    afterEach(() => studioUtils.doCloseAllWindowTabsAndNavigateToHome());
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
