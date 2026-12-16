/**
 * Created on 12/2/2017.
 */
const HomePage = require('../page_objects/home.page');
const LoginPage = require('../page_objects/login.page');
const BrowsePanel = require('../page_objects/browsepanel/content.browse.panel');
const FilterPanel = require('../page_objects/browsepanel/content.filter.panel');
const appConst = require('./app_const');
const { BUTTONS, COMMON } = require('./elements');
const NewContentDialog = require('../page_objects/browsepanel/new.content.dialog');
const ContentWizardPanel = require('../page_objects/wizardpanel/content.wizard.panel');
const webDriverHelper = require('./WebDriverHelper');
const IssueListDialog = require('../page_objects/issue/issue.list.dialog');
const CreateIssueDialog = require('../page_objects/issue/create.issue.dialog');
const DeleteContentDialog = require('../page_objects/delete.content.dialog');
const InsertLinkDialog = require('../page_objects/wizardpanel/html-area/insert.link.modal.dialog.cke');
const ItemsPublicationStep = require('../page_objects/publication-wizard/items.publication.step');
const PublishingPublicationStep = require('../page_objects/publication-wizard/publishing.publication.step');
const SummaryPublicationStep = require('../page_objects/publication-wizard/summary.publication.step');
const BrowseContextWindowPanel = require('../page_objects/browsepanel/detailspanel/browse.context.window.panel');
const BrowseDependenciesWidget = require('../page_objects/browsepanel/detailspanel/browse.dependencies.widget');
const ContentUnpublishDialog = require('../page_objects/content.unpublish.dialog');
const ProjectSelectionDialog = require('../page_objects/project/project.selection.dialog');
const SettingsBrowsePanel = require('../page_objects/project/settings.browse.panel');
const ConfirmationDialog = require('../page_objects/confirmation.dialog');
const ContentBrowsePanel = require('../page_objects/browsepanel/content.browse.panel');
const ConfirmValueDialog = require('../page_objects/confirm.content.delete.dialog');
const WizardDependenciesWidget = require('../page_objects/wizardpanel/details/wizard.dependencies.widget');
const WizardContextPanel = require('../page_objects/wizardpanel/details/wizard.context.window.panel');
const fs = require('fs');
const path = require('path');
const DetailsWidgetInfoSection = require('../page_objects/browsepanel/detailspanel/details.widget.info.section');
const EditSettingDialog = require('../page_objects/details_panel/edit.settings.dialog');
const InsertLinkDialogContentPanel = require('../page_objects/wizardpanel/html-area/insert.link.modal.dialog.content.panel');
const InsertLinkDialogUrlPanel = require('../page_objects/wizardpanel/html-area/insert.link.modal.dialog.url.panel');
const PageInspectionPanel = require('../page_objects/wizardpanel/liveform/inspection/page.inspection.panel');
const LiveFormPanel = require('../page_objects/wizardpanel/liveform/live.form.panel');

// Users GraphQL API detected by resolveUsersApi(), cached for the whole test run
let usersApi = null;

