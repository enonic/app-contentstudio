/**
 * Created on 12.01.2022
 */
const assert = require('node:assert');
const webDriverHelper = require('../libs/WebDriverHelper');
const appConst = require('../libs/app_const');
const studioUtils = require('../libs/studio.utils.js');
const ContentWizard = require('../page_objects/wizardpanel/content.wizard.panel');
const contentBuilder = require("../libs/content.builder");
const SiteFormPanel = require('../page_objects/wizardpanel/site.form.panel');
const ContentTypesSiteConfiguratorDialog = require('../page_objects/wizardpanel/site_configurator/content.types.site.configurator.dialog');
const InsertLinkDialog = require('../page_objects/wizardpanel/html-area/insert.link.modal.dialog.cke');
const ContentItemPreviewPanel = require('../page_objects/browsepanel/contentItem.preview.panel');
const imageFiles = require('../libs/image.files');
const ConfirmationDialog = require('../page_objects/confirmation.dialog');
const InsertLinkDialogUrlPanel= require('../page_objects/wizardpanel/html-area/insert.link.modal.dialog.url.panel');

describe('site.configurator.htmlarea.spec: tests for site configurator with htmlArea input', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let SITE;
    const LINK_TEXT = 'test';
    const CONTROLLER_NAME = 'Page';
    const TEST_URL = 'http://google.com';
    const TEST_TEXT = 'My text';
    const HELP_TEXT_HTML_AREA = 'text for the footer';

    it(`GIVEN site-config is opened WHEN url-link has been inserted in the htmlArea THEN expected URL should be displayed in the htmlarea'`,
        async () => {
            let siteFormPanel = new SiteFormPanel();
            let insertLinkDialog = new InsertLinkDialog();
            let contentWizard = new ContentWizard();
            let siteConfiguratorDialog = new ContentTypesSiteConfiguratorDialog();
            let insertLinkDialogUrlPanel = new InsertLinkDialogUrlPanel();
            let displayName = contentBuilder.generateRandomName('site');
            SITE = contentBuilder.buildSite(displayName, null, [appConst.APP_CONTENT_TYPES], CONTROLLER_NAME);
            // Add a site with 'page'-controller
            await studioUtils.doAddSite(SITE);
            // 1. Open the site:
            await studioUtils.selectContentAndOpenWizard(SITE.displayName);
            // 2. Click on 'Edit' icon and open 'Site Configurator' Dialog:
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            // 3. Click on 'Insert Link' button
            await siteConfiguratorDialog.showToolbarAndClickOnInsertLinkButton();
            await studioUtils.saveScreenshot('site_configurator_html_1');
            await insertLinkDialog.waitForDialogLoaded();
            // 4.click on URL tab item:
            await insertLinkDialog.clickOnBarItem('URL');
            await insertLinkDialog.typeInLinkTextInput(LINK_TEXT);
            // 5. Fill in the URL input and insert the link:
            await insertLinkDialogUrlPanel.typeUrl(TEST_URL);
            await insertLinkDialog.clickOnInsertButton();
            await studioUtils.saveScreenshot('site_config_link_inserted');
            // 6. Verify the text in htmlArea:
            let result = await siteConfiguratorDialog.getTextInHtmlArea(0);
            assert.ok(result.includes(TEST_URL), "Expected URL should be present in the htmlArea");
            // 7. Click on 'Apply' button in Site Configurator Dialog:
            await siteConfiguratorDialog.clickOnApplyButton();
            await siteConfiguratorDialog.waitForDialogClosed();
            // 8. Verify that the Site should be automatically saved:
            let message = await contentWizard.waitForNotificationMessage();
            assert.equal(message, appConst.itemSavedNotificationMessage(SITE.displayName));
        });

    it("WHEN existing site has been selected THEN the link that was inserted in 'Site Configurator' should be displayed in Preview Panel",
        async () => {
            let contentItemPreviewPanel = new ContentItemPreviewPanel();
            // 1. Select the site:
            await studioUtils.findAndSelectItem(SITE.displayName);
            await studioUtils.saveScreenshot('configurator_in_preview_panel');
            // 2. Verify that the inserted link is displayed in the Preview Panel:
            await contentItemPreviewPanel.waitForElementDisplayedInFrame(`a=${LINK_TEXT}`);
        });

    // Verifies https://github.com/enonic/app-contentstudio/issues/8201
    // 'Help text' icon should be displayed in modal dialogs
    it("WHEN site configurator dialog has been opened THEN expected help text should be displayed for the htmlArea in the dialog",
        async () => {
            let siteFormPanel = new SiteFormPanel();
            let siteConfiguratorDialog = new ContentTypesSiteConfiguratorDialog();
            // 1. Open the site:
            await studioUtils.selectContentAndOpenWizard(SITE.displayName);
            // 2. Click on 'Edit' icon and open 'Site Configurator' Dialog:
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            // 3. Verify the help text for HtmlArea:
            let actualHelpText = await siteConfiguratorDialog.getHelpTextForHtmlArea();
            assert.equal(actualHelpText[0], HELP_TEXT_HTML_AREA, 'Expected help text should be displayed for the htmlArea');
        });

    it("GIVEN site configurator dialog is opened WHEN an image has been uploaded in 'Background image' selector AND 'Apply' button has been pressed THEN the uploaded image should be selected AND the site should be saved",
        async () => {
            let siteFormPanel = new SiteFormPanel();
            let contentWizard = new ContentWizard();
            let siteConfiguratorDialog = new ContentTypesSiteConfiguratorDialog();
            const IMAGE_DISPLAY_NAME = contentBuilder.generateRandomName('img');
            const imagePath = imageFiles.writePng(IMAGE_DISPLAY_NAME);
            // 1. Open the site:
            await studioUtils.selectContentAndOpenWizard(SITE.displayName);
            // 2. Click on 'Edit' icon and open 'Site Configurator' Dialog:
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            // 3. Verify that 'Upload media' button is displayed, then upload an image in 'Background image' selector:
            await siteConfiguratorDialog.waitForImageUploadButtonDisplayed();
            await siteConfiguratorDialog.uploadBackgroundImage(imagePath);
            // 4. Verify that the image is uploaded and selected in the image selector:
            await siteConfiguratorDialog.waitForBackgroundImageSelected(IMAGE_DISPLAY_NAME);
            await studioUtils.saveScreenshot('site_config_image_uploaded');
            let selectedImages = await siteConfiguratorDialog.getSelectedBackgroundImages();
            assert.deepEqual(selectedImages, [IMAGE_DISPLAY_NAME], 'The uploaded image should be selected');
            // 5. Click on 'Apply' button, the dialog closes:
            await siteConfiguratorDialog.clickOnApplyButton();
            // 6. Verify that the site is automatically saved:
            let message = await contentWizard.waitForNotificationMessage();
            assert.equal(message, appConst.itemSavedNotificationMessage(SITE.displayName));
            // 7. Reopen the dialog and verify that the image remains selected:
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            await siteConfiguratorDialog.waitForBackgroundImageSelected(IMAGE_DISPLAY_NAME);
        });

    it("GIVEN site configurator dialog is opened AND new text has been inserted WHEN 'Close' button has been pressed AND closing has been confirmed THEN changes should not be applied",
        async () => {
            let siteFormPanel = new SiteFormPanel();
            let siteConfiguratorDialog = new ContentTypesSiteConfiguratorDialog();
            let confirmationDialog = new ConfirmationDialog();
            // 1. Open the site:
            await studioUtils.selectContentAndOpenWizard(SITE.displayName);
            // 2. Click on 'Edit' icon and open 'Site Configurator' Dialog:
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            // 3. Insert new text in the htmlArea:
            await siteConfiguratorDialog.insertTextInHtmlArea(0, TEST_TEXT);
            // 4. Click on 'Close' button in the modal dialog:
            await siteConfiguratorDialog.clickOnCloseButton();
            // 5. There are unsaved changes - click on 'Confirm' button in the Confirmation dialog:
            await confirmationDialog.waitForDialogOpened();
            await studioUtils.saveScreenshot('site_config_confirm_closing');
            await confirmationDialog.clickOnConfirmButton();
            await siteConfiguratorDialog.waitForDialogClosed();
            // 6. Reopen Site Configurator' Dialog
            await siteFormPanel.openSiteConfiguratorDialog(appConst.APP_CONTENT_TYPES);
            // 7. Verify that text in the htmlArea is not updated:
            let text = await siteConfiguratorDialog.getTextInHtmlArea(0);
            assert.ok(text.includes(TEST_TEXT) === false, 'Text should not be updated in the htmlarea');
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
