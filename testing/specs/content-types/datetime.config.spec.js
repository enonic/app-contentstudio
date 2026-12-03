/**
 * Created on 29.03.2021. updated on 21.08.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const DateTimeForm = require('../../page_objects/wizardpanel/datetime.form.panel');
const TimeForm = require('../../page_objects/wizardpanel/time/time.form.panel');
const DateForm = require('../../page_objects/wizardpanel/date.form.panel');
const DateTimePickerPopup = require('../../page_objects/wizardpanel/time/date.time.picker.popup');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const VersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');

describe(`datetime.config.spec: tests for DateTime, Date and Time inputs - default value, saving, validation and the date picker popup`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const VALID_DATE_TIME1 = '2021-02-19 19:01';
    // DateTime inputs are minute-granular: 'YYYY-MM-DD hh:mm' without seconds or milliseconds
    const DATE_TIME_IN_MINUTES = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
    const NOT_VALID_DATE_TIME1 = '2015-42-28 19:01';
    const DATE_TIME_NAME_1 = contentBuilder.generateRandomName('datetime');
    const DATE_TIME_NAME_2 = contentBuilder.generateRandomName('datetime');
    const DATE_TIME_NAME_3 = contentBuilder.generateRandomName('datetime');
    const TIME_NAME_1 = contentBuilder.generateRandomName('time');
    const DATE_NAME = contentBuilder.generateRandomName('date');
    const DATE_NAME_1 = contentBuilder.generateRandomName('date');
    const INCORRECT_TIME = '191:01';
    const DATE_IN_DECEMBER = '1999-12-31';
    const DATE_IN_DECEMBER_2 = '1999-12-30';
    const INCORRECT_DAY_DATE = '2015-15-32';

    const IMPORTED_SITE_NAME = appConst.TEST_DATA.IMPORTED_SITE_NAME;

    // Verifies the bug - DateTime field should be truncated to minutes lib-admin-ui#4645
    it(`WHEN wizard for new DateTime(2:4) with 'now' default value has been opened THEN the current date and time truncated to minutes should be displayed in both inputs`, async () => {
        let dateTimeForm = new DateTimeForm();
        // 1. Open wizard for new dateTime 2:4 with configuration:
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_NOW_CONFIG);
        // 2. Get default values in both inputs:
        let values = await dateTimeForm.getDateTimes();
        await studioUtils.saveScreenshot('date_time_configured_now');
        let expectedDate = new Date().toISOString().substring(0, 10);
        // 3. Verify the values:
        assert.ok(values.length === 2, 'Two dateTime values should be present in the wizard page');
        assert.equal(values[0], values[1], 'Both values must be the same');
        assert.ok(values[0].includes(expectedDate), 'Expected date time should be displayed');
        // 4. Verify that seconds and milliseconds are not displayed in the both inputs:
        assert.ok(
            DATE_TIME_IN_MINUTES.test(values[0]),
            `DateTime should be truncated to minutes ('YYYY-MM-DD hh:mm') but was '${values[0]}' in the first input`,
        );
        assert.ok(
            DATE_TIME_IN_MINUTES.test(values[1]),
            `DateTime should be truncated to minutes ('YYYY-MM-DD hh:mm') but was '${values[1]}' in the second input`,
        );
    });

    it(`GIVEN wizard for new DateTime(1:1) is opened WHEN a name and valid dateTime have been typed AND 'Save' button has been clicked THEN validation message should not be displayed AND the content should be valid AND 'Mark as Ready' button should be displayed`, async () => {
        let dateTimeForm = new DateTimeForm();
        let contentWizard = new ContentWizard();
        // 1. Open wizard for new dateTime 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_1_1);
        // 2. Fill in the name input and click on Save button:
        await contentWizard.typeDisplayName(DATE_TIME_NAME_2);
        await dateTimeForm.typeDatetime(0, VALID_DATE_TIME1);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 3. Verify that the content is valid:
        await contentWizard.waitUntilInvalidIconDisappears();
        // 4. Verify the validation message is not displayed
        await dateTimeForm.waitForFormValidationRecordingNotDisplayed();
        // 5. Verify that default action is 'Mark as Ready' now
        await contentWizard.waitForMarkAsReadyButtonVisible();
    });

    it(`GIVEN new Date(1:1) content with a date has been saved WHEN the content has been reopened THEN the saved date should be displayed in the input AND the content should be valid`, async () => {
        let dateForm = new DateForm();
        let contentWizard = new ContentWizard();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Open wizard for new date 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_1_1);
        // 2. Save the date:
        await contentWizard.typeDisplayName(DATE_NAME);
        await studioUtils.saveScreenshot('date_content_to_save');
        await dateForm.typeDate(0, DATE_IN_DECEMBER);
        await studioUtils.saveScreenshot('date_content_to_save');
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        await studioUtils.saveScreenshot('date_content_saved');
        // 3. Reopen te content
        await studioUtils.doCloseWizardAndSwitchToGrid();
        // 4. Verify the saved date:
        await contentBrowsePanel.clickOnResetSelectionCheckbox();
        await studioUtils.findContentAndClickCheckBox(DATE_NAME);
        await contentBrowsePanel.clickOnEditButton();
        await studioUtils.doSwitchToNewWizard();
        let actualDAte = await dateForm.getValueInDateInput(0);
        assert.equal(actualDAte, DATE_IN_DECEMBER, 'Expected and actual dates should be equal');
        await contentWizard.waitUntilInvalidIconDisappears();
    });

    it(`GIVEN the date has been updated in existing Date(1:1) content WHEN the previous 'Edited' version has been restored THEN the original date should be displayed in the input`, async () => {
        let dateForm = new DateForm();
        let contentWizard = new ContentWizard();
        let versionsWidget = new VersionsWidget();
        // 1. existing Date(1:1) content is opened
        await studioUtils.selectAndOpenContentInWizard(DATE_NAME);
        // 2. Update the date:
        await dateForm.clearDateInput(0);
        await dateForm.typeDate(0, DATE_IN_DECEMBER_2);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        await studioUtils.saveScreenshot('date_updated');
        await contentWizard.openVersionsHistoryPanel();
        // 3. Revert the previous version:
        await versionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.EDITED, 1);
        await versionsWidget.clickOnRestoreButton();
        await contentWizard.waitForNotificationMessage();
        // 4. Verify the reverted date:
        let result = await dateForm.getValueInDateInput(0);
        assert.equal(result, DATE_IN_DECEMBER, 'The previous date should be displayed after reverting');
    });

    it(`GIVEN wizard for new Date(1:1) is opened WHEN incorrect date has been typed THEN 'Invalid value entered' message should be displayed AND the content should be invalid`, async () => {
        let dateForm = new DateForm();
        let contentWizard = new ContentWizard();
        // 1. Open wizard for new date 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_1_1);
        await contentWizard.typeDisplayName(DATE_NAME_1);
        // 2. Type a name and incorrect date:
        await dateForm.typeDate(0, INCORRECT_DAY_DATE);
        await contentWizard.waitUntilInvalidIconAppears();
        await studioUtils.saveScreenshot('date_content_incorrect_value');
        // 3. Verify the red border in the date input
        await dateForm.waitForOccurrenceValidationRecordingDisplayedAt(
            0,
            appConst.VALIDATION_MESSAGE.INVALID_VALUE_ENTERED,
        );
    });

    it("GIVEN DateTime(1:1) wizard is opened WHEN 'Open date picker' button has been clicked THEN the button gets expanded AND picker popup with timezone, current time and month should appear AND the popup gets closed after clicking on the button again", async () => {
        let dateTimeForm = new DateTimeForm();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open wizard for new dateTime 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_1_1);
        // 2. Verify the 'Open date picker' button: expected tooltip, the button is not expanded:
        let title = await dateTimeForm.getPickerTriggerAttribute('title');
        assert.equal(title, 'Open date picker', "Expected tooltip should be set for 'Open date picker' button");
        await dateTimeForm.waitForPickerTriggerExpanded(false);
        // 3. Click on 'Open date picker' button - the picker popup should be loaded and the button gets expanded:
        await dateTimeForm.showPicker();
        await dateTimePickerPopup.waitForLoaded();
        await dateTimeForm.waitForPickerTriggerExpanded(true);
        await studioUtils.saveScreenshot('date_time_picker');
        // 4. Verify that time zone is present in the popup:
        await dateTimePickerPopup.waitForTimeZoneDisplayed();
        let timezone = await dateTimePickerPopup.getTimezone();
        assert.ok(
            /^UTC[+-]\d{2}:\d{2}$/.test(timezone),
            `Timezone should be displayed as 'UTC(+|-)hh:mm' but was '${timezone}'`,
        );
        // 5. Verify that the time selectors are set to the current time (the input is empty):
        let time = await dateTimePickerPopup.getTime();
        assert.ok(/^\d{2}:\d{2}$/.test(time), `Time should be displayed as 'hh:mm' but was '${time}'`);
        let now = new Date();
        let [hours, minutes] = time.split(':').map(Number);
        let diffMinutes = Math.abs(hours * 60 + minutes - (now.getHours() * 60 + now.getMinutes()));
        assert.ok(
            Math.min(diffMinutes, 24 * 60 - diffMinutes) <= 5,
            `Time in the popup ('${time}') should be close to the current time`,
        );
        // 6. Verify that the calendar shows the current month and year:
        let month = await dateTimePickerPopup.getMonth();
        let expectedMonth = now.toLocaleString('en-US', { month: 'short' });
        assert.ok(
            month.toLowerCase().startsWith(expectedMonth.toLowerCase()),
            `Current month ('${expectedMonth}') should be displayed in the month selector but was '${month}'`,
        );
        let year = await dateTimePickerPopup.getYear();
        assert.equal(year, String(now.getFullYear()), 'Current year should be displayed in the year selector');
        // 7. Verify that 'OK' button is disabled while no date is selected:
        await dateTimePickerPopup.waitForOkButtonDisabled();
        // 8. Click on the current day in the calendar and verify that 'OK' button gets enabled:
        await dateTimePickerPopup.clickOnDayInCalendar(now.getDate());
        await dateTimePickerPopup.waitForOkButtonEnabled();
        // 9. Click on 'Open date picker' button again - the popup should be closed and the button gets collapsed:
        await dateTimeForm.showPicker();
        await dateTimePickerPopup.waitForClosed();
        await dateTimeForm.waitForPickerTriggerExpanded(false);
    });

    it("GIVEN picker popup is opened in DateTime(1:1) wizard AND a day has been selected in the calendar WHEN 'Esc' key has been pressed THEN the popup should be closed AND the dateTime input should remain empty", async () => {
        let dateTimeForm = new DateTimeForm();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Open wizard for new dateTime 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_1_1);
        // 2. Click on 'Open date picker' button - the picker popup should be loaded:
        await dateTimeForm.showPicker();
        await dateTimePickerPopup.waitForLoaded();
        await dateTimeForm.waitForPickerTriggerExpanded(true);
        // 3. Click on the current day in the calendar, the selection is not applied until 'OK' is clicked:
        await dateTimePickerPopup.clickOnDayInCalendar(new Date().getDate());
        await dateTimePickerPopup.waitForOkButtonEnabled();
        // 4. Press 'Esc' key:
        await dateTimeForm.pressEscKey();
        await studioUtils.saveScreenshot('date_time_picker_closed_esc');
        // 5. Verify that the popup is closed and the button gets collapsed:
        await dateTimePickerPopup.waitForClosed();
        await dateTimeForm.waitForPickerTriggerExpanded(false);
        // 6. Verify that the selected day was not applied - the input remains empty:
        let values = await dateTimeForm.getDateTimes();
        assert.equal(values[0], '', "The dateTime input should remain empty after closing the popup with 'Esc'");
    });

    it(`GIVEN wizard for new DateTime(1:1) is opened WHEN the content has been saved with the empty required input THEN 'This field is required' message should be displayed AND the content should be invalid`, async () => {
        let dateTimeForm = new DateTimeForm();
        let contentWizard = new ContentWizard();
        await contentWizard.pause(1000);
        // 1. Open wizard for new dateTime 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_1_1);
        // 2. Fill in the name input and click on Save button:
        await contentWizard.typeDisplayName(DATE_TIME_NAME_1);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 3. Verify the message 'This field is required'
        let actualMessage = await dateTimeForm.getFormValidationRecording();
        assert.equal(
            actualMessage,
            appConst.VALIDATION_MESSAGE.THIS_FIELD_IS_REQUIRED,
            'expected validation recording should appear',
        );
        //4. Verify that the content is invalid:
        let isInValid = await contentWizard.isContentInvalid();
        assert.ok(isInValid, 'The content should be invalid, because the input is required');
    });

    it(`GIVEN wizard for new DateTime(1:1) is opened WHEN incorrect dateTime has been typed THEN 'Invalid value entered' message should be displayed AND the content should be invalid`, async () => {
        let dateTimeForm = new DateTimeForm();
        let contentWizard = new ContentWizard();
        // 1. Open wizard for new dateTime 1:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.DATE_TIME_1_1);
        // 2. Fill in the name input and click on Save button:
        await contentWizard.typeDisplayName(DATE_TIME_NAME_3);
        await dateTimeForm.typeDatetime(0, NOT_VALID_DATE_TIME1);
        // 3. Verify the validation message
        await dateTimeForm.waitForOccurrenceValidationRecordingDisplayedAt(
            0,
            appConst.VALIDATION_MESSAGE.INVALID_VALUE_ENTERED,
        );
        // 4. Verify that the content is invalid:
        await contentWizard.waitUntilInvalidIconAppears();
    });

    it(`GIVEN wizard for new Time(0:1) is opened WHEN incorrect time has been typed in the optional input THEN 'Invalid value entered' message should be displayed AND 'Mark as Ready' button should remain displayed`, async () => {
        let timeForm = new TimeForm();
        let contentWizard = new ContentWizard();
        // 1. Open wizard for new not required Time 0:1
        await studioUtils.selectSiteAndOpenNewWizard(IMPORTED_SITE_NAME, appConst.contentTypes.TIME_0_1);
        // 2. FInsert incorrect time:
        await contentWizard.typeDisplayName(TIME_NAME_1);
        await timeForm.typeTime(0, INCORRECT_TIME);
        // 3. Verify the expected validation message appears:
        await timeForm.waitForOccurrenceValidationRecordingDisplayedAt(
            0,
            appConst.VALIDATION_MESSAGE.INVALID_VALUE_ENTERED,
        );
        // 4. Verify that the content is invalid:
        await contentWizard.waitForMarkAsReadyButtonVisible();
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