module.exports = {
    getBrowser() {
        if (typeof browser !== 'undefined') {
            return browser;
        } else {
            return webDriverHelper.browser;
        }
    },

    async setTextInCKE(id, text) {
        let script = `CKEDITOR.instances['${id}'].setData('${text}')`;
        await this.getBrowser().execute(script);
        let script2 = `CKEDITOR.instances['${id}'].fire('change')`;
        //let script2 = `CKEDITOR.instances['${id}'].element.$.dispatchEvent(new Event('paste'))`;
        return await this.getBrowser().execute(script2);
    },

    insertTextInCKE(id, text) {
        let script = `CKEDITOR.instances['${id}'].insertText('${text}')`;
        return this.getBrowser()
            .execute(script)
            .then(() => {
                let script2 = `CKEDITOR.instances['${id}'].fire('change')`;
                return this.getBrowser().execute(script2);
            });
    },
    setTextInCKE(id, text) {
        let script = `CKEDITOR.instances['${id}'].setData('${text}')`;
        return this.getBrowser()
            .execute(script)
            .then(() => {
                let script2 = `CKEDITOR.instances['${id}'].fire('change')`;
                return this.getBrowser().execute(script2);
            });
    },
    async getTextFromShadow(hostSelector, innerSelector) {
        try {
            return await this.getBrowser().$(hostSelector).shadow$(innerSelector).getText();
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_shadow_dom');
            throw new Error(`Error when getting text from shadow DOM: ${screenshot} ` + err);
        }
    },
    async waitForElementDisplayed(selector, ms) {
        let element = await this.getBrowser().$(selector);
        return await element.waitForDisplayed(ms);
    },
    async waitForElementNotDisplayed(selector, ms) {
        let element = await this.getBrowser().$(selector);
        return await element.waitForDisplayed(ms);
    },
    async clickOnElement(selector) {
        let el = await this.getBrowser().$(selector);
        await el.waitForDisplayed({ timeout: 2000 });
        return await el.click();
    },
    async getText(selector) {
        let el = await this.getBrowser().$(selector);
        await el.waitForDisplayed({ timeout: 2000 });
        return await el.getText();
    },

    async isElementDisplayed(selector) {
        let el = await this.getBrowser().$(selector);
        return await el.isDisplayed();
    },
    getPageSource() {
        return this.getBrowser().getPageSource();
    },

    async switchToFrameBySrc(src) {
        try {
            let selector = `//iframe[contains(@src,'${src}')]`;
            let el = await this.getBrowser().$(selector);
            await el.waitForDisplayed({ timeout: 2000 });
            await this.getBrowser().switchFrame(el);
        } catch (err) {
            throw new Error('Error when switch to frame  ' + err);
        }
    },
    getTitle() {
        return this.getBrowser().getTitle();
    },

    getTextInCKE(id) {
        let script = `return CKEDITOR.instances['${id}'].getData()`;
        return this.getBrowser().execute(script);
    },
    scrollViewPort(viewportElement, step) {
        return this.getBrowser().execute('arguments[0].scrollTop=arguments[1]', viewportElement, step);
    },
    async insertUrlLinkInCke(text, url) {
        let insertLinkDialog = new InsertLinkDialog();
        let insertLinkDialogUrlPanel = new InsertLinkDialogUrlPanel();
        await insertLinkDialog.clickOnBarItem('URL');
        await insertLinkDialog.typeInLinkTextInput(text);
        await insertLinkDialogUrlPanel.typeUrl(url);
        await insertLinkDialog.clickOnInsertButtonAndWaitForClosed();
        return await this.getBrowser().pause(200);
    },
    async insertTellLinkInCke(text, tel) {
        let insertLinkDialog = new InsertLinkDialog();
        let insertLinkDialogUrlPanel = new InsertLinkDialogUrlPanel();
        await insertLinkDialog.clickOnBarItem('URL');
        await insertLinkDialog.typeInLinkTextInput(text);
        await insertLinkDialogUrlPanel.clickOnUrlTypeMenuOption(appConst.URL_TYPE_OPTION.TEL);
        await insertLinkDialogUrlPanel.typeUrl(tel);
        await insertLinkDialog.clickOnInsertButtonAndWaitForClosed();
        return await this.getBrowser().pause(200);
    },
    async insertEmailLinkInCke(text, email) {
        let insertLinkDialog = new InsertLinkDialog();
        await insertLinkDialog.clickOnBarItem('Email');
        await insertLinkDialog.typeInLinkTextInput(text);
        await insertLinkDialog.typeTextInEmailInput(email);
        await this.saveScreenshot('email_link_dialog');
        await insertLinkDialog.clickOnInsertButtonAndWaitForClosed();
        return await insertLinkDialog.pause(200);
    },

    async insertContentLinkInCke(text, contentDisplayName, entireProject) {
        try {
            let insertLinkDialog = new InsertLinkDialog();
            let insertLinkDialogContentPanel = new InsertLinkDialogContentPanel();
            await insertLinkDialog.typeInLinkTextInput(text);
            if (entireProject) {
                await insertLinkDialogContentPanel.clickOnShowContentFromEntireProjectCheckbox();
            }
            await insertLinkDialogContentPanel.selectTargetInContentSelector(contentDisplayName);
            // After inserting a search text the dropdown should be switched to 'Flat mode', click on the folder(don't need to click on 'Apply' button):
            //await insertLinkDialogContentPanel.clickOnOptionByDisplayName(contentDisplayName);
            await this.saveScreenshot('content_link_dialog');
            await insertLinkDialog.clickOnInsertButton();
            return await insertLinkDialog.pause(700);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_insert_content_link');
            throw new Error(`Error when insert content link in CKE, screenshot: ${screenshot} ` + err);
        }
    },
    async doCloseCurrentBrowserTab() {
        let title = await this.getBrowser().getTitle();
        if (title !== 'Enonic XP Home') {
            //return await this.getBrowser().closeWindow();
            return await this.getBrowser().execute('window.close();');
        }
    },
    async openIssuesListDialog() {
        let browsePanel = new BrowsePanel();
        let issueListDialog = new IssueListDialog();
        await browsePanel.clickOnShowIssuesListButton();
        await issueListDialog.waitForDialogOpened();
        return await issueListDialog.pause(300);
    },
    async openCreateIssueDialog() {
        try {
            let browsePanel = new BrowsePanel();
            let createIssueDialog = new CreateIssueDialog();
            let issueListDialog = new IssueListDialog();
            await browsePanel.clickOnShowIssuesListButton();
            await issueListDialog.waitForDialogOpened();
            await issueListDialog.clickOnNewIssueButton();
            return await createIssueDialog.waitForDialogLoaded();
        } catch (err) {
            throw new Error("Error when opening 'Create Issue Dialog' " + err);
        }
    },
    // Content should be selected in the grid: clicks on 'Publish...' button in the browse toolbar,
    // then creates a publish request in the Publication Wizard
    async createPublishRequest(title, assigneeDisplayName) {
        let browsePanel = new BrowsePanel();
        await browsePanel.clickOnPublishButton();
        return await this.doRequestPublishing(title, assigneeDisplayName);
    },
    // The Publication Wizard should be opened in the first step: goes through all the steps and
    // clicks on 'Request publishing' button. An assignee and a title are required for a request.
    async doRequestPublishing(title, assigneeDisplayName) {
        try {
            let itemsPublicationStep = new ItemsPublicationStep();
            let publishingPublicationStep = new PublishingPublicationStep();
            let summaryPublicationStep = new SummaryPublicationStep();
            // 1. Go to the 'Publishing' step:
            await itemsPublicationStep.waitForLoaded();
            await itemsPublicationStep.clickOnNextButton();
            await publishingPublicationStep.waitForLoaded();
            // 2. The checkbox is not displayed when assigning is required, e.g. for users without publish permission:
            if (await publishingPublicationStep.isAssignToCheckboxDisplayed()) {
                await publishingPublicationStep.clickOnAssignToCheckbox();
            }
            await publishingPublicationStep.selectUserInAssignees(assigneeDisplayName);
            await publishingPublicationStep.typeTextInTitleInput(title);
            // 3. Go to the 'Summary' step and create the request:
            await publishingPublicationStep.clickOnNextButton();
            await summaryPublicationStep.waitForLoaded();
            await summaryPublicationStep.clickOnRequestPublishingButton();
            return await summaryPublicationStep.waitForDialogClosed();
        } catch (err) {
            throw new Error("Error when create 'Publish Request' " + err);
        }
    },
    async openPublishMenuAndClickOnCreateIssue() {
        let browsePanel = new BrowsePanel();
        let createIssueDialog = new CreateIssueDialog();
        await browsePanel.openPublishMenuAndClickOnCreateIssue();
        return await createIssueDialog.waitForDialogLoaded();
    },
    async openBrowseDetailsPanel() {
        let browsePanel = new BrowsePanel();
        let browseContextWindow = new BrowseContextWindowPanel();
        let result = await browsePanel.isShowContextPanelButtonDisplayed();
        if (result) {
            await browsePanel.clickOnDetailsPanelToggleButton();
        }
        await browseContextWindow.waitForLoaded();
        await browsePanel.waitForSpinnerNotVisible(appConst.TIMEOUT_5);
        return await browsePanel.pause(1000);
    },
    async openContentWizard(contentType) {
        let browsePanel = new BrowsePanel();
        let newContentDialog = new NewContentDialog();
        await browsePanel.waitForNewButtonEnabled(appConst.mediumTimeout);
        await browsePanel.clickOnNewButton();
        await newContentDialog.waitForOpened();
        await newContentDialog.typeSearchText(contentType);
        await newContentDialog.clickOnContentType(contentType);
        //Switch to the new wizard:
        await this.doSwitchToNewWizard();
    },
    async selectAndOpenContentInWizard(contentName, checkFocused) {
        let contentWizardPanel = new ContentWizardPanel();
        let browsePanel = new BrowsePanel();
        await this.findAndSelectItem(contentName);
        await browsePanel.clickOnEditButton();
        await this.switchToContentTabWindow(contentName);
        await contentWizardPanel.waitForOpened();
        return contentWizardPanel;
    },

    async openContentAndSwitchToTabByDisplayName(contentName, contentDisplayName, checkFocused) {
        let contentWizardPanel = new ContentWizardPanel();
        let browsePanel = new BrowsePanel();
        await this.findAndSelectItem(contentName);
        await browsePanel.clickOnEditButton();
        await this.switchToContentTabWindow(contentDisplayName);
        await contentWizardPanel.waitForOpened();
        return contentWizardPanel;
    },

    async selectByDisplayNameAndOpenContent(displayName, checkFocused) {
        let contentWizardPanel = new ContentWizardPanel();
        let browsePanel = new BrowsePanel();
        await this.findAndSelectItemByDisplayName(displayName);
        await browsePanel.clickOnEditButton();
        await this.switchToContentTabWindow(displayName);
        await contentWizardPanel.waitForOpened();
        return contentWizardPanel;
    },
    async doAddShortcut(shortcut) {
        let contentWizardPanel = new ContentWizardPanel();
        //Open new shortcut-wizard:
        await this.openContentWizard(appConst.contentTypes.SHORTCUT);
        await contentWizardPanel.typeData(shortcut);
        await contentWizardPanel.waitAndClickOnSave();
        return await this.doCloseWizardAndSwitchToGrid();
    },
    async doAddPublishedShortcut(shortcut) {
        let contentWizardPanel = new ContentWizardPanel();
        // Open new shortcut-wizard:
        await this.openContentWizard(appConst.contentTypes.SHORTCUT);
        await contentWizardPanel.typeData(shortcut);
        await contentWizardPanel.clickOnMarkAsReadyButton();
        let itemsPublicationStep = new ItemsPublicationStep();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        await contentWizardPanel.waitForNotificationMessage();
        return await this.doCloseWizardAndSwitchToGrid();
    },
    async doAddReadyFolder(folder) {
        let contentWizardPanel = new ContentWizardPanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        await this.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizardPanel.typeData(folder);
        await contentWizardPanel.clickOnMarkAsReadyButton();
        await contentWizardPanel.waitForNotificationMessage();
        await itemsPublicationStep.waitForLoaded();
        await this.doCloseWizardAndSwitchToGrid();
        return await this.getBrowser().pause(1000);
    },
    async doAddPublishedFolder(folder) {
        let contentWizardPanel = new ContentWizardPanel();
        await this.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizardPanel.typeData(folder);
        await contentWizardPanel.clickOnMarkAsReadyButton();
        let itemsPublicationStep = new ItemsPublicationStep();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
        await contentWizardPanel.waitForNotificationMessage();
        await this.doCloseWizardAndSwitchToGrid();
        return await this.getBrowser().pause(1000);
    },
    async doAddFolder(folder) {
        let contentWizardPanel = new ContentWizardPanel();
        // 1. Open the folder-wizard:
        await this.openContentWizard(appConst.contentTypes.FOLDER);
        await contentWizardPanel.typeData(folder);
        // 2. Save the folder:
        // TODO workaround
        if (!(await contentWizardPanel.isSaveButtonDisabled())) {
            await contentWizardPanel.waitAndClickOnSave();
        }

        // 3.Close the wizard:
        await this.doCloseWizardAndSwitchToGrid();
        return await this.getBrowser().pause(1000);
    },
    async doCloseWizardAndSwitchToGrid() {
        await this.doCloseCurrentBrowserTab();
        return await this.doSwitchToContentBrowsePanel();
    },
    async doCloseWizardAndSwitchContentStudioTab() {
        await this.doCloseCurrentBrowserTab();
        let browsePanel = new BrowsePanel();
        await this.switchToTab(appConst.BROWSER_XP_TITLES.CONTENT_STUDIO);
        await browsePanel.pause(400);
    },
    async doAddSite(site, noControllers) {
        let contentWizardPanel = new ContentWizardPanel();
        let pageInspectionPanel = new PageInspectionPanel();
        // 1. Open new site-wizard:
        await this.openContentWizard(appConst.contentTypes.SITE);
        await contentWizardPanel.typeData(site);
        // 2. Type the data and save:
        if (site.data.controller) {
            let wizardContextWindow = await contentWizardPanel.openContextWindow();
            await wizardContextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
            await pageInspectionPanel.selectPageTemplateOrController(site.data.controller);
        }
        if (noControllers) {
            await contentWizardPanel.waitAndClickOnSave();
        }
        await this.doCloseCurrentBrowserTab();
        await this.doSwitchToContentBrowsePanel();
        return await this.getBrowser().pause(1000);
    },
    async doAddReadySite(site) {
        let contentWizardPanel = new ContentWizardPanel();
        await this.openContentWizard(appConst.contentTypes.SITE);
        await contentWizardPanel.typeData(site);
        await contentWizardPanel.clickOnMarkAsReadyButton();
        await this.doCloseCurrentBrowserTab();
        await this.doSwitchToContentBrowsePanel();
        return await this.getBrowser().pause(1000);
    },
    doOpenSiteWizard() {
        return this.openContentWizard(appConst.contentTypes.SITE);
    },
    async doOpenPageTemplateWizard(siteName) {
        let browsePanel = new BrowsePanel();
        let newContentDialog = new NewContentDialog();
        let contentWizardPanel = new ContentWizardPanel();
        await this.typeNameInFilterPanel(siteName);
        await browsePanel.waitForContentDisplayed(siteName);
        await browsePanel.pause(300);
        await browsePanel.clickOnExpanderIcon(siteName);
        await browsePanel.clickCheckboxAndSelectRowByDisplayName('Templates');
        await browsePanel.clickOnNewButton();
        await newContentDialog.clickOnContentType(appConst.contentTypes.PAGE_TEMPLATE);
        await this.doSwitchToNewWizard();
        return await contentWizardPanel.waitForOpened();
    },

    async doAddPageTemplate(siteName, template) {
        let contentWizardPanel = new ContentWizardPanel();
        let liveFormPanel = new LiveFormPanel();
        await this.doOpenPageTemplateWizard(siteName);
        await contentWizardPanel.typeData(template);
        // auto-saving of template should be after selecting a controller:
        let pageInspectionPanel = new PageInspectionPanel();
        let wizardContextWindow = await contentWizardPanel.openContextWindow();
        await wizardContextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
        await pageInspectionPanel.selectPageTemplateOrController(template.data.controllerDisplayName);
        await contentWizardPanel.waitForNotificationMessage();
        await this.saveScreenshot(template.displayName + '_created');
        await this.doCloseCurrentBrowserTab();
        await this.doSwitchToContentBrowsePanel();
        return await contentWizardPanel.pause(2000);
    },
    //Clicks on Publish button on the toolbar then clicks on Publish button in the dialog
    async openDialogAndPublishSelectedContent() {
        let browsePanel = new BrowsePanel();
        await browsePanel.waitForPublishButtonVisible();
        await browsePanel.clickOnPublishButton();
        await this.doPublish();
        return await browsePanel.pause(1000);
    },
    async doPublish() {
        let itemsPublicationStep = new ItemsPublicationStep();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnPublishNowButton();
        await itemsPublicationStep.waitForDialogClosed();
    },
    // 'Work in progress' content should be selected: clicks on 'Publish...' button in the browse toolbar,
    // then clicks on 'Mark as ready' button in the Publication Wizard. The wizard remains opened.
    // ('Mark as ready' is no longer offered in the browse toolbar)
    async openPublishDialogAndMarkAsReady() {
        let browsePanel = new BrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        await browsePanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        // The items are resolved again, the buttons are not displayed meanwhile:
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.waitForMarkAsReadyButtonNotDisplayed();
    },
    async doPublishTree() {
        let browsePanel = new BrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        await browsePanel.clickOnPublishTreeButton();
        await itemsPublicationStep.waitForLoaded();
        await itemsPublicationStep.clickOnPublishNowButton();
        return await itemsPublicationStep.waitForDialogClosed();
    },
    // Parent content(work in progress) should be selected, clicks on 'Publish Tree menu item', then clicks on 'Mark as ready' button:
    async doMarkAsReadyAndPublishTree() {
        let browsePanel = new BrowsePanel();
        let itemsPublicationStep = new ItemsPublicationStep();
        await browsePanel.openPublishMenuSelectItem(appConst.PUBLISH_MENU.PUBLISH_TREE);
        await itemsPublicationStep.waitForLoaded();
        // Click on 'Mark as ready; button in the modal dialog:
        await itemsPublicationStep.clickOnMarkAsReadyButton();
        // The items are resolved again, the buttons are not displayed meanwhile:
        await itemsPublicationStep.waitForItemsResolved();
        await itemsPublicationStep.clickOnPublishNowButton();
        return await itemsPublicationStep.waitForDialogClosed();
    },
    async doPublishInWizard() {
        let itemsPublicationStep = new ItemsPublicationStep();
        let contentWizardPanel = new ContentWizardPanel();
        // 1. Open Publish Content Dialog:
        await contentWizardPanel.clickOnPublishButton();
        await itemsPublicationStep.waitForLoaded();
        //2. Click on Publish Now button:
        await itemsPublicationStep.clickOnPublishNowButton();
        return await itemsPublicationStep.waitForDialogClosed();
    },
    async doUnPublishInWizard() {
        let contentUnpublishDialog = new ContentUnpublishDialog();
        let contentWizardPanel = new ContentWizardPanel();
        // 1. Click on Unpublish menu item:
        await contentWizardPanel.clickOnUnpublishMenuItem();
        await contentUnpublishDialog.waitForDialogOpened();
        // 2. Click on Unpublish button:
        await contentUnpublishDialog.clickOnUnpublishButton();
        return await contentUnpublishDialog.waitForDialogClosed();
    },
    async findAndSelectItem(name) {
        try {
            let browsePanel = new BrowsePanel();
            await this.typeNameInFilterPanel(name);
            await browsePanel.waitForRowByNameVisible(name);
            await browsePanel.clickOnRowByName(name);
            //await browsePanel.waitForSpinnerNotVisible(appConst.longTimeout);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_select_item');
            throw new Error(`Select the item in grid, screenshot:${screenshot} ` + err);
        }
    },
    async saveScreenshotUniqueName(namePart) {
        let screenshotName = appConst.generateRandomName(namePart);
        await this.saveScreenshot(screenshotName);
        return screenshotName;
    },
    async findAndSelectItemByDisplayName(displayName) {
        try {
            let browsePanel = new BrowsePanel();
            await this.typeNameInFilterPanel(displayName);
            await browsePanel.waitForContentByDisplayNameVisible(displayName);
            await browsePanel.pause(200);
            await browsePanel.clickOnRowByDisplayName(displayName);
            await browsePanel.waitForSpinnerNotVisible(appConst.longTimeout);
            return await browsePanel.pause(300);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_select_item');
            throw new Error(`Select the item in grid, screenshot:${screenshot} ` + err);
        }
    },

    // find the content, select it and click 'Delete' menu item in the modal dialog
    async doDeleteContent(name) {
        let browsePanel = new BrowsePanel();
        let deleteContentDialog = new DeleteContentDialog();
        await this.findContentAndClickCheckBox(name);
        // Open modal dialog:
        await browsePanel.clickOnDeleteButton();
        await deleteContentDialog.waitForDialogOpened();
        // Click on 'Delete' menu item in the modal dialog:
        await deleteContentDialog.clickOnDeleteButton();
        await deleteContentDialog.waitForDialogClosed();
        await browsePanel.pause(1000);
    },
    async doDeleteContentByDisplayName(displayName) {
        let browsePanel = new BrowsePanel();
        let deleteContentDialog = new DeleteContentDialog();
        await this.findAndSelectItemByDisplayName(displayName);
        // Open modal dialog:
        await browsePanel.clickOnDeleteButton();
        await deleteContentDialog.waitForDialogOpened();
        // Click on 'Delete' menu item in the modal dialog:
        await deleteContentDialog.clickOnDeleteButton();
        return await deleteContentDialog.waitForDialogClosed();
    },
    async selectContentAndOpenWizard(name) {
        await this.findAndSelectItem(name);
        return await this.doClickOnEditAndOpenContent(name);
    },
    async doClickOnEditAndOpenContent(displayName) {
        let browsePanel = new BrowsePanel();
        let contentWizardPanel = new ContentWizardPanel();
        await browsePanel.waitForEditButtonEnabled();
        await browsePanel.clickOnEditButton();
        //switch to the opened wizard:
        await this.switchToContentTabWindow(displayName);
        await contentWizardPanel.waitForOpened();
        await contentWizardPanel.pause(100);
    },
    async findContentAndClickCheckBox(displayName) {
        let browsePanel = new BrowsePanel();
        await this.typeNameInFilterPanel(displayName);
        await browsePanel.waitForContentByDisplayNameVisible(displayName);
        return await browsePanel.clickCheckboxAndSelectRowByDisplayName(displayName);
    },
    async selectSiteAndOpenNewWizard(siteName, contentType) {
        try {
            let browsePanel = new BrowsePanel();
            let newContentDialog = new NewContentDialog();
            await this.findContentAndClickCheckBox(siteName);
            await browsePanel.waitForNewButtonEnabled();
            await browsePanel.clickOnNewButton();
            await newContentDialog.waitForOpened();
            return await this.clickOnItemInNewContentDialog(contentType);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_new_content');
            throw new Error(
                `Error occurred while selecting the item in New Content dialog, screenshot: ${screenshot}` + err,
            );
        }
    },
    async clickOnItemInNewContentDialog(contentType) {
        try {
            let newContentDialog = new NewContentDialog();
            let contentWizard = new ContentWizardPanel();
            await newContentDialog.waitForOpened();
            await newContentDialog.waitForItemsLoaded();
            await newContentDialog.typeSearchText(contentType);
            await newContentDialog.clickOnContentType(contentType);
            await this.doSwitchToNewWizard();
            await contentWizard.waitForOpened();
            return contentWizard;
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_new_content_dlg');
            throw new Error(`Error in New content dialog, screenshot:  ${screenshot} ` + err);
        }
    },
    // Open delete dialog, click on 'Delete' button then type a number to delete
    async doDeleteNowAndConfirm(numberOfContents) {
        let browsePanel = new BrowsePanel();
        let deleteContentDialog = new DeleteContentDialog();
        let confirmValueDialog = new ConfirmValueDialog();
        //1. Open Delete Content dialog:
        await browsePanel.clickOnDeleteButton();
        await deleteContentDialog.waitForDialogOpened();
        //2. Click on Delete button
        await deleteContentDialog.clickOnDeleteButton();
        //3. wait for Confirm dialog is loaded:
        await confirmValueDialog.waitForDialogOpened();
        //4. Type required number:
        await confirmValueDialog.typeNumberOrName(numberOfContents);
        //Click on Confirm button:
        await confirmValueDialog.clickOnConfirmButton();
        return await deleteContentDialog.waitForDialogClosed();
    },
    async typeNameInFilterPanel(name) {
        try {
            let browsePanel = new BrowsePanel();
            let filterPanel = new FilterPanel();
            await filterPanel.openIfClosed();
            let isDisplayed = await filterPanel.isClearButtonDisplayed();
            if (isDisplayed) {
                await filterPanel.clearSearchInput();
            }
            await filterPanel.typeSearchText(name);
            await browsePanel.waitForSpinnerNotVisible(appConst.longTimeout);
            return await browsePanel.pause(300);
        } catch (err) {
            // handleError() in page objects has already saved a screenshot and keeps its name, do not take another one:
            let screenshot = err?.screenshotTaken
                ? err.screenshotName
                : await this.saveScreenshotUniqueName('err_filter_panel');
            throw new Error(`Filter Panel - error occurred while typing '${name}', screenshot: ${screenshot} ` + err);
        }
    },

    async openFilterPanel() {
        try {
            let filterPanel = new FilterPanel();
            return await filterPanel.openIfClosed();
        } catch (err) {
            throw new Error('Error when opening Filter Panel! ' + err);
        }
    },

    async openProjectSelectionDialogAndSelectContext(context) {
        try {
            let browsePanel = await this.switchToContentMode();
            await browsePanel.waitForGridLoaded(appConst.mediumTimeout);
            return await browsePanel.selectContext(context);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_select_context');
            throw new Error(`Error occurred while selecting the context, screenshot: ${screenshot}` + err);
        }
    },

    async doLogout() {
        let loginPage = new LoginPage();
        let homePage = new HomePage();
        await homePage.clickOnAvatarButton();
        await homePage.clickOnLogoutDropdownMenuItem();
        return await loginPage.waitForPageLoaded();
    },
    async navigateToContentStudioApp(userName, password) {
        try {
            await this.doLogin(userName, password);
            let homePage = new HomePage();
            await homePage.clickOnContentStudioLink();
            await this.waitForBrowsePanelAndSelectDefaultContext();
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_navigate_cs');
            throw new Error(`Error occurred after clicking on Content Studio link ,  screenshot:${screenshot}  ` + err);
        }
    },
    async doLogin(userName, password) {
        let loginPage = new LoginPage();
        let result = await loginPage.isLoaded();
        if (result) {
            await loginPage.doLogin(userName, password);
        }
        let homePage = new HomePage();
        await homePage.waitForContentLinkDisplayed();
    },

    async navigateToContentStudioCloseProjectSelectionDialog(userName, password) {
        try {
            await this.doLogin(userName, password);
            let homePage = new HomePage();
            await homePage.clickOnContentStudioLink();
            await this.closeProjectSelectionDialog();
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_navigate_to_studio');
            throw new Error(`Error when navigating to Content Studio. Screenshot: ${screenshot}` + err);
        }
    },
    // Clicks on Cancel button and switches to Default project
    async closeProjectSelectionDialog() {
        let projectSelectionDialog = new ProjectSelectionDialog();
        let isLoaded = await projectSelectionDialog.isDialogLoaded();
        if (isLoaded) {
            await projectSelectionDialog.pause(200);
            await projectSelectionDialog.clickOnCloseButton();
            await projectSelectionDialog.waitForDialogClosed();
            return await this.getBrowser().pause(200);
        }
    },

    async doSwitchToContentBrowsePanel() {
        try {
            let browsePanel = new BrowsePanel();
            await this.switchToTab(appConst.BROWSER_XP_TITLES.CONTENT_STUDIO);
            console.log('switched to content browse panel...');
            await browsePanel.waitForGridLoaded(appConst.longTimeout);
            return browsePanel;
        } catch (err) {
            throw new Error('Error when switching to Content Studio App ' + err);
        }
    },
    async switchToTab(title) {
        let handles = await this.getBrowser().getWindowHandles();
        for (const handle of handles) {
            await this.getBrowser().switchToWindow(handle);
            let currentTitle = await this.getBrowser().getTitle();
            if (currentTitle === title) {
                return handle;
            }
        }
        throw new Error('Browser tab with title ' + title + ' was not found');
    },
    async waitForNewTabAndSwitch(expectedTitlePart) {
        let matchedHandle = null;
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    let handles = await this.getBrowser().getWindowHandles();
                    for (const handle of handles) {
                        try {
                            await this.getBrowser().switchToWindow(handle);
                            let currentTitle = await this.getBrowser().getTitle();
                            if (currentTitle.includes(expectedTitlePart)) {
                                matchedHandle = handle;
                                return true;
                            }
                        } catch (err) {
                            // the tab is not ready yet or has been closed
                        }
                    }
                    return false;
                },
                {
                    timeout: appConst.longTimeout,
                    timeoutMsg: `A browser tab with the title containing '${expectedTitlePart}' was not opened`,
                },
            );
            return matchedHandle;
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_new_tab_switch');
            throw new Error(`Error when switching to the new browser tab: ${err} [screenshot]: ${screenshot}`);
        }
    },
    async waitForBrowsePanelAndSelectDefaultContext() {
        try {
            let projectSelectionDialog = new ProjectSelectionDialog();
            let browsePanel = new BrowsePanel();
            let isLoaded = await projectSelectionDialog.isDialogLoaded();
            if (isLoaded) {
                await projectSelectionDialog.selectContext('Default');
                await projectSelectionDialog.waitForDialogClosed();
            }
            console.log('Content browse panel loads...');
            await browsePanel.waitForGridLoaded(appConst.longTimeout);
            // toolbar actions get enabled after the grid, wait for them, otherwise the first click can be lost:
            await browsePanel.waitForSearchButtonEnabled();
            return browsePanel;
        } catch (err) {
            throw new Error('Error when navigating to Content Studio(selecting Default context)' + err);
        }
    },

    async clickOnXpMenuButton() {
        console.log('testUtils:switching to Home page...');
        let homePage = new HomePage();
        let host = await homePage.getXpMenuShadowHost();
    },
    async doCloseWindowTabAndSwitchToBrowsePanel() {
        await this.getBrowser().closeWindow();
        return await this.doSwitchToContentBrowsePanel();
    },

    async saveAndCloseWizard() {
        let contentWizardPanel = new ContentWizardPanel();
        await contentWizardPanel.waitAndClickOnSave();
        await contentWizardPanel.pause(500);
        return await this.doCloseWindowTabAndSwitchToBrowsePanel();
    },

    // No fallback to browser.switchWindow() here: it matches the URL first, and the browse panel URL
    // ends with '/browse', so it lands on the browse tab for any name that is a substring of it, e.g. 'bro'
    async switchToContentTabWindow(contentDisplayName) {
        await this.waitForNewTabAndSwitch(contentDisplayName);
        let contentWizardPanel = new ContentWizardPanel();
        return await contentWizardPanel.waitForSpinnerNotVisible();
    },
    async doPressBackspace() {
        await this.getBrowser().keys('\uE003');
        return await this.getBrowser().pause(200);
    },
    doPressTabKey() {
        return this.getBrowser().keys('Tab');
    },
    doPressEnter() {
        return this.getBrowser().keys('Enter');
    },
    async doPressEscape() {
        try {
            let closeButtons = await this.getBrowser().$$("button[aria-label='Close']");
            for (let btn of closeButtons) {
                try {
                    await btn.click();
                    await this.getBrowser().pause(100);
                } catch (e) {}
            }
        } catch (e) {}
        let confirmationDialog = new ConfirmationDialog();
        let res = await confirmationDialog.isDialogVisible();
        if (res) {
            await confirmationDialog.clickOnConfirmButton();
            await confirmationDialog.waitForDialogClosed();
        }
        await this.getBrowser().keys('Escape');
        await this.getBrowser().pause(200);
    },

    async doSwitchToNewWizard() {
        try {
            let contentWizardPanel = new ContentWizardPanel();
            await this.doSwitchToNewTab();
            return await contentWizardPanel.waitForOpened();
        } catch (err) {
            throw new Error('Error when switching to the new wizard tab ' + err);
        }
    },
    async doSwitchToNewTab() {
        try {
            console.log('testUtils:switching to the new wizard tab...');
            let tabs = await this.getBrowser().getWindowHandles();
            await this.getBrowser().switchToWindow(tabs[tabs.length - 1]);
        } catch (err) {
            throw new Error('Error when switching to the new browser tab ' + err);
        }
    },

    async doSwitchToTabByIndex(index) {
        try {
            let tabs = await this.getBrowser().getWindowHandles();
            await this.getBrowser().switchToWindow(tabs[index]);
        } catch (err) {
            throw new Error('Error occurred during switching to the new browser tab ' + err);
        }
    },
    async doSwitchToNextTab() {
        let tabs = await this.getBrowser().getWindowHandles();
        return await this.getBrowser().switchToWindow(tabs[tabs.length - 1]);
    },
    async doSwitchToPrevTab() {
        try {
            let tabs = await this.getBrowser().getWindowHandles();
            return await this.getBrowser().switchToWindow(tabs[tabs.length - 2]);
        } catch (err) {
            throw new Error('Error occurred while switching to the new browser tab' + err);
        }
    },
    async doCloseAllWindowTabsAndNavigateToHome() {
        await this.doCloseAllWindowTabs();
        await this.navigateToHomePage();
    },
    async navigateToHomePage() {
        await this.getBrowser().url('http://localhost:8080/admin/');
        await this.getBrowser().pause(500);
    },
    async doCloseAllWindowTabs(keepTitle1 = 'Enonic XP Admin', keepTitle2 = 'Settings') {
        const handles = await this.getBrowser().getWindowHandles();
        const keepTitles = [keepTitle1, keepTitle2].filter(Boolean);

        for (const handle of handles) {
            await this.getBrowser().switchToWindow(handle);
            const title = await this.getBrowser().getTitle();

            const shouldKeep = keepTitles.some((keepTitle) => title.includes(keepTitle));
            if (!shouldKeep) {
                // Closing the last remaining window would terminate the WebDriver session,
                // so keep it open - the caller navigates it to the home page afterwards:
                const remaining = await this.getBrowser().getWindowHandles();
                if (remaining.length === 1) {
                    break;
                }
                await this.getBrowser().closeWindow();
                await this.getBrowser().pause(100);
            }
        }
        // After closeWindow() the driver still points to the closed window - switch to a live one:
        const remainingHandles = await this.getBrowser().getWindowHandles();
        await this.getBrowser().switchToWindow(remainingHandles[remainingHandles.length - 1]);
    },
    async switchAndCheckTitle(handle, reqTitle) {
        try {
            await this.getBrowser().switchToWindow(handle);
            let title = await this.getBrowser().getTitle();
            return title.includes(reqTitle);
        } catch (err) {
            console.log('Error occurred during  checking the  title' + err);
            throw new Error('Error  ' + err);
        }
    },
    async saveScreenshot(name, that) {
        try {
            let screenshotsDir = path.join(__dirname, '/../build/reports/screenshots/');
            if (!fs.existsSync(screenshotsDir)) {
                fs.mkdirSync(screenshotsDir, { recursive: true });
            }
            await this.getBrowser().saveScreenshot(screenshotsDir + name + '.png');
            console.log('screenshot is saved ' + name);
        } catch (err) {
            return console.log('screenshot was not saved ' + err);
        }
    },
    async openDependencyWidgetInBrowsePanel() {
        let browsePanel = new BrowsePanel();
        let browseDependenciesWidget = new BrowseDependenciesWidget();
        let browseContextWindow = new BrowseContextWindowPanel();
        await browsePanel.openContextWindow();
        await browseContextWindow.openDependenciesWidget();
        return await browseDependenciesWidget.waitForWidgetLoaded();
    },
    sendRequestGetHeaders() {
        return this.getBrowser().execute(function () {
            return new Promise(function (resolve, reject) {
                var xhr = new XMLHttpRequest();
                xhr.open('GET', '', true);
                xhr.onreadystatechange = function () {
                    if (xhr.readyState == 4) {
                        if (xhr.status === 0) {
                            reject(new Error('XHR request failed'));
                        } else {
                            resolve(xhr.getAllResponseHeaders());
                        }
                    }
                };
                xhr.send();
            });
        });
    },
    async openSettingsPanel() {
        try {
            let settingsBrowsePanel = new SettingsBrowsePanel();
            let buttonLocator = COMMON.WIDGET_SIDEBAR.CONTAINER + BUTTONS.buttonAriaLabel('Settings');
            await this.waitForElementDisplayed(buttonLocator, appConst.mediumTimeout);
            await this.clickOnElement(buttonLocator);
            await this.getBrowser().pause(300);
            await settingsBrowsePanel.waitForGridLoaded(appConst.mediumTimeout);
            return settingsBrowsePanel;
        } catch (err) {
            await this.saveScreenshotUniqueName('err_open_settings');
            throw new Error('Settings Panel was not opened: ' + err);
        }
    },
    async switchToContentMode() {
        let buttonLocator = COMMON.WIDGET_SIDEBAR.CONTAINER + BUTTONS.buttonAriaLabel('Content');
        await this.clickOnElement(buttonLocator);
        await this.getBrowser().pause(200);
        return new ContentBrowsePanel();
    },
    generateRandomName(part) {
        return part + Math.round(Math.random() * 1000000);
    },
    // Posts a GraphQL request from the current page and returns {status, text} without interpreting it.
    async postGraphQl(url, query, variables) {
        return await this.getBrowser().execute(
            async function (url, query, variables) {
                try {
                    const response = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'same-origin',
                        body: JSON.stringify({ query: query, variables: variables }),
                    });
                    const text = await response.text();
                    return { status: response.status, text: text };
                } catch (err) {
                    return { status: 0, text: String(err) };
                }
            },
            url,
            query,
            variables,
        );
    },
    // Creates a folder through the Content Studio REST API (no wizard), returns the JSON of the created content (id, path, ...).
    // The browser must already be logged in (session cookie) and stay on the XP admin origin, e.g. after navigateToContentStudioApp().
    // folder - object from contentBuilder.buildFolder(); 'name' and 'displayName' are sent in the 'create' request,
    // 'settings.language' and 'settings.owner' are applied by the follow-up 'updateLanguage' and 'updateMetadata' requests.
    // 'settings.language' may be a label from appConst.LANGUAGES ('English (en)') or a plain tag ('en').
    // 'settings.owner' must be a principal key, e.g. 'user:system:su', not a display name.
    // options.parentPath - path of the parent content, the root by default, e.g. '/my-site'
    // options.project - name (id) of the project, 'default' by default
    // options.ready - true creates the folder as 'Ready for publishing', otherwise it is 'Work in progress'
    // The grid may need a moment (or a refresh) to show the new item - find it with findAndSelectItem(name).
    async doAddFolderByApi(folder, options = {}) {
        const { project = 'default', ready = false } = options;
        const contentUrl = this.contentApiUrl(project);
        const name = folder.name || folder.displayName;
        let content = await this.createContentByApi('base:folder', folder, [], options);
        const { owner } = folder.settings || {};
        // appConst.LANGUAGES holds the labels shown in the UI, e.g. 'norsk (Norge) (no-NO)', the API expects the tag: 'no-NO'
        const languageLabel = (folder.settings || {}).language;
        const languageTag = languageLabel && /\(([^()]+)\)\s*$/.exec(languageLabel);
        const language = languageTag ? languageTag[1] : languageLabel;
        if (language) {
            content = await this.requestContentJson(
                `${contentUrl}/updateLanguage`,
                `Language '${language}' was not set for folder '${name}' by API`,
                { contentId: content.id, language },
            );
        }
        if (owner) {
            content = await this.requestContentJson(
                `${contentUrl}/updateMetadata`,
                `Owner '${owner}' was not set for folder '${name}' by API`,
                { contentId: content.id, owner },
            );
        }
        // Updating the content resets its workflow to 'Work in progress', so 'Ready for publishing' is restored.
        if (ready && (language || owner)) {
            content = await this.markAsReadyByApi(content, project);
        }
        return content;
    },
    // Creates a site through the Content Studio REST API (no wizard), returns the JSON of the created content (id, path, ...).
    // The browser must already be logged in (session cookie) and stay on the XP admin origin, e.g. after navigateToContentStudioApp().
    // site - object from contentBuilder.buildSite(): 'data.applications' are display names of the applications
    // ('All Content Types App'), 'data.controller' is the display name of the page controller ('main region').
    // The keys of the applications and of the controller are resolved by these display names.
    // The page is created only when 'data.controller' is set, otherwise the site is created without a controller.
    // options.parentPath - path of the parent content, the root by default
    // options.project - name (id) of the project, 'default' by default
    // options.ready - true creates the site as 'Ready for publishing', otherwise it is 'Work in progress'
    // Do not use it in the tests that verify the site-wizard itself - those should create the site with doAddSite().
    async doAddSiteByApi(site, options = {}) {
        const { project = 'default', ready = false } = options;
        const restUrl = '/admin/rest-v2/cs';
        const name = site.name || site.displayName;
        const { description, applications = [], controller } = site.data || {};
        // 1. Resolve the keys of the applications by their display names:
        let applicationKeys = [];
        if (applications.length > 0) {
            const json = await this.requestContentJson(
                `${restUrl}/application/getSiteApplications`,
                'Site applications were not loaded by API',
            );
            applicationKeys = applications.map(
                (displayName) => this.findByDisplayNameOrKey(json.applications, displayName, 'Application').key,
            );
        }
        // 2. Create the site:
        const stringProperty = (propertyName, value) => ({
            name: propertyName,
            type: 'String',
            values: [{ v: value }],
        });
        const data = [];
        if (description) {
            data.push(stringProperty('description', description));
        }
        if (applicationKeys.length > 0) {
            data.push({
                name: 'siteConfig',
                type: 'PropertySet',
                values: applicationKeys.map((key) => ({
                    set: [
                        stringProperty('applicationKey', key),
                        { name: 'config', type: 'PropertySet', values: [{ set: [] }] },
                    ],
                })),
            });
        }
        let content = await this.createContentByApi('portal:site', site, data, options);
        if (!controller) {
            return content;
        }
        // 3. Resolve the key of the controller by its display name, only controllers of the site's applications are available:
        const pages = await this.requestContentJson(
            `${restUrl}/cms/${project}/content/schema/filter/pages?contentId=${content.id}`,
            `Page controllers were not loaded by API for site '${name}'`,
        );
        const descriptor = this.findByDisplayNameOrKey(pages.descriptors, controller, 'Page controller');
        // 4. Create the page with the controller:
        content = await this.requestContentJson(
            `${this.contentApiUrl(project)}/page/create`,
            `Page controller '${controller}' was not set for site '${name}' by API`,
            {
                contentId: content.id,
                controller: descriptor.key,
                template: null,
                config: null,
                regions: null,
                fragment: null,
            },
        );
        // Creating the page resets the workflow to 'Work in progress', so 'Ready for publishing' is restored.
        return ready ? await this.markAsReadyByApi(content, project) : content;
    },
    contentApiUrl(project = 'default') {
        return `/admin/rest-v2/cs/cms/${project}/content/content`;
    },
    // Sends the 'create' request, returns the JSON of the created content.
    // content - object from contentBuilder ('name' and 'displayName' are used), data - the property tree in JSON.
    async createContentByApi(contentType, content, data, options = {}) {
        const { parentPath = '/', project = 'default', ready = false } = options;
        const name = content.name || content.displayName;
        return await this.requestContentJson(
            `${this.contentApiUrl(project)}/create`,
            `Content '${name}' (${contentType}) was not created by API`,
            {
                valid: true,
                requireValid: false,
                name: name,
                parent: parentPath,
                contentType: contentType,
                data: data,
                meta: [],
                displayName: content.displayName,
                workflow: { state: ready ? 'READY' : 'IN_PROGRESS', checks: {} },
            },
        );
    },
    // Sets 'Ready for publishing' workflow state, content - the JSON returned by the API.
    async markAsReadyByApi(content, project = 'default') {
        return await this.requestContentJson(
            `${this.contentApiUrl(project)}/updateWorkflow`,
            `Content '${content.name}' was not marked as ready by API`,
            { contentId: content.id, workflow: { state: 'READY', checks: {} } },
        );
    },
    // Finds the item (application, descriptor) by its display name or key in the list returned by the API.
    findByDisplayNameOrKey(items, displayNameOrKey, description) {
        const list = items || [];
        const result = list.find((item) => item.displayName === displayNameOrKey || item.key === displayNameOrKey);
        if (!result) {
            const available = list.map((item) => item.displayName).join(', ');
            throw new Error(`${description} '${displayNameOrKey}' was not found, available: ${available}`);
        }
        return result;
    },
    // Sends a request from the browser (session cookie) and returns the parsed JSON response.
    // POST with JSON body when 'body' is passed, otherwise GET.
    async requestContentJson(url, errorMessage, body) {
        const result = await this.getBrowser().execute(
            async function (url, body) {
                try {
                    const init = { headers: { Accept: 'application/json' }, credentials: 'same-origin' };
                    if (body) {
                        init.method = 'POST';
                        init.headers['Content-Type'] = 'application/json';
                        init.body = JSON.stringify(body);
                    }
                    const response = await fetch(url, init);
                    const text = await response.text();
                    return { status: response.status, text: text };
                } catch (err) {
                    return { status: 0, text: String(err) };
                }
            },
            url,
            body,
        );
        if (result.status !== 200) {
            throw new Error(`${errorMessage}: status ${result.status}, ${result.text.substring(0, 300)}`);
        }
        return JSON.parse(result.text);
    },
    // Creates a 'Ready for publishing' folder through the REST API, see doAddFolderByApi() for the preconditions and options.
    async doAddReadyFolderByApi(folder, options = {}) {
        return await this.doAddFolderByApi(folder, { ...options, ready: true });
    },
    // Detects which Users GraphQL API the running XP provides (see appConst.USERS_API) and caches the result.
    // The browser must already be logged in (session cookie) and stay on the XP admin origin, e.g. after doLogin().
    async resolveUsersApi() {
        if (usersApi) {
            return usersApi;
        }
        let probe = '{ __typename }';
        let attempts = [];
        for (let name of Object.keys(appConst.USERS_API)) {
            let api = appConst.USERS_API[name];
            let result = await this.postGraphQl(api.url, probe, {});
            if (result.status === 200) {
                usersApi = Object.assign({ name }, api);
                console.log(`Users GraphQL API detected: ${name} (${api.url})`);
                return usersApi;
            }
            attempts.push(`${name} ${api.url} -> ${result.status} ${result.text.slice(0, 200)}`);
        }
        throw new Error('Users GraphQL API is not available. Is the browser logged in as SU?\n' + attempts.join('\n'));
    },
    // Sends a GraphQL request to the Users app API and returns its 'data'. Throws on HTTP or GraphQL errors.
    async sendUsersGraphQlRequest(query, variables) {
        let api = await this.resolveUsersApi();
        let result = await this.postGraphQl(api.url, query, variables);
        let body;
        try {
            body = JSON.parse(result.text);
        } catch (err) {
            throw new Error(`Users GraphQL: unexpected response (${result.status}): ${result.text}`);
        }
        if (result.status !== 200 || body.errors || body.error) {
            throw new Error(`Users GraphQL request failed (${result.status}): ${result.text}`);
        }
        return body.data;
    },
    // Converts a role display name (as shown in the Users app) to its principal key:
    // 'Administrator' -> 'role:system.admin', 'Default - Owner' -> 'role:cms.project.default.owner'.
    // Project roles are resolved by lowercasing the project name, so it must match the project identifier.
    // Principal keys ('role:...') are returned as is. Unknown names throw, because the Users API rejects
    // them after the user principal is already written.
    resolveRoleKey(role) {
        if (role.startsWith('role:')) {
            return role;
        }
        let systemRoleName = Object.keys(appConst.SYSTEM_ROLES).find((name) => appConst.SYSTEM_ROLES[name] === role);
        if (systemRoleName) {
            return appConst.SYSTEM_ROLE_KEYS[systemRoleName];
        }
        let projectRole = /^(.+) - (Owner|Editor|Author|Contributor|Viewer)$/i.exec(role);
        if (projectRole) {
            return `role:cms.project.${projectRole[1].trim().toLowerCase()}.${projectRole[2].toLowerCase()}`;
        }
        throw new Error(
            `Unknown role '${role}': use a display name from appConst.SYSTEM_ROLES, a project role like 'Default - Owner', or a principal key 'role:...'`,
        );
    },
    // Creates a user in the 'system' id provider via the Users GraphQL API instead of the Users app UI.
    // userData is the object returned by builder.buildUser(): roles may be display names (see resolveRoleKey)
    // or principal keys. Returns the created user with 'key' and 'login' fields.
    async createSystemUserViaApi(userData) {
        let roles = (userData.roles || []).map((role) => this.resolveRoleKey(role));
        let login = userData.login || userData.displayName;
        let api = await this.resolveUsersApi();
        let query;
        let variables;
        if (api.name === 'LEGACY') {
            query = `mutation ($key: String!, $displayName: String!, $email: String!, $login: String!, $password: String, $memberships: [String]) {
                createUser(key: $key, displayName: $displayName, email: $email, login: $login, password: $password, memberships: $memberships) {
                    key login displayName email
                }
            }`;
            variables = {
                key: 'user:system:' + login,
                displayName: userData.displayName,
                email: userData.email,
                login: login,
                password: userData.password,
                memberships: roles,
            };
        } else {
            query = `mutation ($idProvider: String!, $name: String!, $displayName: String!, $email: String, $password: String, $roles: [String!]) {
                createUser(idProvider: $idProvider, name: $name, displayName: $displayName, email: $email, password: $password, roles: $roles) {
                    key login displayName email
                }
            }`;
            variables = {
                idProvider: 'system',
                name: login,
                displayName: userData.displayName,
                email: userData.email,
                password: userData.password,
                roles: roles,
            };
        }
        let data = await this.sendUsersGraphQlRequest(query, variables);
        console.log('User created via API: ' + data.createUser.key);
        return Object.assign({}, userData, { key: data.createUser.key, login: data.createUser.login });
    },
    // Deletes principals (users, groups, roles) by keys, e.g. 'user:system:name', via the Users GraphQL API
    async deletePrincipalsViaApi(keys) {
        let query = `mutation ($keys: [String!]!) {
            deletePrincipals(keys: $keys) { key deleted reason }
        }`;
        let data = await this.sendUsersGraphQlRequest(query, { keys: [].concat(keys) });
        let failed = data.deletePrincipals.filter((item) => !item.deleted);
        if (failed.length > 0) {
            throw new Error('Principals were not deleted: ' + JSON.stringify(failed));
        }
        return data.deletePrincipals;
    },
    async getDisplayedElements(selector) {
        let elements = Array.from(await this.getBrowser().$$(selector));
        if (elements.length === 0) {
            return [];
        }
        let pr = elements.map((el) => el.isDisplayed());
        return await Promise.all(pr).then((result) => {
            return elements.filter((el, i) => result[i]);
        });
    },
    waitUntilDisplayed(selector, ms) {
        return this.getBrowser().waitUntil(
            () => {
                return this.getDisplayedElements(selector).then((result) => {
                    return result.length > 0;
                });
            },
            { timeout: ms, timeoutMsg: 'Timeout exception. Element ' + selector + ' still not visible in: ' + ms },
        );
    },
    async openWizardDependencyWidget() {
        let contentWizard = new ContentWizardPanel();
        let wizardDependenciesWidget = new WizardDependenciesWidget();
        let wizardContextWindow = new WizardContextPanel();
        await contentWizard.openContextWindow();
        await wizardContextWindow.openDependenciesWidget();
        await wizardDependenciesWidget.waitForWidgetLoaded();
        return wizardDependenciesWidget;
    },
    async openResourceInDraft(res) {
        let currentUrl = await this.getBrowser().getUrl();
        let base = currentUrl.substring(0, currentUrl.indexOf('admin'));
        let url = base + 'admin/com.enonic.app.contentstudio/site/preview/default/draft/' + res;
        await this.loadUrl(url);
        return await this.getBrowser().pause(2000);
    },
    async loadServiceURL(serviceName, appName) {
        let currentUrl = await this.getBrowser().getUrl();
        let base = currentUrl.substring(0, currentUrl.indexOf('admin'));
        let url = base + `/com.enonic.app.contentstudio/site/default/draft/_/service/${appName}/${serviceName}`;
        await this.loadUrl(url);
        return await this.getBrowser().pause(2000);
    },
    async openResourceInMaster(res) {
        let currentUrl = await this.getBrowser().getUrl();
        let base = currentUrl.substring(0, currentUrl.indexOf('admin'));
        let url = base + 'admin/com.enonic.app.contentstudio/site/preview/default/master/' + res;
        await this.loadUrl(url);
        return await this.getBrowser().pause(2000);
    },
    loadUrl(url) {
        return this.getBrowser().url(url);
    },

    async openEditSettingDialog() {
        let detailsWidgetInfoSection = new DetailsWidgetInfoSection();
        let editSettingsDialog = new EditSettingDialog();
        // 3. Click on Edit Settings :
        await detailsWidgetInfoSection.clickOnEditSettingsButton();
        await editSettingsDialog.waitForLoaded();
        return editSettingsDialog;
    },
    async saveScreen(name) {
        await this.getBrowser().saveScreen();
    },
};
