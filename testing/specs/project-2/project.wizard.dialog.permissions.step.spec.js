/**
 * Created on 02.09.2022 updated on 27.11.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const builder = require('../../libs/content.builder');
const SettingsBrowsePanel = require('../../page_objects/project/settings.browse.panel');
const appConst = require('../../libs/app_const');
const ProjectWizardDialogParentProjectStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.parent.project.step');
const ProjectWizardDialogAccessModeStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.access.mode.step');
const ProjectWizardDialogPermissionsStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.permissions.step');
const ProjectWizardDialogNameAndIdStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.name.id.step');

describe(`project.wizard.dialog.permissions.step.spec - tests for 'Copy from parent' button and selected principals in Permissions step of the project wizard`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    const PARENT_DEFAULT = 'Default';

    const USER_NAME = builder.generateRandomName('user');

    it(`Precondition: new system user should be created via API`, async () => {
        // 'su' and 'anonymous' can not be members of project roles (enonic/xp#12443), so a regular user is used:
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE];
        let user = builder.buildUser(USER_NAME, appConst.PASSWORD.MEDIUM, builder.generateEmail(USER_NAME), roles);
        await studioUtils.createSystemUserViaApi(user);
    });

    it(`GIVEN 'Default' project is selected as the parent AND Permissions step is opened WHEN a user has been selected in the principal-selector THEN 'Copy from parent' button gets displayed and enabled AND the button gets hidden after clicking on it`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        let parentProjectStep = new ProjectWizardDialogParentProjectStep();
        let accessModeStep = new ProjectWizardDialogAccessModeStep();
        let permissionsStep = new ProjectWizardDialogPermissionsStep();
        // 1. Open new project wizard:
        await settingsBrowsePanel.openProjectWizardDialog();
        // 2. Select 'Default' as the parent project and go to the 'Name and Id' step:
        await parentProjectStep.selectParentProject(PARENT_DEFAULT);
        await parentProjectStep.clickOnNextButton();
        let nameAndIdStep = new ProjectWizardDialogNameAndIdStep();
        await nameAndIdStep.waitForLoaded();
        // 3. Fill in the name input and go to the 'Access Mode' step:
        await nameAndIdStep.typeDisplayName(appConst.generateRandomName('name'));
        await nameAndIdStep.clickOnNextButton();
        // 4. Select 'Public' access mode and go to the 'Permissions' step:
        await accessModeStep.clickOnAccessModeRadio(appConst.PROJECT_ACCESS_MODE.PUBLIC);
        await accessModeStep.clickOnNextButton();
        // 5. Verify that 'Next' button is enabled in Permissions step:
        await permissionsStep.waitForNextButtonEnabled();
        // 6. Verify that 'Copy from parent' button is not displayed:
        await permissionsStep.waitForCopyFromParentButtonNotDisplayed(PARENT_DEFAULT);
        // 7. Select the user in the principal-selector:
        await permissionsStep.selectProjectAccessRole(USER_NAME);
        // 8. Verify that 'Copy from parent' button gets displayed and enabled, 'Next' button remains enabled:
        await permissionsStep.waitForCopyFromParentButtonEnabled(PARENT_DEFAULT);
        await permissionsStep.waitForNextButtonEnabled();
        // 9. Click on 'Copy from parent' button:
        await permissionsStep.clickOnCopyFromParentButton(PARENT_DEFAULT);
        await studioUtils.saveScreenshot('roles_copied_from_default');
        // 10. Verify that 'Copy from parent' button gets hidden in Permissions step:
        await permissionsStep.waitForCopyFromParentButtonNotDisplayed(PARENT_DEFAULT);
    });

    it(`GIVEN a user is selected in Permissions step WHEN the selected user has been removed THEN 'Copy from parent' button should not be displayed`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        let parentProjectStep = new ProjectWizardDialogParentProjectStep();
        let accessModeStep = new ProjectWizardDialogAccessModeStep();
        let permissionsStep = new ProjectWizardDialogPermissionsStep();
        // 1. Open new project wizard:
        await settingsBrowsePanel.openProjectWizardDialog();
        // 2. Select 'Default' as the parent project and go to the 'Name and Id' step:
        await parentProjectStep.selectParentProject(PARENT_DEFAULT);
        await parentProjectStep.clickOnNextButton();

        let nameAndIdStep = new ProjectWizardDialogNameAndIdStep();
        await nameAndIdStep.waitForLoaded();
        // 3. Fill in the name input and go to the 'Access Mode' step:
        await nameAndIdStep.typeDisplayName(appConst.generateRandomName('name'));
        await nameAndIdStep.clickOnNextButton();
        // 4. Select 'Public' access mode and go to the 'Permissions' step:
        await accessModeStep.clickOnAccessModeRadio(appConst.PROJECT_ACCESS_MODE.PUBLIC);
        await accessModeStep.clickOnNextButton();
        // 5. Select the user in the principal-selector and verify the selected option:
        await permissionsStep.selectProjectAccessRole(USER_NAME);
        await permissionsStep.waitForCopyFromParentButtonEnabled(PARENT_DEFAULT);
        let result = await permissionsStep.getSelectedPrincipalOptions();
        assert.equal(result[0], USER_NAME, 'Expected user should be selected in the principal-selector');
        // 6. Remove the selected user:
        await permissionsStep.removeProjectAccessItem(USER_NAME);
        await studioUtils.saveScreenshot('roles_cleared');
        // 7. Verify that 'Copy from parent' button gets hidden:
        await permissionsStep.waitForCopyFromParentButtonNotDisplayed(PARENT_DEFAULT);
    });

    it(`GIVEN a user is selected in Permissions step WHEN 'Previous' button has been clicked AND Permissions step has been opened again THEN the user should remain selected AND 'Next' button should be enabled`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        let parentProjectStep = new ProjectWizardDialogParentProjectStep();
        let accessModeStep = new ProjectWizardDialogAccessModeStep();
        let permissionsStep = new ProjectWizardDialogPermissionsStep();
        // 1. Open new project wizard:
        await settingsBrowsePanel.openProjectWizardDialog();
        // 2. Select 'Default' as the parent project and go to the 'Name and Id' step:
        await parentProjectStep.selectParentProject(PARENT_DEFAULT);
        await parentProjectStep.clickOnNextButton();
        let nameAndIdStep = new ProjectWizardDialogNameAndIdStep();
        await nameAndIdStep.waitForLoaded();
        // 3. Fill in the name input and go to the 'Access Mode' step:
        await nameAndIdStep.typeDisplayName(appConst.generateRandomName('name'));
        await nameAndIdStep.clickOnNextButton();
        // 4. Select 'Public' access mode and go to the 'Permissions' step:
        await accessModeStep.clickOnAccessModeRadio(appConst.PROJECT_ACCESS_MODE.PUBLIC);
        await accessModeStep.clickOnNextButton();
        await permissionsStep.waitForLoaded();
        // 5. Select the user in the principal-selector:
        await permissionsStep.selectProjectAccessRole(USER_NAME);
        await permissionsStep.waitForCopyFromParentButtonEnabled(PARENT_DEFAULT);
        // 6. Click on 'Previous' button - 'Access Mode' step should be loaded:
        await permissionsStep.clickOnPreviousButton();
        await accessModeStep.waitForLoaded();
        // 7. Go back to the 'Permissions' step:
        await accessModeStep.clickOnNextButton();
        await permissionsStep.waitForLoaded();
        // 8. Verify that the user remains selected and 'Next' button is enabled:
        let actualResult = await permissionsStep.getSelectedPrincipalOptions();
        assert.equal(actualResult[0], USER_NAME, 'Expected user should be present in the permissions step');
        await permissionsStep.waitForNextButtonEnabled();
    });

    beforeEach(async () => {
        // selects Default context
        await studioUtils.navigateToContentStudioApp();
        return await studioUtils.openSettingsPanel();
    });
    afterEach(() => studioUtils.doCloseAllWindowTabsAndNavigateToHome());
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
