/**
 * Created on 16.05.2018. updated on 16.12.2026
 */
const webDriverHelper = require('../../libs/WebDriverHelper');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const appConst = require('../../libs/app_const');

describe('Browse Panel - Keyboard shortcut to publish content', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let FOLDER_1;

    it(`GIVEN content is selected WHEN 'Ctrl+Alt+P' have been pressed THEN Publish Dialog should appear`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        let displayName = contentBuilder.generateRandomName('folder');
        FOLDER_1 = contentBuilder.buildFolder(displayName);
        // 1. Add new folder with Ready for publishing state:
        await studioUtils.doAddReadyFolderByApi(FOLDER_1);
        // 2. Select the folder:
        await studioUtils.findAndSelectItem(FOLDER_1.displayName);
        await contentBrowsePanel.hotKeyPublish();
        await itemsPublicationStep.waitForLoaded();
        // 'Publish' button should be enabled, because this content automatically gets "Ready to Publish"
        await itemsPublicationStep.waitForPublishNowButtonEnabled();
    });

    it(`GIVEN 'Work in progress' and 'Ready to Publish' folders are selected WHEN 'Ctrl+Alt+P' have been pressed THEN 'Publish now' button should not be displayed`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();

        let displayName = contentBuilder.generateRandomName('folder');
        let folder2 = contentBuilder.buildFolder(displayName);
        await studioUtils.doAddFolderByApi(folder2);

        await studioUtils.findContentAndClickCheckBox(FOLDER_1.displayName);
        await studioUtils.findContentAndClickCheckBox(folder2.displayName);

        // const keyCombination = isMacOS ? [Key.Command, Key.Alt, 'p'] : [Key.Ctrl, Key.Alt, 'p'];
        await contentBrowsePanel.hotKeyPublish();
        await itemsPublicationStep.waitForLoaded();
        // 'Publish now' button should not be displayed, because one content is "Work in progress"
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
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
