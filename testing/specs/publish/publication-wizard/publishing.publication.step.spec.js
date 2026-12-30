/**
 * Created on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../../libs/WebDriverHelper');
const appConst = require('../../../libs/app_const');
const studioUtils = require('../../../libs/studio.utils.js');
const projectUtils = require('../../../libs/project.utils');
const contentBuilder = require('../../../libs/content.builder');
const ContentBrowsePanel = require('../../../page_objects/browsepanel/content.browse.panel');
const SettingsBrowsePanel = require('../../../page_objects/project/settings.browse.panel');
const ItemsPublicationStep = require('../../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../../page_objects/publication-wizard/publishing.publication.step');

describe("publishing.publication.step.spec: tests for '2. Publishing' step in Publication Wizard", function () {
    this.timeout(appConst.SUITE_TIMEOUT);

    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    const PASSWORD = appConst.PASSWORD.MEDIUM;
    const PROJECT_DISPLAY_NAME = studioUtils.generateRandomName('project');
    const DATE_IN_PAST = '2020-01-01 12:00';
    const DATE_IN_FUTURE = '2099-01-01 12:00';
    const ONLINE_FROM_IN_PAST_MESSAGE = 'Online From cannot be in the past';
    let TEST_FOLDER;
    let PROJECT_FOLDER;
    let ASSIGNEE;
    let CONTRIBUTOR;

    // Selects the folder in the grid, opens Publication Wizard and goes to the second step:
    async function openPublishingStep(folder) {
        let contentBrowsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.findAndSelectItem(folder.displayName);
        await contentBrowsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
    }

    it(`GIVEN 'Ready for publishing' folder is selected WHEN 'Publishing' step has been opened THEN 'Scheduled publish' and 'Assign to' checkboxes should not be selected AND 'Description' should be optional AND 'Next' button should be enabled`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // Precondition: 'Ready for publishing' folder is created via API:
        TEST_FOLDER = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.doAddReadyFolderByApi(TEST_FOLDER);
        // 1. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(TEST_FOLDER);
        await studioUtils.saveScreenshot('publication_wizard_publishing_step');
        // 2. Verify that both checkboxes are displayed and not selected:
        let isSelected = await publishingPublicationStep.isScheduledPublishCheckboxSelected();
        assert.equal(isSelected, false, "'Scheduled publish' checkbox should not be selected by default");
        isSelected = await publishingPublicationStep.isAssignToCheckboxSelected();
        assert.equal(isSelected, false, "'Assign to' checkbox should not be selected by default");
        // 3. Verify that 'Title' input is not displayed:
        await publishingPublicationStep.waitForTitleInputNotDisplayed();
        // 4. Verify that 'Description' is optional, 'Next' button is enabled when the input is empty:
        let label = await publishingPublicationStep.getCommentLabel();
        assert.equal(label, 'Description', "'Description' should not be required");
        await publishingPublicationStep.waitForNextButtonEnabled();
        // 5. Verify that a text can be typed in 'Description' input:
        await publishingPublicationStep.typeTextInCommentInput('Test comment');
        let result = await publishingPublicationStep.getTextInCommentInput();
        assert.equal(result, 'Test comment', "Expected text should be present in 'Description' input");
        // 6. Verify that 'Next' button remains enabled:
        await publishingPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN 'Publishing' step is opened WHEN 'Scheduled publish' checkbox has been selected THEN 'Online from' and 'Expires' inputs should be displayed AND 'Next' button gets disabled`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(TEST_FOLDER);
        await publishingPublicationStep.waitForNextButtonEnabled();
        // 2. Click on 'Scheduled publish' checkbox:
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await studioUtils.saveScreenshot('publication_wizard_scheduled_publish_selected');
        let isSelected = await publishingPublicationStep.isScheduledPublishCheckboxSelected();
        assert.ok(isSelected, "'Scheduled publish' checkbox should be selected");
        // 3. Verify that date inputs get visible:
        await publishingPublicationStep.waitForScheduleInputsDisplayed();
        // 4. Verify that 'Next' button gets disabled:
        await publishingPublicationStep.waitForNextButtonDisabled();
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected AND 'Online from' is in the future WHEN 'Description' is empty THEN 'Description' should be required AND 'Next' button should be disabled until the description is typed`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(TEST_FOLDER);
        // 2. Click on 'Scheduled publish' checkbox and type a valid date:
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await publishingPublicationStep.typeInOnlineFrom(DATE_IN_FUTURE);
        await studioUtils.saveScreenshot('publication_wizard_description_required');
        // 3. Verify that 'Description' gets required:
        let label = await publishingPublicationStep.getCommentLabel();
        assert.equal(label, 'Description (Required)', "'Description' should be required");
        // 4. Verify that 'Next' button is disabled because the description is empty:
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 5. Type a description, 'Next' button gets enabled:
        await publishingPublicationStep.typeTextInCommentInput('Test description');
        await publishingPublicationStep.waitForNextButtonEnabled();
    });

    it(`GIVEN 'Scheduled publish' checkbox is selected AND 'Description' is filled WHEN a date in the past has been typed in 'Online from' THEN validation message should be displayed AND 'Next' button should be disabled`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(TEST_FOLDER);
        // 2. Click on 'Scheduled publish' checkbox and fill in the required description:
        await publishingPublicationStep.clickOnScheduledPublishCheckbox();
        await publishingPublicationStep.typeTextInCommentInput('Test description');
        // 3. Type a date in the past:
        await publishingPublicationStep.typeInOnlineFrom(DATE_IN_PAST);
        await studioUtils.saveScreenshot('publication_wizard_online_from_in_past');
        // 4. Verify the validation message:
        let message = await publishingPublicationStep.getOnlineFromValidationMessage();
        assert.equal(message, ONLINE_FROM_IN_PAST_MESSAGE, "Expected message should be displayed for 'Online from'");
        // 5. Verify that 'Next' button is disabled:
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 6. Type a date in the future, the message gets hidden and 'Next' button gets enabled:
        await publishingPublicationStep.typeInOnlineFrom(DATE_IN_FUTURE);
        await publishingPublicationStep.waitForOnlineFromValidationMessageNotDisplayed();
        await publishingPublicationStep.waitForNextButtonEnabled();
    });

    it(`Precondition: assignee and contributor users should be created via API`, async () => {
        await studioUtils.navigateToContentStudioApp();
        // The assignee should be able to publish in the 'Default' project:
        let assigneeName = contentBuilder.generateRandomName('assignee');
        let assigneeRoles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE, appConst.SYSTEM_ROLES.CM_ADMIN];
        ASSIGNEE = contentBuilder.buildUser(
            assigneeName,
            PASSWORD,
            contentBuilder.generateEmail(assigneeName),
            assigneeRoles,
        );
        await studioUtils.createSystemUserViaApi(ASSIGNEE);
        // The contributor gets the role in the project later, in the project wizard:
        let contributorName = contentBuilder.generateRandomName('contributor');
        let contributorRoles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE];
        CONTRIBUTOR = contentBuilder.buildUser(
            contributorName,
            PASSWORD,
            contentBuilder.generateEmail(contributorName),
            contributorRoles,
        );
        await studioUtils.createSystemUserViaApi(CONTRIBUTOR);
    });

    it(`GIVEN 'Publishing' step is opened WHEN 'Assign to' checkbox has been selected THEN 'Title' input gets visible AND 'Next' button should be disabled until an assignee and a title are set`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.navigateToContentStudioApp();
        // 1. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(TEST_FOLDER);
        await publishingPublicationStep.waitForTitleInputNotDisplayed();
        // 2. Click on 'Assign to' checkbox:
        await publishingPublicationStep.clickOnAssignToCheckbox();
        // 3. Verify that the assignee selector and the required 'Title' get visible:
        await publishingPublicationStep.waitForAssigneesInputDisplayed();
        await publishingPublicationStep.waitForTitleInputDisplayed();
        let label = await publishingPublicationStep.getTitleLabel();
        assert.equal(label, 'Title (Required)', "'Title' should be required");
        await studioUtils.saveScreenshot('publication_wizard_assign_to_selected');
        // 4. Verify that 'Next' button is disabled, the assignee and the title are not set:
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 5. Select the assignee, 'Next' button remains disabled because the title is empty:
        await publishingPublicationStep.selectUserInAssignees(ASSIGNEE.displayName);
        let assignees = await publishingPublicationStep.getSelectedAssignees();
        assert.deepEqual(assignees, [ASSIGNEE.displayName], 'Expected user should be selected in Assignees');
        await publishingPublicationStep.waitForNextButtonDisabled();
        // 6. Type the title, 'Next' button gets enabled:
        await publishingPublicationStep.typeTextInTitleInput('Test request');
        await studioUtils.saveScreenshot('publication_wizard_assignee_and_title_set');
        await publishingPublicationStep.waitForNextButtonEnabled();
        // 7. Remove the assignee, 'Next' button gets disabled again:
        await publishingPublicationStep.clickOnRemoveAssigneeIcon(ASSIGNEE.displayName);
        await publishingPublicationStep.waitForNextButtonDisabled();
    });

    it(`Precondition: new project with the contributor and 'Ready for publishing' folder should be created`, async () => {
        let settingsBrowsePanel = new SettingsBrowsePanel();
        await studioUtils.navigateToContentStudioApp();
        // 1. Create new private project, the user gets the default role - 'Contributor':
        await studioUtils.openSettingsPanel();
        await settingsBrowsePanel.openProjectWizardDialog();
        let project = projectUtils.buildProject(
            null,
            appConst.PROJECT_ACCESS_MODE.PRIVATE,
            CONTRIBUTOR.displayName,
            null,
            PROJECT_DISPLAY_NAME,
        );
        await projectUtils.fillFormsWizardAndClickOnCreateButton(project);
        await settingsBrowsePanel.waitForNotificationMessage(PROJECT_DISPLAY_NAME);
        // 2. Add new 'Ready for publishing' folder in the project:
        PROJECT_FOLDER = contentBuilder.buildFolder(contentBuilder.generateRandomName('folder'));
        await studioUtils.openProjectSelectionDialogAndSelectContext(PROJECT_DISPLAY_NAME);
        await studioUtils.doAddReadyFolder(PROJECT_FOLDER);
        // 3. Do log out:
        await studioUtils.doCloseAllWindowTabsAndNavigateToHome();
        await studioUtils.doLogout();
    });

    it(`GIVEN user with 'Contributor' role is logged in WHEN 'Publishing' step has been opened THEN required 'Assign to' and 'Title' should be displayed without checkboxes AND 'Next' button should be disabled`, async () => {
        let publishingPublicationStep = new PublishingPublicationStep();
        // 1. Log in as the contributor, this user can only request publishing:
        await studioUtils.navigateToContentStudioApp(CONTRIBUTOR.displayName, PASSWORD);
        // 2. Select the folder and go to the 'Publishing' step:
        await openPublishingStep(PROJECT_FOLDER);
        await studioUtils.saveScreenshot('publication_wizard_request_only_user');
        // 3. Verify that 'Assign to' is required and displayed without the checkbox:
        await publishingPublicationStep.waitForAssignToCheckboxNotDisplayed();
        await publishingPublicationStep.waitForAssigneesInputDisplayed();
        let label = await publishingPublicationStep.getRequiredAssignToLabel();
        assert.equal(label, 'Assign to (Required)', "'Assign to' should be required");
        // 4. Verify that 'Title' is displayed and required:
        await publishingPublicationStep.waitForTitleInputDisplayed();
        label = await publishingPublicationStep.getTitleLabel();
        assert.equal(label, 'Title (Required)', "'Title' should be required");
        // 5. Verify that 'Next' button is disabled, the assignee and the title are not set:
        await publishingPublicationStep.waitForNextButtonDisabled();
    });

    // There is no 'beforeEach' with the login, the last test logs in as another user
    afterEach(() => studioUtils.doCloseAllWindowTabsAndNavigateToHome());
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
