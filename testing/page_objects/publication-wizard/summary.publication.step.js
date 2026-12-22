/**
 * Created on 16.12.2026
 */
const BasePublicationStep = require('./base.publication.step');
const appConst = require('../../libs/app_const');
const { BUTTONS } = require('../../libs/elements');

const XPATH = {
    publicationEntry: "//li[@data-component='PublicationSummaryPublicationEntry']",
    checksEntry: "//li[@data-component='PublicationSummaryChecksEntry']",
    publishingEntry: "//li[@data-component='PublicationSummaryPublishingEntry']",
    assignEntry: "//li[@data-component='PublicationSummaryAssignEntry']",
    commentEntry: "//li[@data-component='PublicationSummaryCommentEntry']",
    onlineEntryByLabel: (label) =>
        `//li[@data-component='PublicationSummaryOnlineEntry' and descendant::*[@data-component='Timeline.Label' and contains(.,'${label}')]]`,
    entryText: "//*[@data-component='Timeline.Text']",
    statusIcon: "//*[name()='svg' and @data-component='StatusIcon']",
};

const ONLINE_FROM = 'Online from';
const EXPIRES = 'Expires';

const PUBLISH_NOW = 'Publish now';
const SCHEDULE_PUBLISH = 'Schedule publish';
const REQUEST_PUBLISHING = 'Request publishing';

// The last step in the Publication Wizard: '3. Summary'
class SummaryPublicationStep extends BasePublicationStep {
    constructor() {
        super('summary', '3. Summary');
    }

    get publishNowButton() {
        return this.submitButton(PUBLISH_NOW);
    }

    get schedulePublishButton() {
        return this.submitButton(SCHEDULE_PUBLISH);
    }

    get requestPublishingButton() {
        return this.submitButton(REQUEST_PUBLISHING);
    }

    submitButton(label) {
        return this.footer + BUTTONS.buttonAriaLabel(label);
    }

    async getEntryText(entryLocator) {
        try {
            let locator = this.container + entryLocator + XPATH.entryText;
            await this.waitForElementDisplayed(locator);
            return await this.getText(locator);
        } catch (err) {
            await this.handleError('Summary step, get the text in the entry', 'err_summary_step_entry', err);
        }
    }

    // Returns 'New publication' or the title of the publish request
    async getPublicationTitle() {
        return await this.getEntryText(XPATH.publicationEntry);
    }

    // Returns e.g. '1 of 1 items ready' or '1 of 2 items failed'
    async getChecksText() {
        return await this.getEntryText(XPATH.checksEntry);
    }

    // Returns 'ready', 'in-progress' or 'invalid'
    async getChecksStatus() {
        let locator = this.container + XPATH.checksEntry + XPATH.statusIcon;
        await this.waitForElementDisplayed(locator);
        return await this.getAttribute(locator, 'data-status');
    }

    // Returns 'Ready to Publish', 'Schedule', 'Will be requested' or 'Blocked'
    async getPublishingStatus() {
        return await this.getEntryText(XPATH.publishingEntry);
    }

    // Returns the date or 'Immediately', followed by ' · suggested' for a publish request
    async getOnlineFrom() {
        return await this.getEntryText(XPATH.onlineEntryByLabel(ONLINE_FROM));
    }

    async getExpires() {
        return await this.getEntryText(XPATH.onlineEntryByLabel(EXPIRES));
    }

