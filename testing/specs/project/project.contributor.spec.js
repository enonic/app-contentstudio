/**
 * Created on 09.06.2020.  updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const SettingsBrowsePanel = require('../../page_objects/project/settings.browse.panel');
const contentBuilder = require('../../libs/content.builder');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const ContentWizardPanel = require('../../page_objects/wizardpanel/content.wizard.panel');
const PublishRequestDetailsDialog = require('../../page_objects/issue/publish.request.details.dialog');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const ContentBrowseDetailsPanel = require('../../page_objects/browsepanel/detailspanel/browse.context.window.panel');
const BrowseVersionsWidget = require('../../page_objects/browsepanel/detailspanel/browse.versions.widget');
const WizardVersionsWidget = require('../../page_objects/wizardpanel/details/wizard.versions.widget');
const appConst = require('../../libs/app_const');
const projectUtils = require('../../libs/project.utils');
const IssueListDialog = require('../../page_objects/issue/issue.list.dialog');

describe(`project.contributor.spec - tests for a user with 'Contributor' role in a project: locked wizard, disabled toolbar buttons and publish menu`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let PROJECT_DISPLAY_NAME = studioUtils.generateRandomName('project');
    let USER;
    let ASSIGNEE;
    let PASSWORD = appConst.PASSWORD.MEDIUM;
    let FOLDER_WORK_IN_PROGRESS;
    let FOLDER_READY_TO_PUBLISH;
    let FOLDER_NAME_1 = studioUtils.generateRandomName('folder');
    let FOLDER_NAME_2 = studioUtils.generateRandomName('folder');
    const SITE_NAME = contentBuilder.generateRandomName('site');
    let SITE;

    it(`Preconditions: new system users (contributor and assignee) should be created via API`, async () => {
        // Do Log in with 'SU', navigate to 'cs' and create new user:
        await studioUtils.navigateToContentStudioApp();
        let userName = contentBuilder.generateRandomName('contributor');
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE];
        USER = contentBuilder.buildUser(userName, PASSWORD, contentBuilder.generateEmail(userName), roles);
        await studioUtils.createSystemUserViaApi(USER);
        // An assignee is required for a publish request, the user should be able to publish in the project:
        let assigneeName = contentBuilder.generateRandomName('assignee');
        let assigneeRoles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE, appConst.SYSTEM_ROLES.CM_ADMIN];
        ASSIGNEE = contentBuilder.buildUser(
            assigneeName,
            PASSWORD,
            contentBuilder.generateEmail(assigneeName),
            assigneeRoles,
        );
        await studioUtils.createSystemUserViaApi(ASSIGNEE);
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
    });

    it(`GIVEN SU is logged in AND project wizard dialog is opened WHEN the user has been added with 'Contributor' role AND 'Create Project' button has been clicked THEN new private project should be created`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        // 1. log in as 'SU' and navigate to 'Settings':
        await studioUtils.navigateToContentStudioApp();
        await studioUtils.openSettingsPanel();
        // 2.Open new project wizard:
        await settingsBrowsePanel.openProjectWizardDialog();
        let project = projectUtils.buildProject(
            null,
            appConst.PROJECT_ACCESS_MODE.PRIVATE,
            USER.displayName,
            null,
            PROJECT_DISPLAY_NAME,
        );
        await projectUtils.fillFormsWizardAndClickOnCreateButton(project);
        await settingsBrowsePanel.waitForNotificationMessage(PROJECT_DISPLAY_NAME);
        await studioUtils.saveScreenshot('project_contributor_created_1');
        // 3. Select the project and click on Edit button:
        await settingsBrowsePanel.clickOnRowByDisplayName(PROJECT_DISPLAY_NAME);
    });

    it(`Preconditions: 'Work in progress' folder, 'Ready for publishing' folder and a site should be added in the new project`, async () => {
        FOLDER_WORK_IN_PROGRESS = contentBuilder.buildFolder(FOLDER_NAME_1);
        FOLDER_READY_TO_PUBLISH = contentBuilder.buildFolder(FOLDER_NAME_2);
        // 1. log in as 'SU' and navigate to 'Settings':
        await studioUtils.navigateToContentStudioApp();
        await studioUtils.openProjectSelectionDialogAndSelectContext(PROJECT_DISPLAY_NAME);
        await studioUtils.doAddFolder(FOLDER_WORK_IN_PROGRESS);
        await studioUtils.doAddReadyFolder(FOLDER_READY_TO_PUBLISH);

        SITE = contentBuilder.buildSite(SITE_NAME, 'description', [appConst.APP_CONTENT_TYPES]);
        await studioUtils.doAddSite(SITE);
        // Do log out:
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
        await studioUtils.doLogout();
    });

    // Verifies: https://github.com/enonic/app-contentstudio/issues/1925
    // Page Controller should be disabled when an user has no permissions in a project (Contributor) #1925
    it(`GIVEN the user with 'Contributor' role is logged in WHEN existing site (controller is not selected) has been opened THEN the content form should be locked`, async () => {
        let contentWizardPanel = new ContentWizardPanel();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioCloseProjectSelectionDialog(USER.displayName, PASSWORD);
        await contentBrowsePanel.pause(1000);
        // 2. Open existing site(controller is not selected yet):
        await contentBrowsePanel.doubleClickOnRowByDisplayName(SITE.displayName);
        await studioUtils.doSwitchToNewWizard();
        await contentWizardPanel.waitForContentFormLocked();
    });

    it(`GIVEN the user with 'Contributor' role is logged in WHEN the project has been selected in 'Settings' panel THEN 'New', 'Edit' and 'Delete' buttons should be disabled`, async () => {
        // 1. Do log in with the user and navigate to 'Settings':
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await studioUtils.openSettingsPanel();
        let settingsBrowsePanel = new SettingsBrowsePanel();
        // 2. Click(select) on existing project:
        await settingsBrowsePanel.clickOnRowByDisplayName(PROJECT_DISPLAY_NAME);
        // 3. Verify that all buttons are disabled in the toolbar:
        await settingsBrowsePanel.waitForNewButtonDisabled();
        await settingsBrowsePanel.waitForEditButtonDisabled();
        await settingsBrowsePanel.waitForDeleteButtonDisabled();
    });

    // Verifies Compare Versions dialog - Revert button should be disabled for users with no modify permissions #1934
    // https://github.com/enonic/app-contentstudio/issues/1934
    // TODO bug  https://github.com/enonic/app-contentstudio/issues/11259
    it.skip(`GIVEN the user with 'Contributor' role is logged in AND existing folder is selected WHEN 'Created' version item has been expanded in Versions Widget in browse panel THEN 'Restore' button should be disabled`, async () => {
        let contentBrowseDetailsPanel = new ContentBrowseDetailsPanel();
        let browseVersionsWidget = new BrowseVersionsWidget();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select existing folder:
        await studioUtils.findAndSelectItem(FOLDER_WORK_IN_PROGRESS.displayName);
        // 3. open Versions Panel
        await contentBrowseDetailsPanel.openVersionHistory();
        // 4. Click on the first item in versions widget:
        await browseVersionsWidget.clickAndExpandVersionItemByHeader('Created');
        await studioUtils.saveScreenshot('revert_button_should_be_disabled1');
        // 5. Verify that Revert button in browse versions panel is disabled:
        await browseVersionsWidget.waitForRestoreButtonDisabled();
    });

    // Verifies Compare Versions dialog - Revert button should be disabled for users with no modify permissions #1934
    // https://github.com/enonic/app-contentstudio/issues/1934
    // // TODO bug  https://github.com/enonic/app-contentstudio/issues/11259
    it.skip(`GIVEN the user with 'Contributor' role is logged in AND existing folder is opened WHEN 'Created' version item has been expanded in Versions Widget in the wizard THEN 'Restore' button should be disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let contentWizard = new ContentWizardPanel();
        let wizardVersionsWidget = new WizardVersionsWidget();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Open existing folder:
        await contentBrowsePanel.doubleClickOnRowByDisplayName(FOLDER_READY_TO_PUBLISH.displayName);
        await studioUtils.doSwitchToNewWizard();
        // 3. open Versions Panel
        await contentWizard.openVersionsHistoryPanel();
        await studioUtils.saveScreenshot('revert_button_should_be_disabled2');
        // 4. Click on the first item in versions widget:
        await wizardVersionsWidget.clickAndExpandVersionItemByHeader('Created');
        // 5. Verify that 'Revert' button in wizard-versions panel is disabled:
        await wizardVersionsWidget.waitForRestoreButtonDisabled();
    });

    it(`GIVEN the user with 'Contributor' role is logged in WHEN 'Ready for publishing' folder has been selected THEN 'Open' button should be enabled AND 'New', 'Delete' buttons should be disabled AND 'Publish' should be the default action AND 'Create Issue' menu item should be enabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select existing folder(ready to publish):
        await studioUtils.findAndSelectItem(FOLDER_READY_TO_PUBLISH.displayName);
        // 3. Verify that Edit, New, Delete... buttons are disabled:
        await contentBrowsePanel.waitForOpenButtonEnabled();
        await contentBrowsePanel.waitForDeleteButtonDisabled();
        await contentBrowsePanel.waitForNewButtonDisabled();
        // 4. Verify that 'Publish' is the default action, it opens Publication Wizard for requesting as well:
        await contentBrowsePanel.waitForPublishButtonVisible();
        // 5. Open Publish Menu and verify that 'Create Issue' menu item is enabled for Contributor role:
        await contentBrowsePanel.openPublishMenu();
        await studioUtils.saveScreenshot('project_contributor_3');
        await contentBrowsePanel.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
    });

    // 'Publish' opens Publication Wizard for requesting as well, so it is enabled for users without 'Publish' permission:
    it(`GIVEN the user with 'Contributor' role is logged in WHEN 'Work in progress' folder has been selected THEN 'New', 'Delete' buttons should be disabled AND 'Create Issue' menu item should be enabled AND 'Publish now' button should not be displayed in Publication Wizard`, async () => {
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select existing folder(ready to publish):
        await studioUtils.findAndSelectItem(FOLDER_WORK_IN_PROGRESS.displayName);
        // 3. Verify that New, Archive buttons are disabled:
        await contentBrowsePanel.waitForOpenButtonEnabled();
        await contentBrowsePanel.waitForDeleteButtonDisabled();
        await contentBrowsePanel.waitForNewButtonDisabled();
        // 4. 'Publish' is the default action, click on it and open Publication Wizard:
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await studioUtils.saveScreenshot('project_contributor_10');
        // 5. The folder is 'In progress', so 'Publish now' button is not displayed, but publishing can be requested:
        let readiness = await itemsPublicationStep.getItemReadiness(FOLDER_WORK_IN_PROGRESS.displayName);
        assert.equal(readiness, 'In progress', "'In progress' should be displayed for the folder");
        await itemsPublicationStep.waitForPublishNowButtonNotDisplayed();
        await itemsPublicationStep.waitForNextButtonEnabled();
        await itemsPublicationStep.clickOnCloseButton();
        await itemsPublicationStep.waitForDialogClosed();
        // 6. Open Publish Menu and verify that 'Create Issue' menu item is enabled for Contributor role:
        await contentBrowsePanel.openPublishMenu();
        await contentBrowsePanel.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
    });

    it(`GIVEN the user with 'Contributor' role is logged in WHEN 'Ready for publishing' folder has been opened by double click THEN 'Delete' and 'Duplicate' buttons should be disabled in the wizard AND the content form should be locked`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let contentWizardPanel = new ContentWizardPanel();
        // 1. log in as the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await contentBrowsePanel.pause(1000);
        // 2. Do a Double click on existing folder(ready to publish):
        await contentBrowsePanel.doubleClickOnRowByDisplayName(FOLDER_READY_TO_PUBLISH.displayName);
        await studioUtils.doSwitchToNewWizard();
        // 3. Verify that Delete..., Duplicate.. buttons are disabled:
        await contentWizardPanel.waitForDeleteButtonDisabled();
        await contentWizardPanel.waitForDuplicateButtonDisabled();
        // 4. Verify that display name input is not clickable:
        await contentWizardPanel.waitForContentFormLocked();
    });

    it(`GIVEN the user with 'Contributor' role is logged in WHEN 'Work in progress' folder has been opened by double click THEN 'Publish' should be the default action in the wizard toolbar`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let contentWizardPanel = new ContentWizardPanel();
        // 1. Do log in with the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await contentBrowsePanel.pause(1000);
        // 2. Do a Double click on existing folder(status is Work in progress):
        await contentBrowsePanel.doubleClickOnRowByDisplayName(FOLDER_WORK_IN_PROGRESS.displayName);
        await studioUtils.doSwitchToNewWizard();
        await contentWizardPanel.pause(1000);
        // 3. Verify that 'Publish' is default action in publish menu:
        await contentWizardPanel.waitForPublishButtonDisplayed();
    });

    it(`GIVEN the user with 'Contributor' role has created a publish request for 'Ready for publishing' folder WHEN the request has been opened THEN 'Publish Now' button should be disabled in 'Request Details' dialog`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        let issueListDialog = new IssueListDialog();
        // 1. Do log in with the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select the folder and create new request in Publication Wizard:
        await studioUtils.findAndSelectItem(FOLDER_READY_TO_PUBLISH.displayName);
        await studioUtils.createPublishRequest('contributor request', ASSIGNEE.displayName);
        // 3. Click on issue-button and open the request:
        await contentBrowsePanel.clickOnShowIssuesListButton();
        await issueListDialog.waitForDialogOpened();
        await issueListDialog.clickOnIssue('contributor request');
        // 4. Verify that 'Request Details' dialog is loaded:
        await publishRequestDetailsDialog.waitForTabLoaded();
        // 5. Verify that 'Publish Now' button is disabled:
        await studioUtils.saveScreenshot('project_contributor_4');
        await publishRequestDetailsDialog.waitForPublishNowButtonDisabled();
    });

    it(`GIVEN the user with 'Contributor' role is logged in WHEN two folders have been selected THEN 'Duplicate' button should be disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Do log in with the user-contributor and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select 2 folders:
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(FOLDER_READY_TO_PUBLISH.displayName);
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(FOLDER_WORK_IN_PROGRESS.displayName);
        // 3. Verify that 'Duplicate' button is disabled:
        await contentBrowsePanel.waitForDuplicateButtonDisabled();
    });

    afterEach(async () => {
        let title = await studioUtils.getBrowser().getTitle();
        //Do not close the Login page:
        if (
            title.includes(appConst.CONTENT_STUDIO_TITLE) ||
            title.includes('Users') ||
            title.includes(appConst.TAB_TITLE_PART)
        ) {
            return await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
        }
    });
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
