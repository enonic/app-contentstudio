/**
 * Created on 14.02.2022  updated on 29.06.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const appConst = require('../../libs/app_const');
const contentBuilder = require('../../libs/content.builder');
const ShortcutForm = require('../../page_objects/wizardpanel/shortcut.form.panel');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const WizardDependenciesWidget = require('../../page_objects/wizardpanel/details/wizard.dependencies.widget');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ContentFilterPanel = require('../../page_objects/browsepanel/content.filter.panel');

describe("shortcut.dependencies.widget.spec: tests for 'Show all outgoing' button in Dependencies widget of the shortcut wizard", function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    const SHORTCUT_NAME = contentBuilder.generateRandomName('shortcut');
    const FOLDER_NAME = appConst.generateRandomName('folder');

    it(`GIVEN shortcut with a folder as its target is saved AND 'Dependencies' widget is opened WHEN 'Show all outgoing' button has been clicked THEN only the target folder should be filtered in the grid in the new browser tab`, async () => {
        let contentWizard = new ContentWizard();
        let shortcutForm = new ShortcutForm();
        let wizardDependenciesWidget = new WizardDependenciesWidget();
        // 1. Add the target folder and open new shortcut wizard:
        let folder = contentBuilder.buildFolder(FOLDER_NAME);
        await studioUtils.doAddFolderByApi(folder);
        await studioUtils.openContentWizard(appConst.contentTypes.SHORTCUT);
        // 2. Fill in the name input, select the target and save the shortcut:
        await contentWizard.typeDisplayName(SHORTCUT_NAME);
        await shortcutForm.filterOptionsAndSelectTarget(FOLDER_NAME);
        await contentWizard.waitAndClickOnSave();
        // 3. Open the Context Window and select 'Dependencies' widget:
        let contextWindow = await contentWizard.openContextWindow();
        await contextWindow.openDependenciesWidget();
        // 4. Verify that 'No incoming dependencies' message is displayed:
        await wizardDependenciesWidget.waitForNoIncomingDependenciesMessage();
        // 5. Click on 'Show all outgoing' button:
        await wizardDependenciesWidget.waitForAllOutgoingButtonVisible();
        await wizardDependenciesWidget.clickOnShowAllOutgoingButton();
        // 6. Switch to the new browser tab:
        await studioUtils.doSwitchToNextTab();
        let contentBrowsePanel = new ContentBrowsePanel();
        let contentFilterPanel = new ContentFilterPanel();
        // 7. Verify that 'Dependencies Section' with its 'Close' button is displayed in the Filter Panel:
        await contentFilterPanel.waitForDependenciesSectionVisible();
        await contentFilterPanel.waitForCloseDependenciesSectionButtonDisplayed();
        await studioUtils.saveScreenshot('issue_shortcut_dependency_filtered');
        // 8. Verify that only the target folder is filtered in the grid:
        let result = await contentBrowsePanel.getDisplayNamesInGrid();
        assert.equal(result[0], FOLDER_NAME, 'The target folder should be displayed in the grid');
        assert.equal(result.length, 1, 'Only one content should be present in the grid');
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
