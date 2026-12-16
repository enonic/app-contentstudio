/**
 * Created on 29.07.2025  updated on 13.07.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const DetailsWidgetContentSection = require('../../page_objects/details_panel/details.widget.content.section');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');
const SummaryPublicationStep = require('../../page_objects/publication-wizard/summary.publication.step');

describe("hidden.schedule.icon.spec:  tests for 'Scheduled publish' checkbox in Publication Wizard", function () {
    this.timeout(appConst.SUITE_TIMEOUT);

    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let TEST_FOLDER;
    const NEW_DISPLAY_NAME = appConst.generateRandomName('folder');
    let CHILD_FOLDER;

    it(`GIVEN ready to publishing folder is opened WHEN 'Publishing' step has been opened in the wizard THEN 'Scheduled publish' and 'Assign to' checkboxes should be displayed AND both should not be selected`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let summaryPublicationStep = new SummaryPublicationStep();
        let displayName = appConst.generateRandomName('folder');
        TEST_FOLDER = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddReadyFolderByApi(TEST_FOLDER);
        await studioUtils.selectAndOpenContentInWizard(TEST_FOLDER.displayName);
        // 1. Open Publication Wizard and go to the 'Publishing' step:
        await contentWizard.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        // 2. Verify that 'Scheduled publish' checkbox is displayed for the offline content:
        await publishingPublicationStep.waitForScheduledPublishCheckboxDisplayed();
        // 3. Verify that both checkboxes are not selected by default:
        let isScheduledPublishSelected = await publishingPublicationStep.isScheduledPublishCheckboxSelected();
        assert.equal(
            isScheduledPublishSelected,
            false,
            "'Scheduled publish' checkbox should not be selected by default",
        );
        let isAssignToSelected = await publishingPublicationStep.isAssignToCheckboxSelected();
        assert.equal(isAssignToSelected, false, "'Assign to' checkbox should not be selected by default");
        // 4. Go to the 'Summary' step and publish the folder:
        await publishingPublicationStep.clickOnNextButton();
        await summaryPublicationStep.waitForLoaded();
        await summaryPublicationStep.clickOnPublishNowButton();
        await summaryPublicationStep.waitForDialogClosed();
    });

    it(`WHEN the language has been updated for the 'published' folder THEN 'Mark as ready' button gets visible in the wizard toolbar`, async () => {
        let contentWizard = new ContentWizard();
        let contentSection = new DetailsWidgetContentSection();
        // 1. Open the published folder:
        await studioUtils.selectAndOpenContentInWizard(TEST_FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Select a language
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        await editSettingsDialog.filterOptionsAndSelectLanguage(appConst.LANGUAGES.EN);
        await editSettingsDialog.clickOnApplyButton();
        await contentWizard.waitForNotificationMessage();
        // 3. Verify that Mark as ready button is default action now:
        await contentWizard.waitForMarkAsReadyButtonVisible();
        let statusActual = await contentSection.getStatusText();
        assert.equal(
            statusActual,
            appConst.CONTENT_STATUS.ONLINE_MODIFIED,
            'Online Modified status should be displayed for the content',
        );
        let workflow = await contentSection.getWorkflowOrValidityStatus();
        assert.equal(
            workflow,
            appConst.WORKFLOW_STATE.WORK_IN_PROGRESS,
            'In progress workflow icon should be displayed for the content',
        );
    });

    // https://github.com/enonic/app-contentstudio/issues/8938
    // When all of the items in Publication Wizard are currently online (that is either Published or Modified or Scheduled), then 'Scheduled publish' checkbox should be hidden
    it(`GIVEN the published folder has been modified WHEN 'Publishing' step has been opened in the wizard THEN 'Scheduled publish' checkbox should not be displayed`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let contentWizard = new ContentWizard();
        // 1. Open the published folder:
        await studioUtils.selectAndOpenContentInWizard(TEST_FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Update the display name:
        await contentWizard.clearDisplayNameInput();
        await contentWizard.typeDisplayName(NEW_DISPLAY_NAME);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 3. Click on 'Mark as Ready' button:
        await contentWizard.clickOnMarkAsReadyButton();
        // 4. Go to the 'Publishing' step:
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        // 5. Verify that 'Description' input is displayed for the online content:
        await publishingPublicationStep.waitForCommentInputDisplayed();
        // 6. Verify that 'Scheduled publish' checkbox is not displayed for the online content:
        await publishingPublicationStep.waitForScheduledPublishCheckboxNotDisplayed();
    });

    it(`Precondition: Ready to publish child folder has been added`, async () => {
        let displayName = contentBuilder.generateRandomName('child');
        CHILD_FOLDER = contentBuilder.buildFolder(displayName);
        // 1. Select the parent folder and add a child folder:
        await studioUtils.findAndSelectItem(TEST_FOLDER.name);
        await studioUtils.doAddReadyFolder(CHILD_FOLDER);
    });

    it(`GIVEN the modified folder (has a new child folder) has been selected WHEN 'Publish Tree...' has been pressed THEN 'Scheduled publish' checkbox should be displayed in the 'Publishing' step`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the modified folder with 'ready for publishing' child folder:
        await studioUtils.findAndSelectItem(TEST_FOLDER.name);
        // 2. Expand the Publish-menu and click on 'Publish Tree...':
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        // 3. Go to the 'Publishing' step:
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        // 4. Verify that 'Scheduled publish' checkbox is displayed, the child folder is offline:
        await publishingPublicationStep.waitForScheduledPublishCheckboxDisplayed();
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
