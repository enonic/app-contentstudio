/**
 * Created on 22.01.2020.  updated on 21.07.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const contentBuilder = require('../../libs/content.builder');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const WizardContextPanel = require('../../page_objects/wizardpanel/details/wizard.context.window.panel');
const WizardVersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const CompareContentVersionsDialog = require('../../page_objects/compare.content.versions.dialog');

describe(`wizard.compare.versions.dialog.spec - tests for 'Show changes' modal dialog opened from Versions Widget in the wizard`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let FOLDER;

    it('Preconditions: new folder should be created using UI', async () => {
        const folderName = contentBuilder.generateRandomName('folder');
        FOLDER = contentBuilder.buildFolder(folderName);
        await studioUtils.doAddFolderByApi(FOLDER);
    });

    it(`GIVEN the latest 'Edited' and 'Created' version items have been selected WHEN 'Show changes' button has been clicked THEN the modified 'displayName' property should be displayed with the expected new value`, async () => {
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let wizardContextPanel = new WizardContextPanel();
        // 1. Open existing folder:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Open Version History panel:
        await wizardContextPanel.openVersionHistory();
        await wizardVersionsWidget.waitForLoaded();
        // 3. Select the 'Edited' and 'Created' items then click on 'Show changes' button:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        // 4. Verify that the 'displayName' change is displayed with the expected new value:
        let displayName = await compareContentVersionsDialog.getModifiedPropertyNewValue('displayName');
        assert.equal(
            displayName,
            `"${FOLDER.displayName}"`,
            "'displayName' new value should be displayed in the dialog",
        );
    });

    it(`Preconditions: 'en' language should be set for the folder, so one more 'Edited' version item is created`, async () => {
        let contentWizard = new ContentWizard();
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        await contentWizard.openDetailsWidget();
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        await editSettingsDialog.filterOptionsAndSelectLanguage(appConst.LANGUAGES.EN);
        await editSettingsDialog.clickOnApplyButton();
        await contentWizard.waitForNotificationMessage();
        await contentWizard.waitForSaveButtonDisabled();
    });

    it(`GIVEN 'en' language has been set for the folder WHEN the latest 'Edited' and 'Created' versions have been compared THEN the modified 'displayName' and the added 'language' properties should be displayed in the dialog`, async () => {
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let wizardContextPanel = new WizardContextPanel();
        // 1. Open the existing folder:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Open Version History panel:
        await wizardContextPanel.openVersionHistory();
        await wizardVersionsWidget.waitForLoaded();
        // 3. Check the latest EDITED item (with the added language) and the CREATED item:
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        // 4. Click on 'Show changes' button and wait for the modal dialog:
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        // 5. Verify that the 'displayName' change is displayed with the expected new value:
        await compareContentVersionsDialog.waitForModifiedPropertyDisplayed('displayName');
        let displayName = await compareContentVersionsDialog.getModifiedPropertyNewValue('displayName');
        assert.equal(
            displayName,
            `"${FOLDER.displayName}"`,
            "'displayName' new value should be displayed in the dialog",
        );
        // 6. Verify that the added 'language' property is displayed with the expected value:
        await compareContentVersionsDialog.waitForAddedPropertyDisplayed('language');
        let language = await compareContentVersionsDialog.getAddedPropertyValue('language');
        assert.equal(language, `"en"`, "The added 'language' property should be displayed in the dialog");
    });

    it(`GIVEN 'Compare versions' dialog is opened WHEN 'Show the entire content' checkbox has been clicked THEN unchanged properties ('childOrder', 'data', 'attachments') get visible in the dialog`, async () => {
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let wizardContextPanel = new WizardContextPanel();
        // 1. Open existing folder:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        await contentWizard.openDetailsWidget();
        await contentWizard.openContextWindow();
        // 2. Open Version History panel:
        await wizardContextPanel.openVersionHistory();
        await wizardVersionsWidget.waitForLoaded();
        // 3. Click on the first top EDITED item(the latest version):
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        // 4. Check its checkbox:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        // 5. Click on the CREATED item:
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        // 6. Check its checkbox:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        // 7. Click on 'Show changes' button:
        await wizardVersionsWidget.clickOnShowChangesButton();
        // 8. Verify that the modal dialog is loaded and unchanged properties are not displayed, only the changes:
        await compareContentVersionsDialog.waitForDialogOpened();
        await compareContentVersionsDialog.waitForModifiedPropertyDisplayed('displayName');
        await compareContentVersionsDialog.waitForUnchangedPropertyNotDisplayed('childOrder');
        await compareContentVersionsDialog.waitForUnchangedPropertyNotDisplayed('data');
        await compareContentVersionsDialog.waitForUnchangedPropertyNotDisplayed('attachments');
        // 9. Click on 'Show the entire content' checkbox:
        await compareContentVersionsDialog.clickOnShowEntireContentCheckbox();
        await studioUtils.saveScreenshot('compare_versions_entire_content');
        // 10. Verify that unchanged properties get visible:
        await compareContentVersionsDialog.waitForUnchangedPropertyDisplayed('childOrder');
        await compareContentVersionsDialog.waitForUnchangedPropertyDisplayed('data');
        await compareContentVersionsDialog.waitForUnchangedPropertyDisplayed('attachments');
        let childOrder = await compareContentVersionsDialog.getUnchangedPropertyValue('childOrder');
        assert.equal(childOrder, `"modifiedtime DESC"`, "Expected 'childOrder' value should be displayed");
        // 11. Verify that the changes remain displayed:
        await compareContentVersionsDialog.waitForModifiedPropertyDisplayed('displayName');
        await compareContentVersionsDialog.waitForAddedPropertyDisplayed('language');
    });

    // Verifies https://github.com/enonic/app-contentstudio/issues/6082
    // 'Show entire content' checkbox is not reset after reopening the modal dialog
    it(`GIVEN 'Show entire content' checkbox has been checked WHEN the modal dialog has been reopened THEN 'Show entire content' checkbox should not be checked`, async () => {
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let wizardContextPanel = new WizardContextPanel();
        // 1. Open the existing folder:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        // 2. Open 'Version History' panel:
        await wizardContextPanel.openVersionHistory();
        await wizardVersionsWidget.waitForLoaded();
        // 3. Select the latest 'Edited' item and the 'Created' item:
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 0);
        await wizardVersionsWidget.clickOnVersionItemByHeader(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        // 4. Click on 'Show changes' button:
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        // 5. Verify that 'Show entire content' checkbox is not selected:
        let isSelected = await compareContentVersionsDialog.isShowEntireContentCheckboxSelected();
        assert.ok(isSelected === false, `'Show entire content' checkbox should not be selected`);
        // 6. Click on 'Show entire content' checkbox:
        await compareContentVersionsDialog.clickOnShowEntireContentCheckbox();
        isSelected = await compareContentVersionsDialog.isShowEntireContentCheckboxSelected();
        assert.ok(isSelected, `'Show entire content' checkbox should be selected`);
        // 7. Close then reopen the modal dialog:
        await compareContentVersionsDialog.clickOnCancelButtonTop();
        await compareContentVersionsDialog.waitForDialogClosed();
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        await studioUtils.saveScreenshot('show_entire_content_not_selected');
        // 8. Verify that 'Show entire content' checkbox is not selected:
        isSelected = await compareContentVersionsDialog.isShowEntireContentCheckboxSelected();
        assert.ok(isSelected === false, `'Show entire content' checkbox should not be checked`);
    });

    it(`GIVEN 'Show changes' dialog is opened WHEN 'Esc' key has been pressed THEN the modal dialog should be closed`, async () => {
        let contentWizard = new ContentWizard();
        let compareContentVersionsDialog = new CompareContentVersionsDialog();
        let wizardVersionsWidget = new WizardVersionsWidget();
        let wizardContextPanel = new WizardContextPanel();
        // 1. Open the existing folder and Versions Widget:
        await studioUtils.selectAndOpenContentInWizard(FOLDER.displayName);
        await contentWizard.openContextWindow();
        await wizardContextPanel.openVersionHistory();
        await wizardVersionsWidget.waitForLoaded();
        // 2. Select 'Edited' and 'Created' items:
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.EDITED, 1);
        await wizardVersionsWidget.clickOnVersionCheckbox(appConst.VERSIONS_ITEM_HEADER.CREATED, 0);
        // 3. Click on 'Show changes' button and wait for the modal dialog:
        await wizardVersionsWidget.clickOnShowChangesButton();
        await compareContentVersionsDialog.waitForDialogOpened();
        // 4. Press 'Esc' key:
        await contentWizard.pressEscKey();
        // 5. Verify that the modal dialog is closed:
        await compareContentVersionsDialog.waitForDialogClosed();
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
