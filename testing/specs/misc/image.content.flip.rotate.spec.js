/**
 * Created on 05.06.2019.  updated on 25.08.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const LiveViewImageEditor = require('../../page_objects/wizardpanel/liveview.image.editor');
const WizardVersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const ImageFormPanel = require('../../page_objects/wizardpanel/image.form.panel');
const appConst = require('../../libs/app_const');
const ContentItemPreviewPanel = require('../../page_objects/browsepanel/contentItem.preview.panel');

describe('image.content.flip.rotate.spec: flip, rotate and reset an image in the wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    it(`WHEN existing image is opened in the wizard THEN 'Preview' button should be enabled AND 'Automatic' option should be selected in the Preview widget`, async () => {
        let contentItemPreviewPanel = new ContentItemPreviewPanel();
        let contentWizard = new ContentWizard();
        // 1. Open an existing image in the wizard:
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.NORD);
        await studioUtils.saveScreenshot('image_wizard_preview');
        // Verifies the bug https://github.com/enonic/app-contentstudio/issues/11333
        // 2. Verify that 'Preview' button is enabled in the wizard:
        await contentWizard.waitForPreviewButtonEnabled();
        let result = await contentItemPreviewPanel.getSelectedOptionInPreviewWidget();
        assert.equal(
            result,
            appConst.PREVIEW_WIDGET.AUTOMATIC,
            'Automatic option should be selected in the Preview widget',
        );
    });

    it(`GIVEN existing image has been rotated in the wizard WHEN 'Reset' and 'Apply' buttons have been pressed THEN 'Save' button should remain disabled AND 'Reset' button should be hidden`, async () => {
        let imageEditor = new LiveViewImageEditor();
        let contentWizard = new ContentWizard();
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.NORD);
        // 1. Click on 'Rotate' button:
        await imageEditor.clickOnRotateButton();
        // 2. Verify that 'Reset' button gets visible:
        await imageEditor.waitForResetButtonDisplayed();
        await imageEditor.waitForRotateButtonEnabled();
        await studioUtils.saveScreenshot('image_rotated');
        // 3. Not applied rotation does not enable 'Save' button:
        await contentWizard.waitForSaveButtonDisabled();
        // 4. 'Upload' button is hidden in the edit mode, click on 'Reset' then on 'Apply' button:
        await imageEditor.waitForResetButtonDisplayed();
        await imageEditor.waitForUploadButtonNotDisplayed();
        await imageEditor.clickOnResetButton();
        await imageEditor.clickOnApplyButton();
        await studioUtils.saveScreenshot('image_rotate_reset_filter_pressed3');
        // 5. Verify that 'Save' button remains disabled:
        await contentWizard.waitForSaveButtonDisabled();
        // 6. Verify that 'Reset' button gets hidden and 'Upload' button is displayed again:
        await imageEditor.waitForResetButtonNotDisplayed();
        await imageEditor.waitForUploadButtonDisplayed();
    });

    it(`GIVEN existing image has been flipped in the wizard WHEN 'Reset' and 'Apply' buttons have been pressed THEN 'Save' button should remain disabled`, async () => {
        let imageEditor = new LiveViewImageEditor();
        let contentWizard = new ContentWizard();
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.NORD);
        await studioUtils.saveScreenshot('image_flip_reset_filter_pressed1');
        // 1. Click on 'Flip' button:
        await imageEditor.clickOnFlipButton();
        // 2. Verify that 'Reset' button gets visible:
        await imageEditor.waitForResetButtonDisplayed();
        await studioUtils.saveScreenshot('image_flip_reset_filter_pressed2');
        // 3. Not applied flip does not enable 'Save' button:
        await contentWizard.waitForSaveButtonDisabled();
        // 4. Click on 'Reset' then on 'Apply' button:
        await imageEditor.clickOnResetButton();
        await imageEditor.clickOnApplyButton();
        await studioUtils.saveScreenshot('image_flip_reset_filter_pressed3');
        // 5. Verify that 'Save' button remains disabled:
        await contentWizard.waitForSaveButtonDisabled();
    });

    it(`GIVEN existing image has been rotated in the wizard WHEN 'Cancel' button has been pressed THEN the rotation should be discarded AND 'Reset' and 'Apply' buttons should be hidden AND the toolbar should return to its initial state AND 'Save' button should be disabled`, async () => {
        let imageEditor = new LiveViewImageEditor();
        let imageFormPanel = new ImageFormPanel();
        let contentWizard = new ContentWizard();
        // 1. Open an existing image:
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.NORD);
        await imageFormPanel.waitForImageLoaded(appConst.mediumTimeout);
        // The test image is landscape:
        await imageEditor.waitForImageOrientation(true);
        // 2. Click on 'Rotate' button, the editor switches to the edit mode and the image gets portrait:
        await imageEditor.clickOnRotateButton();
        await imageEditor.waitForResetButtonDisplayed();
        await imageEditor.waitForApplyButtonDisplayed();
        await imageEditor.waitForCancelEditModeButtonDisplayed();
        await imageEditor.waitForImageOrientation(false);
        await studioUtils.saveScreenshot('image_rotated_before_cancel');
        // 3. Click on 'Cancel' button:
        await imageEditor.clickOnCancelButton();
        await studioUtils.saveScreenshot('image_rotate_cancelled');
        // 4. Verify that the rotation is discarded - the image is landscape again:
        await imageEditor.waitForImageOrientation(true);
        // 5. Verify that 'Reset', 'Apply' and 'Cancel' buttons get hidden:
        await imageEditor.waitForResetButtonNotDisplayed();
        await imageEditor.waitForApplyButtonNotDisplayed();
        await imageEditor.waitForCancelEditModeButtonNotDisplayed();
        // 6. Verify that the toolbar returns to its initial state:
        await imageEditor.waitForUploadButtonDisplayed();
        await imageEditor.waitForCropButtonEnabled();
        await imageEditor.waitForFocusButtonEnabled();
        await imageEditor.waitForRotateButtonEnabled();
        await imageEditor.waitForFlipButtonEnabled();
        // 7. Verify that 'Save' button is disabled:
        await contentWizard.waitForSaveButtonDisabled();
    });

    it(`GIVEN existing image has been rotated, the rotation is applied AND saved WHEN the image is reopened THEN 'Reset' button should be displayed AND 'Save' button should be disabled`, async () => {
        let imageEditor = new LiveViewImageEditor();
        let imageFormPanel = new ImageFormPanel();
        let contentWizard = new ContentWizard();
        // 1. Open the image, rotate it and apply the rotation:
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.NORD);
        await imageFormPanel.waitForImageLoaded(appConst.mediumTimeout);
        await imageEditor.clickOnRotateButton();
        await imageEditor.clickOnApplyButton();
        // 2. Save the image and close the wizard:
        await contentWizard.waitAndClickOnSave();
        await studioUtils.doCloseWizardAndSwitchToGrid();
        // 3. Click on 'Edit' button and reopen the image:
        await studioUtils.doClickOnEditAndOpenContent(appConst.TEST_IMAGES.NORD);
        // 4. Verify that 'Reset' button is displayed:
        await imageEditor.waitForResetButtonDisplayed();
        // 5. Verify that 'Save' button is disabled:
        await contentWizard.waitForSaveButtonDisabled();
    });

    // verifies https://github.com/enonic/app-contentstudio/issues/1365 Save button gets enabled after reverting changes (rotated or flipped)
    it.skip(`GIVEN existing image has been rotated AND saved WHEN the previous version has been restored THEN 'Reset' button should be hidden AND 'Saved' button should be displayed`, async () => {
        let imageEditor = new LiveViewImageEditor();
        let imageFormPanel = new ImageFormPanel();
        let contentWizard = new ContentWizard();
        let wizardVersionsWidget = new WizardVersionsWidget();
        // 1. Open existing image, click on 'Rotate' button and apply the rotation:
        await studioUtils.selectContentAndOpenWizard(appConst.TEST_IMAGES.CAPE);
        await imageFormPanel.waitForImageLoaded(appConst.mediumTimeout);
        await imageEditor.clickOnRotateButton();
        await imageEditor.clickOnApplyButton();
        await studioUtils.saveScreenshot('image_rotated');
        // 2. Save the image:
        await contentWizard.waitAndClickOnSave();
        // 3. Open Versions Panel:
        await contentWizard.openVersionsHistoryPanel();
        // 4. Expand the previous version and click on 'Restore' button:
        await wizardVersionsWidget.clickAndExpandVersion(1);
        await wizardVersionsWidget.clickOnRestoreButton();
        await studioUtils.saveScreenshot('rotated_image_reverted');
        // 5. Verify that 'Reset' button gets hidden and 'Saved' button is displayed:
        await imageEditor.waitForResetButtonNotDisplayed();
        await contentWizard.waitForSavedButtonVisible();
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
