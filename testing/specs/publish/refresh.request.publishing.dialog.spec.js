/**
 * Created on 12.08.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');

describe('refresh.request.publish.dialog.spec - Publication Wizard should be updated after marking the content as ready in the wizard', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER1;
    let FOLDER2;

    it(`GIVEN new folder ('Work in progress') is selected AND Publication Wizard has been opened WHEN this folder has been clicked in the dialog AND it has been marked as ready in the content wizard THEN 'Ready' should be displayed for the folder in Publication Wizard`, async () => {
        let contentWizard = new ContentWizard();
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let folderName1 = contentBuilder.generateRandomName('folder');
        let folderName2 = contentBuilder.generateRandomName('folder');
        FOLDER1 = contentBuilder.buildFolder(folderName1);
        FOLDER2 = contentBuilder.buildFolder(folderName2);
        // 1. New folder has been added
        await studioUtils.doAddFolder(FOLDER1);
        await studioUtils.doAddReadyFolder(FOLDER2);
        await studioUtils.findContentAndClickCheckBox(FOLDER1.displayName);
        await studioUtils.findContentAndClickCheckBox(FOLDER2.displayName);
        // 2. Click on 'Publish' button, Publication Wizard gets visible, one of the folders is 'In progress':
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        let number = await itemsPublicationStep.getNumberOfInProgressItems();
        assert.equal(number, '(1)', "One item should be 'In progress' in the modal dialog");
        let readiness = await itemsPublicationStep.getItemReadiness(FOLDER1.displayName);
        assert.equal(readiness, 'In progress', "'In progress' should be displayed for the folder");
        // 3. click on the folder-name in the modal dialog and switch to new wizard-tab:
        await itemsPublicationStep.clickOnMainItemAndSwitchToWizard(FOLDER1.displayName);
        // 4. Click on 'Mark as Ready' button and this content gets "Ready for Publishing" in its wizard-page
        await contentWizard.clickOnMarkAsReadyButton();
        await studioUtils.doCloseWizardAndSwitchToGrid();
        // Verifies https://github.com/enonic/app-contentstudio/issues/10110
        // Publish Request dialog is not updated after server-side changes
        // 5. Switch to the modal dialog and check that the state of the content gets updated in the dialog:
        await itemsPublicationStep.waitForReadyForPublishingTextDisplayed();
        readiness = await itemsPublicationStep.getItemReadiness(FOLDER1.displayName);
        assert.equal(readiness, 'Ready', "'Ready' should be displayed for the folder in the modal dialog");
        let contentStatus = await itemsPublicationStep.getContentStatus(FOLDER1.displayName);
        assert.equal(
            contentStatus,
            appConst.CONTENT_STATUS.OFFLINE_NEW,
            "'Offline New' status should be in the modal dialog",
        );
        // 6. 'In progress' warning gets hidden, both folders can be published now:
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
        number = await itemsPublicationStep.getNumberItemsToPublish();
        assert.equal(number, '2', "2 items to publish should be displayed in 'Publish now' button");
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
