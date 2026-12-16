/**
 * Created on 09.03.2023. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('publish.dialog.dependant.items.spec: tests for dependant items', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let SITE;
    let TEMPLATE;
    const SUPPORT = 'Folder';
    const CONTROLLER_NAME = 'Page';

    it(`Preconditions: new site should be created`, async () => {
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.APP_CONTENT_TYPES]);
        await studioUtils.doAddSite(SITE);
    });

    it(`Precondition: new template(supports article) should be added`, async () => {
        let templateName = contentBuilder.generateRandomName('template');
        TEMPLATE = contentBuilder.buildPageTemplate(templateName, SUPPORT, CONTROLLER_NAME);
        await studioUtils.doAddPageTemplate(SITE.displayName, TEMPLATE);
    });

    // verifies https://github.com/enonic/app-contentstudio/issues/5989
    //  Exclude items in progress must be hidden if all dependant items are required
    it(`GIVEN work in progress template is selected WHEN Publish Wizard has been opened THEN 'Exclude items in progress' button should not be visible`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the 'work in progress' template:
        await studioUtils.findAndSelectItem(TEMPLATE.displayName);
        // 2. Open Publish Wizard dialog:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('publish_wizard_exclude_in_progress_hidden');
        // 3. Verify that 'Exclude items in progress' is hidden because both items are required:
        await itemsPublicationStep.waitForExcludeItemsInProgressButtonNotDisplayed();
        // 4. 'Publish now' button should not be displayed:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 5. Verify items in dependant items block:
        let items = await itemsPublicationStep.dependantsControls.getDisplayNameInDependentItems();
        assert.equal(items.length, 2, 'Two dependant items should be displayed');
        let expectedItem = '/' + SITE.displayName + '/' + '_templates';
        assert.ok(items.includes(expectedItem), 'Expected items should be displayed in dependants items');
        // verifies -  Disable All checkbox in dependants dialog if list is not editable #5960
        // 6. Verify that 'All' checkbox is not clickable(disabled), all items are required for publishing:
        await itemsPublicationStep.dependantsControls.waitForAllDependantsCheckboxDisabled();
    });

    it(`GIVEN Publish Wizard has been opened WHEN 'Mark as ready' button has been pressed THEN 'Publish now' button gets enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        // 1. Select the existing 'work in progress' template:
        await studioUtils.findAndSelectItem(TEMPLATE.displayName);
        // 2. Open Publish Wizard:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        // 3. Click on 'Mark as ready' button in the dialog:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        await contentBrowsePanel.waitForNotificationMessage();
        await studioUtils.saveScreenshot('publish_wizard_marked_as_ready');
        // 4. Verify that 'Publish now' button gets enabled
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        // 5. Expected text gets visible in the dialog:
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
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
