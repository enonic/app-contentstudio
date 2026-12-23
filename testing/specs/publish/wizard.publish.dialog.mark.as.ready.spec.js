/**
 * Created on 13.11.2026. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');

describe('wizard.publish.dialog.mark.as.ready.spec - reopen Publishing Wizard after marking the content as ready in the dialog', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    // Verifies: Publishing Wizard shows 'In progress' after the content was marked as ready in the dialog
    it(`GIVEN new folder is saved AND marked as ready in Publishing Wizard AND the dialog is closed WHEN 'Publish' button has been pressed THEN the folder should be 'Ready for publishing' in the reopened dialog`, async () => {
        let contentWizard = new ContentWizard();
        let itemsPublicationStep = new ItemsPublicationStep();
        let name = contentBuilder.generateRandomName('folder');
        let folder = contentBuilder.buildFolder(name);
        // 1. Open new folder-wizard, type the name and save the folder:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeData(folder);
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 2. Click on 'Publish...' menu item in the wizard:
        await contentWizard.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH);
        await itemsPublicationStep.waitForLoaded();
        // 3. The folder is 'In progress', so 'Publish now' button should not be displayed:
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        // 4. Click on 'Mark as ready' button in the modal dialog:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        await itemsPublicationStep.waitForItemsResolved();
        // 5. Verify that the folder gets 'Ready for publishing':
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        await studioUtils.saveScreenshot('wizard_publish_dialog_marked_as_ready');
        let readiness = await itemsPublicationStep.getItemReadiness(name);
        assert.equal(readiness, 'Ready', "'Ready' should be displayed for the folder in the dialog");
        // 6. Close the modal dialog without publishing:
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 7. 'Publish...' button gets default action in the wizard, click on it and reopen the dialog:
        await contentWizard.clickOnPublishButton();
        // 8. Verify that the folder remains 'Ready for publishing' in the reopened dialog:
        await studioUtils.saveScreenshot('wizard_publish_dialog_reopened_ready');
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
        readiness = await itemsPublicationStep.getItemReadiness(name);
        assert.equal(readiness, 'Ready', "'Ready' should be displayed for the folder in the reopened dialog");
    });

    beforeEach(() => studioUtils.navigateToContentStudioApp());
    afterEach(async () => {
        await studioUtils.doPressEscape();
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
    });
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