    async waitForOnlineFromNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.container + XPATH.onlineEntryByLabel(ONLINE_FROM));
    }

    async waitForExpiresNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.container + XPATH.onlineEntryByLabel(EXPIRES));
    }

    // Returns display names of the assignees, separated by comma
    async getAssignees() {
        return await this.getEntryText(XPATH.assignEntry);
    }

    async waitForAssigneesNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.container + XPATH.assignEntry);
    }

    // Returns the description or the comment, the text is cut after 120 characters
    async getComment() {
        return await this.getEntryText(XPATH.commentEntry);
    }

    async waitForCommentNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.container + XPATH.commentEntry);
    }

    // Only one of the submit buttons is displayed: Publish now, Schedule publish or Request publishing
    async waitForPublishNowButtonDisplayed() {
        return await this.waitForSubmitButtonDisplayed(PUBLISH_NOW);
    }

    async waitForPublishNowButtonEnabled() {
        return await this.waitForSubmitButtonEnabled(PUBLISH_NOW);
    }

    async waitForPublishNowButtonDisabled() {
        return await this.waitForSubmitButtonDisabled(PUBLISH_NOW);
    }

    async waitForPublishNowButtonNotDisplayed() {
        return await this.waitForSubmitButtonNotDisplayed(PUBLISH_NOW);
    }

    async clickOnPublishNowButton() {
        return await this.clickOnSubmitButton(PUBLISH_NOW);
    }

    async waitForSchedulePublishButtonDisplayed() {
        return await this.waitForSubmitButtonDisplayed(SCHEDULE_PUBLISH);
    }

    async waitForSchedulePublishButtonEnabled() {
        return await this.waitForSubmitButtonEnabled(SCHEDULE_PUBLISH);
    }

    async waitForSchedulePublishButtonDisabled() {
        return await this.waitForSubmitButtonDisabled(SCHEDULE_PUBLISH);
    }

    async waitForSchedulePublishButtonNotDisplayed() {
        return await this.waitForSubmitButtonNotDisplayed(SCHEDULE_PUBLISH);
    }

    async clickOnSchedulePublishButton() {
        return await this.clickOnSubmitButton(SCHEDULE_PUBLISH);
    }

    async waitForRequestPublishingButtonDisplayed() {
        return await this.waitForSubmitButtonDisplayed(REQUEST_PUBLISHING);
    }

    async waitForRequestPublishingButtonEnabled() {
        return await this.waitForSubmitButtonEnabled(REQUEST_PUBLISHING);
    }

    async waitForRequestPublishingButtonDisabled() {
        return await this.waitForSubmitButtonDisabled(REQUEST_PUBLISHING);
    }

    async waitForRequestPublishingButtonNotDisplayed() {
        return await this.waitForSubmitButtonNotDisplayed(REQUEST_PUBLISHING);
    }

    async clickOnRequestPublishingButton() {
        return await this.clickOnSubmitButton(REQUEST_PUBLISHING);
    }

    async waitForSubmitButtonDisplayed(label) {
        try {
            return await this.waitForElementDisplayed(this.submitButton(label));
        } catch (err) {
            await this.handleError(
                `Summary step, '${label}' button should be displayed`,
                'err_summary_step_submit_btn',
                err,
            );
        }
    }

    async waitForSubmitButtonNotDisplayed(label) {
        try {
            return await this.waitForElementNotDisplayed(this.submitButton(label));
        } catch (err) {
            await this.handleError(
                `Summary step, '${label}' button should not be displayed`,
                'err_summary_step_submit_btn_visible',
                err,
            );
        }
    }

    async waitForSubmitButtonEnabled(label) {
        try {
            await this.waitForElementDisplayed(this.submitButton(label));
            return await this.waitForElementEnabled(this.submitButton(label), appConst.longTimeout);
        } catch (err) {
            await this.handleError(
                `Summary step, '${label}' button should be enabled`,
                'err_summary_step_submit_btn_enabled',
                err,
            );
        }
    }

    async waitForSubmitButtonDisabled(label) {
        try {
            await this.waitForElementDisplayed(this.submitButton(label));
            return await this.waitForElementDisabled(this.submitButton(label));
        } catch (err) {
            await this.handleError(
                `Summary step, '${label}' button should be disabled`,
                'err_summary_step_submit_btn_disabled',
                err,
            );
        }
    }

    async clickOnSubmitButton(label) {
        try {
            await this.waitForSubmitButtonEnabled(label);
            await this.clickOnElement(this.submitButton(label));
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                `Summary step, click on '${label}' button`,
                'err_summary_step_click_submit_btn',
                err,
            );
        }
    }
}

module.exports = SummaryPublicationStep;
