/**
 * Created on 18.06.2020.  updated on 10.08.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const contentBuilder = require('../../libs/content.builder');
const studioUtils = require('../../libs/studio.utils.js');
const SettingsBrowsePanel = require('../../page_objects/project/settings.browse.panel');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const NewContentDialog = require('../../page_objects/browsepanel/new.content.dialog');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const PublishRequestDetailsDialog = require('../../page_objects/issue/publish.request.details.dialog');
const CreateRequestPublishDialog = require('../../page_objects/issue/create.request.publish.dialog');
const CreateTaskDialog = require('../../page_objects/issue/create.issue.dialog');
const IssueDetailsDialog = require('../../page_objects/issue/issue.details.dialog');
const IssueDetailsDialogAssigneesTab = require('../../page_objects/issue/issue.details.dialog.assignees.tab');
const appConst = require('../../libs/app_const');
const projectUtils = require('../../libs/project.utils');
const ProjectWizardDialogNameAndIdStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.name.id.step');
const ProjectWizardDialogAccessModeStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.access.mode.step');
const ProjectWizardDialogPermissionsStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.permissions.step');
const ProjectWizardDialogSummaryStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.summary.step');
const ProjectWizardDialogApplicationsStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.applications.step');
const LanguageAndParentProjectStep = require('../../page_objects/project/project-wizard-dialog/project.wizard.parent.project.step');
const ContentPublishDialog = require('../../page_objects/content.publish.dialog');
const IssueListDialog = require('../../page_objects/issue/issue.list.dialog');

describe(`project.owner.spec - tests for a user with 'Owner' role in a project: issues, Settings toolbar, creating and publishing content`, function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const PROJECT_DISPLAY_NAME = studioUtils.generateRandomName('proj');
    const FOLDER_NAME = studioUtils.generateRandomName('folder');
    const FOLDER_NAME_2 = studioUtils.generateRandomName('folder');
    let USER;
    let FOLDER_ISSUE;
    const PASSWORD = appConst.PASSWORD.MEDIUM;
    const TASK_TITLE = 'task for owner';

    it(`Preconditions: new system user should be created via API`, async () => {
        // Log in with 'SU', navigate to Content Studio and create new user:
        await studioUtils.navigateToContentStudioApp();
        let userName = contentBuilder.generateRandomName('owner');
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE];
        USER = contentBuilder.buildUser(userName, PASSWORD, contentBuilder.generateEmail(userName), roles);
        await studioUtils.createSystemUserViaApi(USER);
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
    });

    it(`GIVEN SU is logged in AND project wizard dialog is opened WHEN the user has been selected with 'Owner' role in Permissions step AND 'Create Project' button has been clicked THEN new private project should be created`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        let applicationsStep = new ProjectWizardDialogApplicationsStep();
        // 1. Log in with 'SU' and open 'Settings' panel:
        await studioUtils.navigateToContentStudioApp();
        await studioUtils.openSettingsPanel();
        // 2. Open Project Wizard Dialog and skip the parent project step:
        await projectUtils.clickOnNewAndOpenProjectWizardDialog();
        let languageAndParentProjectStep = new LanguageAndParentProjectStep();
        await languageAndParentProjectStep.waitForLoaded();
        await languageAndParentProjectStep.clickOnNextButton();
        let nameAndIdStep = new ProjectWizardDialogNameAndIdStep();
        await nameAndIdStep.waitForLoaded();
        // 3. Fill in the name input and go to the 'Access Mode' step:
        await nameAndIdStep.typeDisplayName(PROJECT_DISPLAY_NAME);
        await nameAndIdStep.clickOnNextButton();
        let accessModeStep = new ProjectWizardDialogAccessModeStep();
        await accessModeStep.waitForLoaded();
        // 4. Select 'Private' access mode and go to the 'Permissions' step:
        await accessModeStep.clickOnAccessModeRadio('Private');
        await accessModeStep.clickOnNextButton();
        let permissionsStep = new ProjectWizardDialogPermissionsStep();
        await permissionsStep.waitForLoaded();
        // 5. Select the user in the principal-selector (default role):
        await permissionsStep.selectProjectAccessRole(USER.displayName);
        // 6. Change the role of the user to 'Owner':
        await permissionsStep.updateUserAccessRole(USER.displayName, appConst.PROJECT_ROLES.OWNER);
        // 7. Click on 'Next' button, skip the 'Applications' step if it is displayed:
        await permissionsStep.clickOnNextButton();
        if (await applicationsStep.isLoaded()) {
            await applicationsStep.clickOnNextButton();
        }
        // 8. Click on 'Create Project' button in the 'Summary' step and wait for the notification message:
        let summaryStep = new ProjectWizardDialogSummaryStep();
        await summaryStep.waitForLoaded();
        await summaryStep.clickOnCreateProjectButton();
        await summaryStep.waitForDialogClosed();
        await settingsBrowsePanel.waitForNotificationMessage();
        // Log out:
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
        await studioUtils.doLogout();
    });

    // Verifies https://github.com/enonic/xp/issues/8139 Users with Owner or Editor roles can not be assigned to issues
    it(`GIVEN SU is logged in AND new folder is added in the project WHEN new issue has been created and assigned to the user with 'Owner' role THEN 'Issue created' message should appear AND the user should be displayed in Assignees tab`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let createTaskDialog = new CreateTaskDialog();
        let issueDetailsDialog = new IssueDetailsDialog();
        let issueDetailsDialogAssigneesTab = new IssueDetailsDialogAssigneesTab();
        FOLDER_ISSUE = contentBuilder.buildFolder(FOLDER_NAME_2);
        // 1. Log in with 'SU' and select the project context:
        await studioUtils.navigateToContentStudioApp();
        await contentBrowsePanel.selectContext(PROJECT_DISPLAY_NAME);
        // 2. Add new 'Ready for publishing' folder, select it and open 'Create Issue' dialog:
        await studioUtils.doAddReadyFolder(FOLDER_ISSUE);
        await contentBrowsePanel.clickOnCheckboxAndSelectRowByName(FOLDER_NAME_2);
        await contentBrowsePanel.openPublishMenuAndClickOnCreateIssue();
        await createTaskDialog.typeTitle(TASK_TITLE);
        // 3. Select the user with 'Owner' role in Assignees selector:
        await createTaskDialog.selectUserInAssignees(USER.displayName);
        await studioUtils.saveScreenshot('project_owner_1_1');
        // 4. Click on 'Create Issue' button and verify the notification message:
        await createTaskDialog.clickOnCreateIssueButton();
        let message = await contentBrowsePanel.waitForNotificationMessage();
        assert.equal(message, appConst.NOTIFICATION_MESSAGES.ISSUE_CREATED_MESSAGE);
        // 5. Open 'Assignees' tab in Issue Details dialog and verify the selected user:
        await issueDetailsDialog.clickOnAssigneesTabBarItem();
        await studioUtils.saveScreenshot('project_owner_assignees_tab');
        let actualUsers = await issueDetailsDialogAssigneesTab.getSelectedUsers();
        assert.equal(actualUsers[0], USER.displayName, 'Expected user should be present in Assignees tab');
        // Log out:
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
        await studioUtils.doLogout();
    });

    // Verifies https://github.com/enonic/xp/issues/8139 Users with Owner or Editor roles can not be assigned to issues
    it(`WHEN the user with 'Owner' role is logged in THEN 'Assigned to Me' label should be displayed in the issues button in the browse toolbar`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        // 1. Log in with the user-owner and navigate to 'Content Studio':
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await contentBrowsePanel.pause(1000);
        await studioUtils.saveScreenshot('has_assigned_issues_icon');
        // 2. Verify that the user has an assigned issue ('Assigned to Me' should be displayed in the toolbar):
        let hasAssignedIssues = await contentBrowsePanel.hasAssignedIssues();
        assert.ok(hasAssignedIssues, `'Assigned to me' label should be displayed in the issues button`);
    });

    it(`GIVEN the user with 'Owner' role is logged in WHEN the project has been selected in 'Settings' panel THEN 'New' and 'Delete' buttons should be disabled (an owner can not create or delete projects) AND 'Edit' button should be enabled`, async () => {
        // 1. Log in with the user-owner and navigate to 'Settings':
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await studioUtils.openSettingsPanel();
        let settingsBrowsePanel = new SettingsBrowsePanel();
        // 2. Select the project:
        await settingsBrowsePanel.clickOnRowByDisplayName(PROJECT_DISPLAY_NAME);
        await studioUtils.saveScreenshot('project_owner_1_2');
        // 3. Verify that 'New' button is disabled in the toolbar:
        await settingsBrowsePanel.waitForNewButtonDisabled();
        // 4. 'Edit' button should be enabled:
        await settingsBrowsePanel.waitForEditButtonEnabled();
        // 5. 'Delete' button should be disabled (deleting a project is not allowed for users with 'Owner' role):
        await settingsBrowsePanel.waitForDeleteButtonDisabled();
    });

    it(`GIVEN the user with 'Owner' role is logged in WHEN 'New Content' dialog has been opened THEN only 'Folder', 'Shortcut' and 'Site' content types should be available`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let newContentDialog = new NewContentDialog();
        // 1. Log in with the user-owner and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await contentBrowsePanel.waitForNewButtonEnabled();
        // 2. Click on 'New...' button:
        await contentBrowsePanel.clickOnNewButton();
        await newContentDialog.waitForOpened();
        let items = await newContentDialog.getItemsInAllTab();
        await studioUtils.saveScreenshot('project_owner_3');
        // 3. Verify that only 'Folder', 'Shortcut' and 'Site' are available for 'Owner' role:
        assert.equal(items.length, 3, 'Three items should be available for Owner');
        assert.ok(items.includes('Folder'), 'Folder is allowed for creating');
        assert.ok(items.includes('Shortcut'), 'Shortcut is allowed for creating');
        assert.ok(items.includes('Site'), 'Site is allowed for creating');
    });

    // Verifies that a user with 'Owner' role can mark a content as ready and gets the language selector in 'Edit Settings' dialog
    it(`GIVEN the user with 'Owner' role is logged in WHEN new folder has been saved THEN 'Mark as Ready' button should be displayed in the wizard AND the language selector should be displayed AND the user should be the owner in 'Edit Settings' dialog`, async () => {
        let contentWizard = new ContentWizard();
        // 1. Log in with the user-owner and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Open folder-wizard and save new folder:
        await studioUtils.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizard.typeDisplayName(FOLDER_NAME);
        await studioUtils.saveScreenshot('project_owner_4');
        await contentWizard.waitAndClickOnSave();
        await studioUtils.saveScreenshot('project_owner_5');
        // 3. Verify that 'Mark as Ready' button is available in the wizard:
        await contentWizard.waitForMarkAsReadyButtonVisible();
        // 4. Open 'Edit Settings' dialog, verify the language selector and the selected owner:
        await contentWizard.openDetailsWidget();
        let editSettingsDialog = await studioUtils.openEditSettingDialog();
        let isVisible = await editSettingsDialog.isLanguageOptionsFilterVisible();
        assert.ok(isVisible, 'Language comboBox should be visible for Owner role');
        let actualOwner = await editSettingsDialog.getSelectedOwner();
        assert.equal(actualOwner, USER.displayName, 'Expected Owner should be selected in Settings form');
    });

    // Verifies that a user with 'Owner' role can publish content:
    it(`GIVEN the user with 'Owner' role is logged in WHEN existing folder has been marked as ready in 'Publish' dialog THEN 'Publish' button should be displayed AND 'Create Issue', 'Request Publishing' menu items should be enabled AND 'Publish Tree' should be disabled`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let contentPublishDialog = new ContentPublishDialog();
        // 1. Log in with the user-owner and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        await studioUtils.findAndSelectItem(FOLDER_NAME);
        // 2. Click on 'Publish...' in browse panel, mark the folder as ready in 'Publish' dialog then close the dialog:
        await studioUtils.openPublishDialogAndMarkAsReady();
        await contentPublishDialog.waitForDialogOpened();
        await contentPublishDialog.clickOnCloseButton();
        await contentPublishDialog.waitForDialogClosed();
        await studioUtils.saveScreenshot('project_owner_6');
        // 3. Open Publish Menu:
        await contentBrowsePanel.openPublishMenu();
        await studioUtils.saveScreenshot('project_owner_7');
        // 4. Verify that 'Create Issue' and 'Request Publishing' menu items are enabled for Owner role:
        await contentBrowsePanel.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.CREATE_ISSUE);
        await contentBrowsePanel.waitForPublishMenuItemEnabled(appConst.PUBLISH_MENU.REQUEST_PUBLISH);
        // 5. Verify that 'Publish' button is displayed:
        await contentBrowsePanel.waitForPublishButtonVisible();
        // 6. Verify that 'Publish Tree' menu item is disabled, because the folder has no children:
        await contentBrowsePanel.waitForPublishMenuItemDisabled(appConst.PUBLISH_MENU.PUBLISH_TREE);
    });

    // Verifies that a user with 'Owner' role can publish content in 'Request Details' dialog - 'Publish Now' button should be enabled.
    // Request Details Dialog - Publish Now button is not displayed when content is ready for publishing #3177
    // https://github.com/enonic/app-contentstudio/issues/3177
    it(`GIVEN the user with 'Owner' role has created a publish request for the folder WHEN the request has been opened AND 'Publish Now' button has been clicked THEN the dialog should be closed AND the folder should be 'Online'`, async () => {
        let contentBrowsePanel = new ContentBrowsePanel();
        let createRequestPublishDialog = new CreateRequestPublishDialog();
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        let issueListDialog = new IssueListDialog();
        // 1. Log in with the user-owner and navigate to Content Browse Panel:
        await studioUtils.navigateToContentStudioApp(USER.displayName, PASSWORD);
        // 2. Select the folder and open 'Request Publishing' dialog:
        await studioUtils.findAndSelectItem(FOLDER_NAME);
        await contentBrowsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.REQUEST_PUBLISH);
        await createRequestPublishDialog.waitForDialogLoaded();
        await createRequestPublishDialog.typeInTitleInput('owner request');
        // 3. Click on 'Create Request' button:
        await createRequestPublishDialog.clickOnCreateRequestButton();
        // 4. Wait until the dialog is closed:
        await publishRequestDetailsDialog.waitForClosed();
        // 5. Click on the issues button, filter by 'Publish requests' and open the request:
        await contentBrowsePanel.clickOnShowIssuesListButton();
        await issueListDialog.waitForDialogOpened();
        await issueListDialog.selectTypeFilterOption(appConst.ISSUE_LIST_TYPE_FILTER.PUBLISH_REQUESTS);
        await issueListDialog.clickOnIssue('owner request');
        // 6. Verify that 'Request Details' dialog is loaded:
        await publishRequestDetailsDialog.waitForTabLoaded();
        // 7. Verify that 'Publish Now' button is enabled:
        await studioUtils.saveScreenshot('project_owner_8');
        await publishRequestDetailsDialog.waitForPublishNowButtonEnabled();
        // 8. Click on 'Publish Now' button:
        await publishRequestDetailsDialog.clickOnPublishNowButton();
        // 9. Verify that the modal dialog is closed:
        await publishRequestDetailsDialog.waitForClosed();
        await studioUtils.saveScreenshot('project_owner_9');
        // 10. Verify that the folder gets 'Online':
        let actualStatus = await contentBrowsePanel.getContentStatus(FOLDER_NAME);
        assert.equal(actualStatus, 'Online', "the folder should be 'Online'");
    });

    afterEach(async () => {
        let title = await studioUtils.getBrowser().getTitle();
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
