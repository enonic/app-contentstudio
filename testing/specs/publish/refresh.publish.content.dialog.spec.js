/**
 * Created on 05.08.2019. updated on 22.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');
const SummaryPublicationStep = require('../../page_objects/publication-wizard/summary.publication.step');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const DateTimePickerPopup = require('../../page_objects/wizardpanel/time/date.time.picker.popup');

describe('refresh.publish.content.dialog.spec - tests for refreshing of the workflow status and for the schedule inputs in Publication Wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER;
    const DEFAULT_TIME_POPUP = '16:00';
    const DATE_TIME_IN_PAST = '2022-01-10 00:00';
    const DATE_TIME_IN_FUTURE = '2029-09-10 00:00';

    // Selects the folder, opens Publication Wizard, goes to the 'Publishing' step and selects 'Scheduled publish':
    async function openPublishingStepAndSelectSchedule() {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.findAndSelectItem(FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await publishingPublicationStep.waitForScheduleInputsDisplayed();
    }

    it(`GIVEN 'Ready for publishing' folder is selected AND Publication Wizard has been opened WHEN the folder has been modified in the content wizard THEN 'In progress' should be displayed for the folder AND 'Publish now' button gets enabled again after clicking on 'Mark as ready'`, async () => {
        let contentWizard = new ContentWizard();
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let folderName = contentBuilder.generateRandomName('folder');
        FOLDER = contentBuilder.buildFolder(folderName);
        // 1. Add new 'Ready for publishing' folder and select it in the grid:
        await studioUtils.doAddReadyFolder(FOLDER);
        await studioUtils.findAndSelectItem(FOLDER.displayName);
        // 2. 'Publish' is the default action in the toolbar, click on it and verify that 'Publish now' button is enabled:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 3. Click on the folder in Publication Wizard and switch to the content wizard tab:
        await itemsPublicationStep.clickOnMainItemAndSwitchToWizard(FOLDER.displayName);
        // 4. Select a language in the content wizard, the folder gets 'Work in progress':
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        await editSettingsDialog.filterOptionsAndSelectLanguage(appConst.LANGUAGES.EN);
        await editSettingsDialog.clickOnApplyButton();
        await contentWizard.waitForNotificationMessage();
        await contentWizard.waitForSaveButtonDisabled();
        await contentWizard.pause(1000);
        // 5. Close the content wizard:
        await studioUtils.doCloseWizardAndSwitchToGrid();
        // 6. Publication Wizard is still opened in the browse panel, the folder gets 'In progress', 'Publish now' is not displayed:
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        let readiness = await itemsPublicationStep.getItemReadiness(FOLDER.displayName);
        assert.equal(
            readiness,
            'In progress',
            "'In progress' should be displayed for the folder in Publication Wizard",
        );
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 7. Click on 'Mark as ready', 'Publish now' button gets visible and enabled:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 8. 'Scheduled publish' checkbox should be displayed in the 'Publishing' step:
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await publishingPublicationStep.waitForScheduledPublishCheckboxDisplayed();
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN a date in the past has been typed in 'Expires' THEN 'Expires cannot be in the past' message should be displayed`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Type a date in the past in 'Expires' input:
        await publishingPublicationStep.typeInExpires(DATE_TIME_IN_PAST);
        // 3. Verify the validation message:
        let actualMsg = await publishingPublicationStep.getExpiresValidationMessage();
        assert.strictEqual(
            actualMsg,
            appConst.VALIDATION_MESSAGE.EXPIRES_CANNOT_BE_IN_THE_PAST,
            'Expected validation message should appear',
        );
    });

    it(`GIVEN date picker popup for 'Expires' is opened WHEN a day in the next month has been selected THEN validation message should not be displayed`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Expires' date time picker popup:
        await publishingPublicationStep.showExpiresPickerPopup();
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_next_1');
        // 3. Select a day in the next month and click on 'OK' button:
        await dateTimePickerPopup.clickOnNextMonthButton();
        await dateTimePickerPopup.clickOnDayInCalendar(10);
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_next_2');
        await dateTimePickerPopup.clickOnOkButton();
        // 4. 'Expires' is in the future, verify that validation message is not displayed:
        await publishingPublicationStep.waitForExpiresValidationMessageNotDisplayed();
    });

    it(`GIVEN date picker popup for 'Expires' is opened WHEN a day in the previous month has been selected THEN 'Expires cannot be in the past' message should be displayed`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Expires' date time picker popup:
        await publishingPublicationStep.showExpiresPickerPopup();
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_prev_1');
        // 3. Select a day in the previous month and click on 'OK' button:
        await dateTimePickerPopup.clickOnPrevMonthButton();
        await dateTimePickerPopup.clickOnDayInCalendar(10);
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_prev_2');
        await dateTimePickerPopup.clickOnOkButton();
        // 4. 'Expires' is in the past, verify the validation message:
        let message = await publishingPublicationStep.getExpiresValidationMessage();
        assert.equal(
            message,
            appConst.VALIDATION_MESSAGE.EXPIRES_CANNOT_BE_IN_THE_PAST,
            'Expected message - Expires cannot be in the past',
        );
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN date picker popup for 'Online from' has been opened AND 'OK' button has been pressed THEN the configured time '16:00' should be set in 'Online from' input`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Online from' picker popup and click on 'OK' button, a day is not selected:
        await publishingPublicationStep.showOnlineFromPickerPopup();
        await dateTimePickerPopup.clickOnOkButton();
        // 3. Verify the time, publishingWizard.defaultPublishFromTime=16:00 in the config:
        let actualTime = await publishingPublicationStep.getValueInOnlineFrom();
        assert.ok(
            actualTime.includes(DEFAULT_TIME_POPUP),
            "The configured time should be displayed in 'Online from' input",
        );
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN 'Online from' and 'Description' have been filled in THEN 'Schedule publish' button should be enabled in the 'Summary' step`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let summaryPublicationStep = new SummaryPublicationStep();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Verify that 'Next' button is disabled, because the dates and the description are empty:
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 3. Fill in 'Online from' and the required 'Description':
        await publishingPublicationStep.typeInOnlineFrom(DATE_TIME_IN_FUTURE);
        await publishingPublicationStep.typeTextInCommentInput('scheduled folder');
        // 4. Go to the 'Summary' step:
        await publishingPublicationStep.clickOnNextButton();
        await summaryPublicationStep.waitForLoaded();
        // 5. Verify that 'Schedule publish' button is enabled:
        await summaryPublicationStep.waitForSchedulePublishButtonEnabled();
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN the checkbox has been unselected THEN 'Online from' and 'Expires' inputs should be hidden`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Unselect 'Scheduled publish' checkbox:
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        // 3. Verify that 'Online from' and 'Expires' inputs are not displayed:
        await publishingPublicationStep.waitForScheduleInputsNotDisplayed();
        // 4. 'Scheduled publish' checkbox remains visible and it is not selected:
        let isSelected = await publishingPublicationStep.isScheduledPublishCheckboxSelected();
        assert.equal(isSelected, false, "'Scheduled publish' checkbox should not be selected");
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
