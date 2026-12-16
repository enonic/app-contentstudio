/**
 * Created on 05.08.2019. updated on 16.12.2026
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

describe('refresh.publish.dialog.spec - opens Publication Wizard, checks the workflow status and the schedule inputs', function () {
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

    it(`GIVEN 'Ready for publishing' folder is selected AND Publication Wizard has been opened WHEN a language has been selected for the folder THEN 'In progress' should be displayed for the folder in the wizard`, async () => {
        let contentWizard = new ContentWizard();
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let folderName = contentBuilder.generateRandomName('folder');
        FOLDER = contentBuilder.buildFolder(folderName);
        // 1. New folder has been added:(status of this folder is Ready for publishing)
        await studioUtils.doAddReadyFolder(FOLDER);
        await studioUtils.findAndSelectItem(FOLDER.displayName);
        // 2. 'Publish' button should  be  the default option in the menu, so click on it:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 3. click on the folder-name in the modal dialog then switch to the wizard-tab:
        await itemsPublicationStep.clickOnMainItemAndSwitchToWizard(FOLDER.displayName);
        // 4. Select a language in the wizard. The folder gets 'Work in Progress'
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        await editSettingsDialog.filterOptionsAndSelectLanguage(appConst.LANGUAGES.EN);
        await editSettingsDialog.clickOnApplyButton();
        await contentWizard.waitForNotificationMessage();
        await contentWizard.waitForSaveButtonDisabled();
        await contentWizard.pause(1000);
        // 5. close the wizard
        await studioUtils.doCloseWizardAndSwitchToGrid();
        // 6. Switch to the Browse Panel  - Publication Wizard is still opened, the folder gets 'In progress':
        await itemsPublicationStep.waitForMarkAsReadyButtonDisplayed();
        let readiness = await itemsPublicationStep.getItemReadiness(FOLDER.displayName);
        assert.equal(readiness, 'In progress', "'In progress' should be displayed for the folder in the modal dialog");
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 7. Click on 'Mark as ready', 'Publish now' button gets visible:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 8. 'Scheduled publish' checkbox should be displayed in the 'Publishing' step:
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await publishingPublicationStep.waitForScheduledPublishCheckboxDisplayed();
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN 'Expires' in past has been inserted THEN expected validation message should appear`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Type the date in the past in 'Expires' input:
        await publishingPublicationStep.typeInExpires(DATE_TIME_IN_PAST);
        // 3. Verify the validation message:
        let actualMsg = await publishingPublicationStep.getExpiresValidationMessage();
        assert.strictEqual(
            actualMsg,
            appConst.VALIDATION_MESSAGE.SCHEDULE_FORM_ONLINE_PAST,
            'Expected validation message should appear',
        );
    });

    it(`WHEN click on a day in 'Next month' (set the date in the future) icon in 'Expires' THEN validation message should not be displayed in the modal dialog`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Expires' date time picker popup:
        await publishingPublicationStep.showExpiresPickerPopup();
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_next_1');
        // 3. Select a day in the next month:
        await dateTimePickerPopup.clickOnNextMonthButton();
        await dateTimePickerPopup.clickOnDayInCalendar(10);
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_next_2');
        await dateTimePickerPopup.clickOnOkButton();
        // 4. 'Expires' is in the future, so validation message should not be displayed:
        await publishingPublicationStep.waitForExpiresValidationMessageNotDisplayed();
    });

    it(`WHEN click on a day 'Prev month' icon in 'Expires'(set time in the past) THEN validation message should be displayed in the modal dialog`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Expires' date time picker popup:
        await publishingPublicationStep.showExpiresPickerPopup();
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_prev_1');
        // 3. Select a day in the previous month:
        await dateTimePickerPopup.clickOnPrevMonthButton();
        await dateTimePickerPopup.clickOnDayInCalendar(10);
        await studioUtils.saveScreenshot('schedule_picker_popup_expires_prev_2');
        await dateTimePickerPopup.clickOnOkButton();
        // 4. 'Expires' is in the past, so validation message should  be displayed:
        let message = await publishingPublicationStep.getExpiresValidationMessage();
        assert.equal(
            message,
            appConst.VALIDATION_MESSAGE.SCHEDULE_FORM_ONLINE_PAST,
            'Expected message - Online to cannot be in the past',
        );
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN DatePicker popup has been opened THEN 'Online from' time is set to the configured value '16:00'`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Open 'Online from' picker popup:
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
        // 2. Verify that 'Next' button is disabled, the date and the description are empty:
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

    it(`GIVEN 'Scheduled publish' checkbox is selected WHEN the checkbox has been unselected THEN date time inputs gets hidden`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        // 1. Open the 'Publishing' step and select 'Scheduled publish' checkbox:
        await openPublishingStepAndSelectSchedule();
        // 2. Unselect 'Scheduled publish' checkbox:
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        // 3. Date time inputs should not be visible:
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
