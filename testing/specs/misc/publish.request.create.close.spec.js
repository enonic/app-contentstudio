/**
 * Created on 12.12.2019. updated on 16.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const appConst = require('../../libs/app_const');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const ContentBrowsePanel = require('../../page_objects/browsepanel/content.browse.panel');
const IssueListDialog = require('../../page_objects/issue/issue.list.dialog');
const PublishRequestDetailsDialog = require('../../page_objects/issue/publish.request.details.dialog');
const ItemsPublicationStep = require('../../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../../page_objects/publication-wizard/publishing.publication.step');
const IssueDetailsDialogCommentsTab = require('../../page_objects/issue/issue.details.dialog.comments.tab');

describe('publish.request.create.close.spec - creates a publish request in Publication Wizard, then closes and reopens this request', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let TEST_FOLDER1;
    let ASSIGNEE;
    const REQ_TITLE = contentBuilder.generateRandomName('req');

    it(`Precondition: new user should be created via API`, async () => {
        // An assignee is required for a publish request, the user should be able to publish in the 'Default' project:
        let userName = contentBuilder.generateRandomName('assignee');
        let roles = [appConst.SYSTEM_ROLES.ADMIN_CONSOLE, appConst.SYSTEM_ROLES.CM_ADMIN];
        ASSIGNEE = contentBuilder.buildUser(
            userName,
            appConst.PASSWORD.MEDIUM,
            contentBuilder.generateEmail(userName),
            roles,
        );
        await studioUtils.createSystemUserViaApi(ASSIGNEE);
    });

    it(`GIVEN new folder(Ready to Publish) is added and selected WHEN new Publish Request has been created in Publication Wizard THEN the request should be present in Issues List AND it can be opened in 'Request Details' dialog`, async () => {
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        let issueListDialog = new IssueListDialog();
        let browsePanel = new ContentBrowsePanel();
        let displayName = contentBuilder.generateRandomName('folder');
        TEST_FOLDER1 = contentBuilder.buildFolder(displayName);
        // 1.Select existing folder:
        await studioUtils.doAddReadyFolder(TEST_FOLDER1);
        await studioUtils.findAndSelectItem(TEST_FOLDER1.displayName);
        // 2. Create new 'Publish Request' in Publication Wizard:
        await studioUtils.createPublishRequest(REQ_TITLE, ASSIGNEE.displayName);
        let message = await browsePanel.waitForNotificationMessage();
        assert.equal(
            message,
            appConst.NOTIFICATION_MESSAGES.REQUEST_CREATED_MESSAGE,
            "'New publish request created successfully' message should appear",
        );
        // 3. Verify that Request Details dialog is not opened after creating the request:
        await publishRequestDetailsDialog.waitForClosed();
        await publishRequestDetailsDialog.pause(500);
        // 4. Open Request Details dialog and verify the control elements:
        await studioUtils.openIssuesListDialog();
        await issueListDialog.selectTypeFilterOption(appConst.ISSUE_LIST_TYPE_FILTER.PUBLISH_REQUESTS);
        await issueListDialog.clickOnIssue(REQ_TITLE);
        await publishRequestDetailsDialog.waitForTabLoaded();
        // 5. Expected buttons should be present:
        await publishRequestDetailsDialog.waitForPublishNowButtonEnabled();
        let result = await publishRequestDetailsDialog.getMainItemPath();
        // 6. Expected content should be present in main items-to-publish:
        assert.ok(
            result.includes('/' + TEST_FOLDER1.displayName),
            'Expected item to publish should be present in the dialog',
        );
    });

    // Verifies - Request Content Publish Dialog - roles should be filtered in Assignees -options #1312
    it(`GIVEN existing folder(Ready to Publish) AND 'Publishing' step is opened in Publication Wizard WHEN a role name has been typed in the assignees filter THEN roles should not be present in the assignees options`, async () => {
        let browsePanel = new ContentBrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        let publishingPublicationStep = new PublishingPublicationStep();
        await studioUtils.findAndSelectItem(TEST_FOLDER1.displayName);
        // 1. Open Publication Wizard and go to the 'Publishing' step:
        await browsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnNextButton();
        await publishingPublicationStep.waitForLoaded();
        // 2. Select 'Assign to' checkbox and type the role name in the Assignees filter input:
        await publishingPublicationStep.clickOnAssignToCheckbox();
        await publishingPublicationStep.typeTextInAssigneesFilterInput('Authenticated');
        // 3. 'No results' is expected, so an empty array is returned:
        let options = await publishingPublicationStep.getOptionsInAssigneesDropdownList();
        await studioUtils.saveScreenshot('PublishRequest_AssigneesOptions');
        assert.ok(options.includes('Authenticated') === false, 'Roles should not be present in the assignees options');
    });

    it(`GIVEN existing Publish Request WHEN Request Details dialog is opened AND 'Publish Now' button has been pressed THEN modal dialog closes and this request closes`, async () => {
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        let issueListDialog = new IssueListDialog();
        let browsePanel = new ContentBrowsePanel();
        // 1. Open 'Issues List' modal dialog:
        await studioUtils.openIssuesListDialog();
        // 2. Filter by 'Publish Requests' and click on the request:
        await issueListDialog.selectTypeFilterOption(appConst.ISSUE_LIST_TYPE_FILTER.PUBLISH_REQUESTS);
        await issueListDialog.clickOnIssue(REQ_TITLE);
        await publishRequestDetailsDialog.waitForTabLoaded();
        // 3. Click on 'Publish Now' button:
        await publishRequestDetailsDialog.clickOnPublishNowButton();
        await publishRequestDetailsDialog.waitForClosed();
        // 4. Verify the notification messages:
        let expectedMsg1 = appConst.NOTIFICATION_MESSAGES.REQUEST_HAS_BEEN_CLOSED;
        let expectedMsg2 = appConst.itemPublishedNotificationMessage(TEST_FOLDER1.displayName);
        // Item "...." is published.
        await browsePanel.waitForExpectedNotificationMessage(expectedMsg1);
        await browsePanel.waitForExpectedNotificationMessage(expectedMsg2);
    });

    it(`GIVEN issues list dialog is opened AND navigated to closed issues-tab WHEN existing closed request has been reopened THEN the request gets 'Open' AND 'no items to publish' should appear`, async () => {
        let browsePanel = new ContentBrowsePanel();
        let issueListDialog = new IssueListDialog();
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        await studioUtils.openIssuesListDialog();
        // 1. Click on the request and open Request Details dialog:
        await issueListDialog.clickOnClosedTabButton();
        await issueListDialog.clickOnIssue(REQ_TITLE);
        await publishRequestDetailsDialog.waitForTabLoaded();
        await publishRequestDetailsDialog.clickOnStatusSelectorMenu();
        // 2. Click on "Open" menu item:
        await publishRequestDetailsDialog.clickOnOpenMenuOptionItem();
        let expectedMsg1 = appConst.NOTIFICATION_MESSAGES.THIS_PUBLISH_REQUEST_OPEN;
        await browsePanel.waitForExpectedNotificationMessage(expectedMsg1);
        await studioUtils.saveScreenshot('request_reopened');
        // 3. 'Open' label should appear in the status selector:
        let actualStatus = await publishRequestDetailsDialog.getCurrentStatusInStatusSelector();
        // TODO
        assert.equal(actualStatus, 'Open', "'Open' status should be displayed in status selector button");
        //let result = await publishRequestDetailsDialog.isNoActionLabelPresent();
        // 4. `No items to publish' should be displayed:
        //assert.ok(result, `No items to publish' should be displayed, because all items are published`);
    });

    it(`GIVEN existing 'Open' request WHEN text in comments-area has been typed THEN 'Comment & Close Request' button gets visible`, async () => {
        let issueListDialog = new IssueListDialog();
        let issueDetailsDialogCommentsTab = new IssueDetailsDialogCommentsTab();
        let publishRequestDetailsDialog = new PublishRequestDetailsDialog();
        await studioUtils.openIssuesListDialog();
        // 1. Click on the request and open 'Request Details' dialog:
        await issueListDialog.clickOnIssue(REQ_TITLE);
        await publishRequestDetailsDialog.waitForTabLoaded();
        // 2. Click on 'Comments' tab:
        await publishRequestDetailsDialog.clickOnCommentsTabItem();
        await issueDetailsDialogCommentsTab.typeComment('my comment');
        await issueDetailsDialogCommentsTab.clickOnCommentButton();
        // 3. Verify that 'Comment' button gets disabled:
        await studioUtils.saveScreenshot('request_commented');
        await issueDetailsDialogCommentsTab.waitForCommentButtonDisabled();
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
