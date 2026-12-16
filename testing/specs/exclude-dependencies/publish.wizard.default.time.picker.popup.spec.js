/**
 * Created on 04.04.2024. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');
const DateTimePickerPopup = require('../../page_objects/wizardpanel/time/date.time.picker.popup');

describe('publish.wizard.dialog.time.picker.popup.spec - tests for configured time in Picker Popup', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER;
    const CONFIGURED_TIME_IN_POPUP = '16:00';

    it(`Precondition: ready for publishing folder should be added`, async () => {
        let displayName = contentBuilder.generateRandomName('folder');
        FOLDER = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddReadyFolderByApi(FOLDER);
    });

    it(`WHEN DatePicker popup has been opened THEN config time in the 'Online From datetime picker will be set to the value of the config property('16:00')`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let dateTimePickerPopup = new DateTimePickerPopup();
        // 1. Select existing 'ready' folder and open Publication Wizard
        await studioUtils.findAndSelectItem(FOLDER.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 2. Go to the 'Publishing' step and select 'Scheduled publish' checkbox:
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        // 3. Open 'Online from' picker popup:
        await publishingPublicationStep.showOnlineFromPickerPopup();
        await studioUtils.saveScreenshot('configured_date_time_picker_popup');
        // 4. Verify the time from the popup:
        let actualTime = await dateTimePickerPopup.getTimeInOnlineFrom();
        assert.equal(
            actualTime,
            CONFIGURED_TIME_IN_POPUP,
            'The configured time (16:00) should be displayed in the online from Picker Popup',
        );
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
