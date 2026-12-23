/**
 * Created on 18.02.2022. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');
const SummaryPublicationStep = require('../../page_objects/publication-wizard/summary.publication.step');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ContentUnpublishDialog = require('../../page_objects/content.unpublish.dialog');
const ContentItemPreviewPanel = require('../../page_objects/browsepanel/contentItem.preview.panel');
const PageInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/page.inspection.panel');

describe('Tests for dependent items in Unpublish dialog (for scheduled content)', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const DATE_TIME_IN_FUTURE = '2029-09-10 00:00';
    let SITE;

    // Scheduled content incorrectly shows "Published" status in preview toolbar #11051
    it(`WHEN existing site(include child items) has been scheduled THEN PUBLISHING SCHEDULED status should be displayed in the grid`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        let summaryPublicationStep = new SummaryPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.APP_CONTENT_TYPES]);
        await studioUtils.doAddReadySite(SITE);
        // 1. Select the site:
        await studioUtils.findAndSelectItem(SITE.displayName);
        // 2. Open Publish Tree dialog
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // 3. Go to the 'Publishing' step, select 'Scheduled publish' and fill in 'Online from' and the required 'Description':
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await publishingPublicationStep.typeInOnlineFrom(DATE_TIME_IN_FUTURE);
        await publishingPublicationStep.typeTextInCommentInput('scheduled site');
        await studioUtils.saveScreenshot('scheduled_site_publish_dialog');
        // 4. Go to the 'Summary' step and press 'Schedule publish' button:
        await publishingPublicationStep.clickOnNextButton();
        await summaryPublicationStep.waitForLoaded();
        await summaryPublicationStep.clickOnSchedulePublishButton();
        let actualMessage = await contentWizard.waitForNotificationMessage();
        assert.equal(
            actualMessage,
            appConst.NOTIFICATION_MESSAGES.TWO_ITEMS_SCHEDULED,
            '2 items have been scheduled. -  notification message should appear',
        );
        await summaryPublicationStep.waitForDialogClosed();
        await studioUtils.saveScreenshot('scheduled_site_status');
        // 5. Verify that status is 'Scheduled' in Browse Panel:
        let actualStatus = await contentBrowsePanel.getContentStatus(SITE.displayName);
        assert.equal(
            actualStatus,
            appConst.CONTENT_STATUS.SCHEDULED,
            'Scheduled status should be displayed in the grid',
        );
        let contentItemPreviewPanel = new ContentItemPreviewPanel();
        // Verifies the bug  #11051
        // 6. 'Scheduled' status should be displayed in the 'Preview Item toolbar':
        await contentItemPreviewPanel.pause(300);
        let status = await contentItemPreviewPanel.getLabelInOpenVersionsHistoryButton();
        assert.equal(status, appConst.CONTENT_STATUS.SCHEDULED, 'Scheduled status should be the Open Versions button');
    });

    // Verify issue: Unpublish Item dialog - dependent items are not displayed when content with children are scheduled #4185
    // https://github.com/enonic/app-contentstudio/issues/4185
    // https://github.com/enonic/app-contentstudio/issues/11052
    it(`GIVEN existing scheduled site is selected WHEN Unpublish menu item has been clicked THEN 'Show dependent items' link should be displayed in the modal dialog`, async () => {
        let contentUnpublishDialog = new ContentUnpublishDialog();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Select the site:
        await studioUtils.findAndSelectItem(SITE.displayName);
        // 2. Click on Unpublish default action in the toolbar:
        await contentBrowsePanel.clickOnUnpublishButton();
        await studioUtils.saveScreenshot('scheduled_site_unpublish_dialog');
        // 3. Verify that 'Dependencies block' is displayed in the modal dialog
        await contentUnpublishDialog.waitForDependantsBlockDisplayed();
        let actualStatus = await contentUnpublishDialog.getMainItemStatus(SITE.displayName);
        // 4. Verify the number of dependent items
        let dependantItems = await contentUnpublishDialog.getDependentItemsPath();
        assert.ok(dependantItems.length === 1, 'One dependent item should be displayed in the dialog');
        // 5. Verify that 'Publishing Scheduled' status is displayed in the modal dialog:
        assert.equal(
            actualStatus,
            appConst.CONTENT_STATUS.SCHEDULED,
            'Scheduled status should be displayed in the dialog',
        );
        let actualNumber = await contentUnpublishDialog.getNumberInUnpublishButton();
        assert.equal(actualNumber, '2', '2 items will be unpublished');
    });

    // verified https://github.com/enonic/app-contentstudio/issues/11052
    // TODO https://github.com/enonic/app-contentstudio/issues/11229
    it.skip(`GIVEN existing scheduled site has been modified WHEN 'Publish' menu has been has been clicked AND the site has been marked as ready THEN 'Publish now' button should be displayed in Publication Wizard`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select and open the site:
        await studioUtils.selectAndOpenContentInWizard(SITE.displayName);
        // 2. Update the site - select the 'main region' controller:
        let contextWindow = await contentWizard.openContextWindow();
        // Select the Page in widget dropdown
        await contextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
        let pageInspectionPanel = new PageInspectionPanel();
        await pageInspectionPanel.selectPageTemplateOrController(appConst.CONTROLLER_NAME.MAIN_REGION);
        // 3. Click on 'Publish' menu item
        // verified  https://github.com/enonic/app-contentstudio/issues/11052
        await contentWizard.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH);
        await itemsPublicationStep.waitForLoaded();
        // 4. Verify that 'Publish now' button is not displayed, the site is 'Work in progress': bug #11229
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 5. Click on Mark as Ready button in the modal dialog:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await contentWizard.waitForNotificationMessage();
        await studioUtils.saveScreenshot('scheduled_site_marked_as_ready');
        // 6. Verify that 'Scheduled, Modified' status is displayed in the modal dialog:
        let actualStatus = await itemsPublicationStep.getContentStatus(SITE.displayName);
        // 7. Verify that 'Publish now' button gets enabled:
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        assert.strictEqual(
            actualStatus,
            appConst.CONTENT_STATUS.SCHEDULED_MODIFIED,
            'Scheduled, Modified status should be displayed in the dialog',
        );
        // 8. Click on 'Publish now' button in the modal dialog:
        await itemsPublicationStep.clickOnPublishNowButton();
        // 9. Verify that Item published - notification message appears:
        let actualMessages = await contentWizard.waitForNotificationMessages();
        let expectedMessage = appConst.itemPublishedNotificationMessage(SITE.displayName);
        await contentWizard.waitForExpectedNotificationMessage(expectedMessage);
        assert.ok(actualMessages.includes(expectedMessage), 'Item published - notification message should appear');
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
